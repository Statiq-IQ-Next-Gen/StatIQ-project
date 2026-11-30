import { afterEach, describe, expect, it, vi } from "vitest";
import { runUnitData, unitdataApiKeyConfigured } from "./unitdataClient";

afterEach(() => vi.unstubAllEnvs());

describe("UnitData optional configuration", () => {
  it("returns Not Configured without launching the Python process when no separate key exists", async () => {
    vi.stubEnv("MOSPI_UNITDATA_API_KEY", "");
    vi.stubEnv("UNITDATA_API_KEY", "");
    expect(unitdataApiKeyConfigured()).toBe(false);
    const result = await runUnitData({ op: "health" });
    expect(result).toMatchObject({
      ok: false,
      mode: "NOT_CONFIGURED",
      category: "CONFIGURATION_ERROR",
    });
  });

  it("accepts the documented key alias without treating the MoSPI API token as UnitData auth", () => {
    vi.stubEnv("MOSPI_UNITDATA_API_KEY", "");
    vi.stubEnv("UNITDATA_API_KEY", "unitdata-key");
    vi.stubEnv("MOSPI_API_TOKEN", "mospi-token");
    expect(unitdataApiKeyConfigured()).toBe(true);
  });
});
