import { beforeEach, describe, expect, it, vi } from "vitest";
import * as clientModule from "./client.js";
import { probeIMessage } from "./probe.js";

const { runCommandWithTimeout } = vi.hoisted(() => ({
  runCommandWithTimeout: vi.fn(),
}));
const { detectBinary } = vi.hoisted(() => ({
  detectBinary: vi.fn(),
}));

vi.mock("openclaw/plugin-sdk/process-runtime", async (importOriginal) => {
  const actual = await importOriginal<typeof import("openclaw/plugin-sdk/process-runtime")>();
  return { ...actual, runCommandWithTimeout };
});
vi.mock("openclaw/plugin-sdk/setup", async (importOriginal) => {
  const actual = await importOriginal<typeof import("openclaw/plugin-sdk/setup")>();
  return { ...actual, detectBinary };
});

beforeEach(() => {
  vi.restoreAllMocks();
  detectBinary.mockResolvedValue(true);
  runCommandWithTimeout.mockResolvedValue({
    stdout: "",
    stderr: 'unknown command "rpc" for "imsg"',
    code: 1,
    signal: null,
    killed: false,
    termination: "exit",
  });
});

describe("probeIMessage", () => {
  it("marks unknown rpc subcommand as fatal", async () => {
    const createIMessageRpcClientMock = vi
      .spyOn(clientModule, "createIMessageRpcClient")
      .mockResolvedValue({
        request: vi.fn(),
        stop: vi.fn(),
      } as unknown as Awaited<ReturnType<typeof clientModule.createIMessageRpcClient>>);
    const result = await probeIMessage(1000, { cliPath: "imsg" });
    expect(result.ok).toBe(false);
    expect(result.fatal).toBe(true);
    expect(result.error).toMatch(/rpc/i);
    expect(createIMessageRpcClientMock).not.toHaveBeenCalled();
  });
});
