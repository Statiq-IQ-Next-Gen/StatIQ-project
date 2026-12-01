import { describe, expect, it } from "vitest";
import { consumeRateLimit } from "./rate-limit";

describe("authenticated AI rate limits", () => {
  it("caps a caller within the window and resets after expiry", () => {
    const key = `test-${crypto.randomUUID()}`;
    expect(consumeRateLimit(key, 2, 1000, 1000).allowed).toBe(true);
    expect(consumeRateLimit(key, 2, 1000, 1001).allowed).toBe(true);
    expect(consumeRateLimit(key, 2, 1000, 1002)).toMatchObject({ allowed: false, retryAfterSeconds: 1 });
    expect(consumeRateLimit(key, 2, 1000, 2001).allowed).toBe(true);
  });
});
