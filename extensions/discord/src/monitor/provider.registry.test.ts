import { beforeEach, describe, expect, it, vi } from "vitest";

// All vi.mock calls must be in this file — helper file mocks do not intercept
// the dynamic `await import("./provider.js")` inside the test body.

const { clientHandleDeployRequestMock, createDiscordNativeCommandMock, monitorLifecycleMock } =
  vi.hoisted(() => ({
    clientHandleDeployRequestMock: vi.fn(async () => undefined),
    createDiscordNativeCommandMock: vi.fn((params?: { command?: { name?: string } }) => ({
      name: params?.command?.name ?? "mock-command",
    })),
    monitorLifecycleMock: vi.fn(async (params: { threadBindings: { stop: () => void } }) => {
      params.threadBindings.stop();
    }),
  }));

vi.mock("../probe.js", () => ({ fetchDiscordApplicationId: async () => "app-1" }));
vi.mock("./gateway-plugin.js", () => ({
  createDiscordGatewayPlugin: () => ({ id: "gateway-plugin" }),
}));

vi.mock("@buape/carbon", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@buape/carbon")>();
  class Client {
    listeners: unknown[];
    rest: { put: ReturnType<typeof vi.fn> };
    constructor(_options: unknown, handlers: { listeners?: unknown[] }) {
      this.listeners = handlers.listeners ?? [];
      this.rest = { put: vi.fn(async () => undefined) };
    }
    async handleDeployRequest() {
      return await clientHandleDeployRequestMock();
    }
    async fetchUser() {
      return { id: "bot-1" };
    }
    getPlugin() {
      return undefined;
    }
  }
  return { ...actual, Client };
});

vi.mock("@buape/carbon/voice", () => ({
  VoicePlugin: class VoicePlugin {},
}));

vi.mock("@buape/carbon/gateway", () => ({
  GatewayCloseCodes: { DisallowedIntents: 4014 },
}));

vi.mock("../accounts.js", () => ({
  resolveDiscordAccount: () => ({
    accountId: "default",
    token: "cfg-token",
    config: {
      commands: { native: true, nativeSkills: false },
      voice: { enabled: false },
      agentComponents: { enabled: false },
      execApprovals: { enabled: false },
    },
  }),
}));

vi.mock("./provider.lifecycle.js", () => ({
  runDiscordGatewayLifecycle: monitorLifecycleMock,
}));

vi.mock("./native-command.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./native-command.js")>();
  return { ...actual, createDiscordNativeCommand: createDiscordNativeCommandMock };
});

import { clearPluginCommands, registerPluginCommand } from "../../../../src/plugins/commands.js";
import {
  baseConfig,
  baseRuntime,
  resetDiscordProviderMonitorMocks,
} from "../../../../test/helpers/extensions/discord-provider.test-support.js";

describe("monitorDiscordProvider real plugin registry", () => {
  beforeEach(() => {
    clearPluginCommands();
    clientHandleDeployRequestMock.mockClear().mockResolvedValue(undefined);
    createDiscordNativeCommandMock.mockClear().mockImplementation((params) => ({
      name: params?.command?.name ?? "mock-command",
    }));
    monitorLifecycleMock.mockClear().mockImplementation(async (params) => {
      params.threadBindings.stop();
    });
    resetDiscordProviderMonitorMocks({
      nativeCommands: [{ name: "status", description: "Status", acceptsArgs: false }],
    });
  });

  it("registers plugin commands from the real registry as native Discord commands", async () => {
    expect(
      registerPluginCommand("demo-plugin", {
        name: "pair",
        description: "Pair device",
        acceptsArgs: true,
        requireAuth: false,
        handler: async ({ args }) => ({ text: `paired:${args ?? ""}` }),
      }),
    ).toEqual({ ok: true });

    const { monitorDiscordProvider } = await import("./provider.js");

    await monitorDiscordProvider({
      config: baseConfig(),
      runtime: baseRuntime(),
    });

    const commandNames = (createDiscordNativeCommandMock.mock.calls as Array<unknown[]>)
      .map((call) => (call[0] as { command?: { name?: string } } | undefined)?.command?.name)
      .filter((value): value is string => typeof value === "string");

    expect(commandNames).toContain("status");
    expect(commandNames).toContain("pair");
    expect(clientHandleDeployRequestMock).toHaveBeenCalledTimes(1);
    expect(monitorLifecycleMock).toHaveBeenCalledTimes(1);
  });
});
