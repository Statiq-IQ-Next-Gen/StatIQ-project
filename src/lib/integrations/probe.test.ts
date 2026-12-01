import { afterEach, describe, expect, it, vi } from "vitest";
import { mospiProbeMode, probeCataloguePortal, protectedIntegrationForSource, PUBLIC_CATALOGUE } from "@/lib/integrations/probe";

afterEach(() => vi.unstubAllGlobals());

describe("protected integration probe classification", () => {
  it("matches the current MoSPI and UnitData registry IDs", () => {
    expect(protectedIntegrationForSource("mospi-api-platform")).toBe("mospi");
    expect(protectedIntegrationForSource("mospi-unitdata")).toBe("unitdata");
    expect(protectedIntegrationForSource("MoSPI Microdata")).toBe("unitdata");
  });

  it("keeps public eSankhyiki catalogue probes separate", () => {
    expect(protectedIntegrationForSource("esankhyiki")).toBeNull();
  });

  it("does not count a reachable eSankhyiki homepage as a live data API", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 200 })));

    const result = await probeCataloguePortal("https://esankhyiki.mospi.gov.in/");

    expect(result.mode).toBe("portal_available");
    expect(result.ok).toBe(false);
    expect(result.message).toMatch(/API endpoints.*not verified/i);
  });

  it("does not publish unverified eSankhyiki API catalogue claims", () => {
    expect("esankhyiki" in PUBLIC_CATALOGUE).toBe(false);
  });

  it("never treats a reachable or unverified MoSPI response as authenticated", () => {
    expect(mospiProbeMode("not_configured", false)).toBe("not_configured");
    expect(mospiProbeMode("configured_unverified", false)).toBe("degraded");
    expect(mospiProbeMode("live", false)).toBe("degraded");
    expect(mospiProbeMode("live", true)).toBe("live");
  });

  it("distinguishes expiration and upstream failures", () => {
    expect(mospiProbeMode("expired", false)).toBe("authentication_error");
    expect(mospiProbeMode("upstream_unavailable", false)).toBe("unreachable");
  });
});
