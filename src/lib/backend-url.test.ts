import { afterEach, describe, expect, it, vi } from "vitest";
import { getBackendUrl, isPrivateRailwayBackendUrl } from "./backend-url";

const originalEnv = { ...process.env };

afterEach(() => {
  vi.unstubAllEnvs();
  process.env = { ...originalEnv };
});

describe("production backend routing", () => {
  it("requires an explicit backend URL in production", () => {
    vi.stubEnv("NODE_ENV", "production");
    delete process.env.BACKEND_URL;
    expect(() => getBackendUrl()).toThrow("BACKEND_URL must be configured");
  });

  it("accepts a private Railway URL and rejects a public host in Railway production", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("RAILWAY_ENVIRONMENT", "production");
    vi.stubEnv("BACKEND_URL", "http://statiq-api.railway.internal:4000");
    expect(getBackendUrl()).toBe("http://statiq-api.railway.internal:4000");
    vi.stubEnv("BACKEND_URL", "https://public.example.com");
    expect(() => getBackendUrl()).toThrow("private Railway network");
    expect(isPrivateRailwayBackendUrl("http://statiq-api.railway.internal:4000")).toBe(true);
    expect(isPrivateRailwayBackendUrl("https://public.example.com")).toBe(false);
  });
});
