import { describe, expect, it } from "vitest";
import { mospiAuthorizationHeader } from "./mospiService";

describe("MoSPI Authorization header", () => {
  it("sends the manually copied Postman token without a Bearer prefix", () => {
    expect(mospiAuthorizationHeader("  manual-token-value  ")).toBe("manual-token-value");
  });

  it("normalizes an accidentally prefixed token to the documented raw value", () => {
    expect(mospiAuthorizationHeader("Bearer manual-token-value")).toBe("manual-token-value");
  });
});
