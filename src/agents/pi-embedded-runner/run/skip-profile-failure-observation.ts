import { redactIdentifier } from "../../../logging/redact-identifier.js";
import { sanitizeForConsole } from "../../pi-embedded-error-observation.js";
import { log } from "../logger.js";

export function logSkippedAuthProfileFailure(params: {
  runId?: string;
  profileId: string;
  provider: string;
  reason: "overloaded";
}): void {
  const safeProfileId = redactIdentifier(params.profileId, { len: 12 });
  const safeRunId = sanitizeForConsole(params.runId) ?? "-";
  const safeProvider = sanitizeForConsole(params.provider) ?? "-";

  log.warn("auth profile failure skipped", {
    event: "auth_profile_failure_skipped",
    tags: ["error_handling", "auth_profiles", "skip_cooldown"],
    runId: params.runId,
    profileId: safeProfileId,
    provider: params.provider,
    reason: params.reason,
    consoleMessage:
      `auth profile failure skipped: runId=${safeRunId} profile=${safeProfileId} ` +
      `provider=${safeProvider} reason=${params.reason}`,
  });
}
