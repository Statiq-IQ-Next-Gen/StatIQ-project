import { createHash } from "node:crypto";

export type MospiTokenState =
  | "not_configured"
  | "configured_unverified"
  | "active_verified"
  | "expiring"
  | "expired"
  | "invalid_or_rejected"
  | "invalid_configuration"
  | "upstream_unavailable";

type Verification = {
  tokenFingerprint: string;
  state: "active_verified" | "invalid_or_rejected" | "upstream_unavailable";
  lastAttemptAt: number;
  lastVerifiedAt?: number;
};

type ConfigurationIssue =
  | "unsupported_auth_mode"
  | "invalid_jwt_expiry"
  | "missing_issued_at"
  | "invalid_issued_at"
  | "future_issued_at"
  | "missing_ttl"
  | "invalid_ttl"
  | null;

let verification: Verification | null = null;

function tokenFingerprint(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

function currentToken() {
  return process.env.MOSPI_API_TOKEN?.trim() || "";
}

function expirationFromJwt(token: string): number | null {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  try {
    const payload = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"));
    return typeof payload.exp === "number" && Number.isFinite(payload.exp)
      ? payload.exp * 1000
      : null;
  } catch {
    return null;
  }
}

function expirationFromManualMetadata(now: number): { expiresAt: number | null; issue: ConfigurationIssue } {
  const issuedAtRaw = process.env.MOSPI_TOKEN_ISSUED_AT?.trim();
  if (!issuedAtRaw) return { expiresAt: null, issue: "missing_issued_at" };
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/.test(issuedAtRaw)) {
    return { expiresAt: null, issue: "invalid_issued_at" };
  }
  const issuedAt = Date.parse(issuedAtRaw);
  if (!Number.isFinite(issuedAt)) return { expiresAt: null, issue: "invalid_issued_at" };
  if (issuedAt > now) return { expiresAt: null, issue: "future_issued_at" };
  const ttlRaw = process.env.MOSPI_TOKEN_TTL_SECONDS?.trim();
  if (!ttlRaw) return { expiresAt: null, issue: "missing_ttl" };
  if (!/^\d+$/.test(ttlRaw)) return { expiresAt: null, issue: "invalid_ttl" };
  const ttlSeconds = Number(ttlRaw);
  if (!Number.isSafeInteger(ttlSeconds) || ttlSeconds < 1 || ttlSeconds > 900) {
    return { expiresAt: null, issue: "invalid_ttl" };
  }
  return { expiresAt: issuedAt + ttlSeconds * 1000, issue: null };
}

function getExpiry(token: string, now = Date.now()): { expiresAt: number | null; issue: ConfigurationIssue } {
  // A JWT must carry its own authoritative exp claim. Opaque token lifetime
  // must be anchored to operator-supplied issuance metadata, never process start.
  if (token.split(".").length === 3) {
    const expiresAt = expirationFromJwt(token);
    return { expiresAt, issue: expiresAt === null ? "invalid_jwt_expiry" : null };
  }
  return expirationFromManualMetadata(now);
}

function stateFor(token: string, now = Date.now()): { state: MospiTokenState; expiresAt: number | null; configurationIssue: ConfigurationIssue } {
  if (!token) return { state: "not_configured", expiresAt: null, configurationIssue: null };
  const { expiresAt, issue } = getExpiry(token, now);
  if (expiresAt === null) return { state: "invalid_configuration", expiresAt: null, configurationIssue: issue };
  if (expiresAt <= now) return { state: "expired", expiresAt, configurationIssue: null };
  const fingerprint = tokenFingerprint(token);
  const currentVerification = verification?.tokenFingerprint === fingerprint ? verification : null;
  if (currentVerification) {
    if (currentVerification.state === "invalid_or_rejected") {
      return { state: "invalid_or_rejected", expiresAt, configurationIssue: null };
    }
    if (currentVerification.state === "upstream_unavailable") {
      return { state: "upstream_unavailable", expiresAt, configurationIssue: null };
    }
    if (currentVerification.state === "active_verified") {
      return {
        state: expiresAt !== null && expiresAt - now <= 60_000 ? "expiring" : "active_verified",
        expiresAt,
        configurationIssue: null,
      };
    }
  }
  return { state: "configured_unverified", expiresAt, configurationIssue: null };
}

/** Returns the manually supplied token only. No account login or refresh exists in manual mode. */
export async function getValidMospiToken(): Promise<string> {
  const mode = process.env.MOSPI_AUTH_MODE?.trim().toLowerCase() || "manual";
  if (mode !== "manual") {
    throw new Error("MOSPI_AUTH_MODE_UNSUPPORTED: Set MOSPI_AUTH_MODE=manual. Automated login and refresh are disabled.");
  }
  const token = currentToken();
  const { state, configurationIssue } = stateFor(token);
  if (!token) throw new Error("MOSPI_TOKEN_NOT_CONFIGURED: Generate a token through Postman and set MOSPI_API_TOKEN in Railway.");
  if (state === "invalid_configuration") {
    throw new Error(`MOSPI_TOKEN_EXPIRY_REQUIRED: ${configurationIssue ?? "Check the token expiry metadata."}`);
  }
  if (state === "expired") throw new Error("MOSPI_TOKEN_EXPIRED: Generate a fresh token through Postman and update Railway.");
  if (state === "invalid_or_rejected") throw new Error("MOSPI_TOKEN_REJECTED: Generate a fresh token through Postman and update Railway.");
  return token;
}

/** Records whether a protected upstream request accepted the configured token. */
export function recordMospiTokenResult(statusCode: number, tokenWasSent: boolean) {
  if (!tokenWasSent) return;
  const token = currentToken();
  if (!token) return;
  const fingerprint = tokenFingerprint(token);
  const now = Date.now();
  if (statusCode >= 200 && statusCode < 300) {
    verification = { tokenFingerprint: fingerprint, state: "active_verified", lastAttemptAt: now, lastVerifiedAt: now };
  } else if (statusCode === 401 || statusCode === 403) {
    verification = { tokenFingerprint: fingerprint, state: "invalid_or_rejected", lastAttemptAt: now };
  } else if (statusCode === 0 || statusCode === 503 || statusCode === 504 || statusCode >= 500) {
    verification = { tokenFingerprint: fingerprint, state: "upstream_unavailable", lastAttemptAt: now };
  }
}

/** Safe diagnostic metadata only; the token and its fingerprint are never returned. */
export function getMospiAuthStatus() {
  const token = currentToken();
  const now = Date.now();
  const mode = process.env.MOSPI_AUTH_MODE?.trim().toLowerCase() || "manual";
  const tokenState = stateFor(token, now);
  const state = mode === "manual" ? tokenState.state : "invalid_configuration";
  const configurationIssue = mode === "manual" ? tokenState.configurationIssue : "unsupported_auth_mode";
  const expiresAt = tokenState.expiresAt;
  const currentVerification = token && verification?.tokenFingerprint === tokenFingerprint(token) ? verification : null;
  const secondsUntilExpiry = expiresAt === null ? null : Math.max(0, Math.floor((expiresAt - now) / 1000));
  return {
    mode,
    state,
    configured: Boolean(token),
    tokenFormat: token ? (token.split(".").length === 3 ? "jwt" : "opaque") : null,
    configurationIssue,
    authenticated: mode === "manual" && (state === "active_verified" || state === "expiring"),
    expiresAt: expiresAt === null ? null : new Date(expiresAt).toISOString(),
    secondsUntilExpiry,
    lastAttemptAt: currentVerification ? new Date(currentVerification.lastAttemptAt).toISOString() : null,
    lastVerifiedAt: currentVerification?.lastVerifiedAt ? new Date(currentVerification.lastVerifiedAt).toISOString() : null,
    replacementInstructions: state === "invalid_configuration"
      ? configurationIssue === "unsupported_auth_mode"
        ? "Manual token mode is required; automated login and refresh are disabled."
        : configurationIssue === "missing_issued_at"
          ? "Set the actual UTC issuance time for the opaque token and its configured lifetime. Do not use the deployment or restart time."
          : configurationIssue === "invalid_issued_at"
            ? "The opaque token issuance time must be a valid ISO-8601 timestamp with an explicit UTC offset."
            : configurationIssue === "future_issued_at"
              ? "The configured issuance time is in the future. Set the actual time the token was issued."
              : configurationIssue === "missing_ttl"
                ? "Set the opaque token lifetime in seconds. The documented CPI token lifetime is 900 seconds."
                : configurationIssue === "invalid_ttl"
                  ? "Set the token lifetime to a whole number from 1 through 900 seconds."
                  : "The JWT must include a valid numeric exp claim, or configure actual issuance metadata for an opaque token."
      : state === "expired" || state === "invalid_or_rejected"
        ? "Generate a fresh token through Postman and update MOSPI_API_TOKEN in Railway."
      : undefined,
  };
}

/** Invalidates only this process's verification state; never creates or refreshes a token. */
export function invalidateMospiToken() {
  verification = null;
}

export function __resetMospiAuthForTests() {
  verification = null;
}
