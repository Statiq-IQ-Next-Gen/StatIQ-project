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

function expirationFromManualMetadata(): number | null {
  const issuedAtRaw = process.env.MOSPI_TOKEN_ISSUED_AT?.trim();
  if (!issuedAtRaw) return null;
  const issuedAt = Date.parse(issuedAtRaw);
  if (!Number.isFinite(issuedAt)) return null;
  const ttlSeconds = Number(process.env.MOSPI_TOKEN_TTL_SECONDS ?? "900");
  if (!Number.isFinite(ttlSeconds) || ttlSeconds <= 0) return null;
  return issuedAt + ttlSeconds * 1000;
}

function getExpiry(token: string) {
  // A JWT must carry its own authoritative exp claim. Opaque token lifetime
  // must be anchored to operator-supplied issuance metadata, never process start.
  return token.split(".").length === 3
    ? expirationFromJwt(token)
    : expirationFromManualMetadata();
}

function stateFor(token: string, now = Date.now()): { state: MospiTokenState; expiresAt: number | null } {
  if (!token) return { state: "not_configured", expiresAt: null };
  const expiresAt = getExpiry(token);
  if (expiresAt === null) return { state: "invalid_configuration", expiresAt: null };
  if (expiresAt !== null && expiresAt <= now) return { state: "expired", expiresAt };
  const fingerprint = tokenFingerprint(token);
  const currentVerification = verification?.tokenFingerprint === fingerprint ? verification : null;
  if (currentVerification) {
    if (currentVerification.state === "invalid_or_rejected") {
      return { state: "invalid_or_rejected", expiresAt };
    }
    if (currentVerification.state === "upstream_unavailable") {
      return { state: "upstream_unavailable", expiresAt };
    }
    if (currentVerification.state === "active_verified") {
      return {
        state: expiresAt !== null && expiresAt - now <= 60_000 ? "expiring" : "active_verified",
        expiresAt,
      };
    }
  }
  return { state: "configured_unverified", expiresAt };
}

/** Returns the manually supplied token only. No account login or refresh exists in manual mode. */
export async function getValidMospiToken(): Promise<string> {
  const mode = process.env.MOSPI_AUTH_MODE?.trim().toLowerCase() || "manual";
  if (mode !== "manual") {
    throw new Error("MOSPI_AUTH_MODE_UNSUPPORTED: Set MOSPI_AUTH_MODE=manual. Automated login and refresh are disabled.");
  }
  const token = currentToken();
  const { state } = stateFor(token);
  if (!token) throw new Error("MOSPI_TOKEN_NOT_CONFIGURED: Generate a token through Postman and set MOSPI_API_TOKEN in Railway.");
  if (state === "invalid_configuration") {
    throw new Error("MOSPI_TOKEN_EXPIRY_REQUIRED: JWTs must include exp; opaque tokens require MOSPI_TOKEN_ISSUED_AT and MOSPI_TOKEN_TTL_SECONDS.");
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
  const expiresAt = tokenState.expiresAt;
  const currentVerification = token && verification?.tokenFingerprint === tokenFingerprint(token) ? verification : null;
  const secondsUntilExpiry = expiresAt === null ? null : Math.max(0, Math.floor((expiresAt - now) / 1000));
  return {
    mode,
    state,
    configured: Boolean(token),
    authenticated: mode === "manual" && (state === "active_verified" || state === "expiring"),
    expiresAt: expiresAt === null ? null : new Date(expiresAt).toISOString(),
    secondsUntilExpiry,
    lastAttemptAt: currentVerification ? new Date(currentVerification.lastAttemptAt).toISOString() : null,
    lastVerifiedAt: currentVerification?.lastVerifiedAt ? new Date(currentVerification.lastVerifiedAt).toISOString() : null,
    replacementInstructions: state === "invalid_configuration"
      ? mode !== "manual"
        ? "Set MOSPI_AUTH_MODE=manual; automated login and refresh are disabled."
        : "Set MOSPI_TOKEN_ISSUED_AT and MOSPI_TOKEN_TTL_SECONDS for an opaque token; JWT tokens must include an exp claim."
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
