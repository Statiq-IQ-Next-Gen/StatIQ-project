import { describe, expect, it } from "vitest";
import { mospiProbeMode, protectedIntegrationForSource } from "@/lib/integrations/probe";

describe("protected integration probe classification", () => {
  it("matches the current MoSPI and UnitData registry IDs", () => {
    expect(protectedIntegrationForSource("mospi-api-platform")).toBe("mospi");
    expect(protectedIntegrationForSource("mospi-unitdata")).toBe("unitdata");
    expect(protectedIntegrationForSource("MoSPI Microdata")).toBe("unitdata");
  });

  it("keeps public eSankhyiki catalogue probes separate", () => {
    expect(protectedIntegrationForSource("esankhyiki")).toBeNull();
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
