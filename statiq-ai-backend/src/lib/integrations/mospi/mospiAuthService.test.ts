import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  __resetMospiAuthForTests,
  getMospiAuthStatus,
  getValidMospiToken,
  recordMospiTokenResult,
} from "./mospiAuthService";

function jwt(exp: number) {
  const payload = Buffer.from(JSON.stringify({ exp })).toString("base64url");
  return `header.${payload}.signature`;
}

describe("manual MoSPI token lifecycle", () => {
  const env = process.env;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-01T12:00:00.000Z"));
    process.env = { ...env };
    delete process.env.MOSPI_API_TOKEN;
    process.env.MOSPI_TOKEN_ISSUED_AT = "2026-12-01T11:55:00.000Z";
    process.env.MOSPI_TOKEN_TTL_SECONDS = "900";
    process.env.MOSPI_AUTH_MODE = "manual";
    __resetMospiAuthForTests();
  });

  afterEach(() => {
    process.env = env;
    vi.useRealTimers();
  });

  it("reports a missing token and never falls back to account credentials", async () => {
    process.env.MOSPI_USERNAME = "unused-user";
    process.env.MOSPI_PASSWORD = "unused-password";
    expect(getMospiAuthStatus().state).toBe("not_configured");
    await expect(getValidMospiToken()).rejects.toThrow("MOSPI_TOKEN_NOT_CONFIGURED");
  });

  it("refuses non-manual modes without falling back to account login", async () => {
    process.env.MOSPI_AUTH_MODE = "automatic";
    process.env.MOSPI_API_TOKEN = "manual-token";
    process.env.MOSPI_USERNAME = "unused-user";
    process.env.MOSPI_PASSWORD = "unused-password";
    expect(getMospiAuthStatus().state).toBe("invalid_configuration");
    await expect(getValidMospiToken()).rejects.toThrow("MOSPI_AUTH_MODE_UNSUPPORTED");
  });

  it("requires an upstream protected-request success before marking a JWT active", async () => {
    const secret = jwt(Date.now() / 1000 + 600);
    process.env.MOSPI_API_TOKEN = secret;
    expect(getMospiAuthStatus().state).toBe("configured_unverified");
    await expect(getValidMospiToken()).resolves.toBe(secret);
    recordMospiTokenResult(200, true);
    expect(getMospiAuthStatus().state).toBe("active_verified");
    expect(JSON.stringify(getMospiAuthStatus())).not.toContain(secret);
  });

  it("does not treat a public 200 response without the token as authenticated", () => {
    process.env.MOSPI_API_TOKEN = "manual-token";
    recordMospiTokenResult(200, false);
    expect(getMospiAuthStatus().state).toBe("configured_unverified");
    expect(getMospiAuthStatus().authenticated).toBe(false);
  });

  it("recognizes expired JWTs", async () => {
    process.env.MOSPI_API_TOKEN = jwt(Date.now() / 1000 - 1);
    expect(getMospiAuthStatus().state).toBe("expired");
    await expect(getValidMospiToken()).rejects.toThrow("MOSPI_TOKEN_EXPIRED");
  });

  it("uses issued-at plus TTL for opaque tokens and does not renew expiry after a restart", () => {
    process.env.MOSPI_API_TOKEN = "opaque-manual-token";
    process.env.MOSPI_TOKEN_ISSUED_AT = "2026-12-01T11:55:00.000Z";
    process.env.MOSPI_TOKEN_TTL_SECONDS = "900";
    const firstExpiry = getMospiAuthStatus().expiresAt;
    expect(firstExpiry).toBe("2026-12-01T12:10:00.000Z");
    expect(getMospiAuthStatus().state).toBe("configured_unverified");
    __resetMospiAuthForTests();
    expect(getMospiAuthStatus().expiresAt).toBe(firstExpiry);
    vi.setSystemTime(new Date("2026-12-01T12:10:01.000Z"));
    expect(getMospiAuthStatus().state).toBe("expired");
  });

  it("rejects an opaque token without expiry metadata instead of treating it as valid indefinitely", async () => {
    process.env.MOSPI_API_TOKEN = "opaque-token-without-claims";
    delete process.env.MOSPI_TOKEN_ISSUED_AT;
    delete process.env.MOSPI_TOKEN_TTL_SECONDS;
    const status = getMospiAuthStatus();
    expect(status.state).toBe("invalid_configuration");
    expect(status.authenticated).toBe(false);
    expect(status.expiresAt).toBeNull();
    expect(status.secondsUntilExpiry).toBeNull();
    await expect(getValidMospiToken()).rejects.toThrow("MOSPI_TOKEN_EXPIRY_REQUIRED");
    expect(status.configurationIssue).toBe("missing_issued_at");
  });

  it.each([
    ["invalid timestamp", "yesterday", "invalid_issued_at"],
    ["future timestamp", "2026-12-01T12:00:01.000Z", "future_issued_at"],
  ])("rejects %s for an opaque token", async (_label, issuedAt, issue) => {
    process.env.MOSPI_API_TOKEN = "opaque-token";
    process.env.MOSPI_TOKEN_ISSUED_AT = issuedAt;
    const status = getMospiAuthStatus();
    expect(status.state).toBe("invalid_configuration");
    expect(status.configurationIssue).toBe(issue);
    await expect(getValidMospiToken()).rejects.toThrow("MOSPI_TOKEN_EXPIRY_REQUIRED");
  });

  it.each([undefined, "abc", "901", "0"])("requires an explicit integer TTL no greater than 900 seconds (%s)", async (ttl) => {
    process.env.MOSPI_API_TOKEN = "opaque-token";
    process.env.MOSPI_TOKEN_ISSUED_AT = "2026-12-01T11:55:00.000Z";
    if (ttl === undefined) delete process.env.MOSPI_TOKEN_TTL_SECONDS;
    else process.env.MOSPI_TOKEN_TTL_SECONDS = ttl;
    const status = getMospiAuthStatus();
    expect(status.state).toBe("invalid_configuration");
    expect(status.configurationIssue).toBe(ttl === undefined ? "missing_ttl" : "invalid_ttl");
    await expect(getValidMospiToken()).rejects.toThrow("MOSPI_TOKEN_EXPIRY_REQUIRED");
  });

  it("requires a JWT to carry its own expiration claim", async () => {
    process.env.MOSPI_API_TOKEN = `header.${Buffer.from("{}").toString("base64url")}.signature`;
    process.env.MOSPI_TOKEN_ISSUED_AT = "2026-12-01T11:59:00.000Z";
    await expect(getValidMospiToken()).rejects.toThrow("MOSPI_TOKEN_EXPIRY_REQUIRED");
  });

  it.each([401, 403])("marks HTTP %i as rejected without retrying with credentials", async (code) => {
    process.env.MOSPI_API_TOKEN = "manual-token";
    recordMospiTokenResult(code, true);
    expect(getMospiAuthStatus().state).toBe("invalid_or_rejected");
    await expect(getValidMospiToken()).rejects.toThrow("MOSPI_TOKEN_REJECTED");
  });

  it("marks upstream network failures unavailable", () => {
    process.env.MOSPI_API_TOKEN = "manual-token";
    recordMospiTokenResult(503, true);
    expect(getMospiAuthStatus().state).toBe("upstream_unavailable");
    expect(getMospiAuthStatus().authenticated).toBe(false);
  });

  it("allows a manually replaced token to be verified independently", () => {
    process.env.MOSPI_API_TOKEN = "old-token";
    recordMospiTokenResult(401, true);
    process.env.MOSPI_API_TOKEN = "new-token";
    expect(getMospiAuthStatus().state).toBe("configured_unverified");
    recordMospiTokenResult(200, true);
    expect(getMospiAuthStatus().state).toBe("active_verified");
  });

  it("marks a verified JWT as expiring within one minute", () => {
    process.env.MOSPI_API_TOKEN = jwt(Date.now() / 1000 + 30);
    recordMospiTokenResult(200, true);
    expect(getMospiAuthStatus().state).toBe("expiring");
  });
});
