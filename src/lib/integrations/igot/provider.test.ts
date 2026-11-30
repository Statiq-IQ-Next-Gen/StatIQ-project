import { afterEach, describe, expect, it, vi } from "vitest";
import { officialIgotConfigured } from "@/lib/integrations/igot/provider";

afterEach(() => vi.unstubAllEnvs());

describe("official iGOT readiness", () => {
  it("does not treat the mock provider or incomplete credentials as live", () => {
    vi.stubEnv("IGOT_PROVIDER", "mock");
    vi.stubEnv("IGOT_API_BASE_URL", "");
    vi.stubEnv("IGOT_API_KEY", "");
    expect(officialIgotConfigured()).toBe(false);

    vi.stubEnv("IGOT_PROVIDER", "official");
    vi.stubEnv("IGOT_API_BASE_URL", "https://igot.example");
    expect(officialIgotConfigured()).toBe(false);
  });

  it("requires explicit official mode and API credentials", () => {
    vi.stubEnv("IGOT_PROVIDER", "official");
    vi.stubEnv("IGOT_API_BASE_URL", "https://igot.example");
    vi.stubEnv("IGOT_API_KEY", "configured-for-test");
    expect(officialIgotConfigured()).toBe(true);
  });
});
