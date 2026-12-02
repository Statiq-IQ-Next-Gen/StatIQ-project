import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "@/lib/auth/password";

describe("password verification", () => {
  it("accepts valid scrypt hashes", () => {
    const hash = hashPassword("correct horse battery staple");
    expect(verifyPassword("correct horse battery staple", hash)).toBe(true);
    expect(verifyPassword("wrong password", hash)).toBe(false);
  });

  it("fails closed for plaintext and malformed stored values", () => {
    expect(verifyPassword("demo123", "demo123")).toBe(false);
    expect(verifyPassword("password", "scrypt:bad:hash")).toBe(false);
    expect(verifyPassword("password", "scrypt:" + "a".repeat(32) + ":" + "b".repeat(128) + ":extra")).toBe(false);
  });
});
