import { describe, expect, it } from "vitest";
import { healthState } from "./health-state";

describe("service health separation", () => {
  it("keeps healthy database readiness independent from unavailable optional services", () => {
    expect(healthState("healthy")).toEqual({ status: "healthy", liveness: "healthy", readiness: "ready" });
  });

  it("marks readiness unavailable when MySQL is unavailable", () => {
    expect(healthState("unavailable")).toEqual({ status: "degraded", liveness: "healthy", readiness: "not_ready" });
  });
});
