import { describe, expect, it } from "vitest";
import { isAccountActive } from "@/lib/auth/account-status";

describe("production account status", () => {
  it("rejects disabled users even when status says ACTIVE", () => {
    expect(isAccountActive({ isActive: false, status: "ACTIVE" })).toBe(false);
  });

  it("accepts only accounts with both active indicators", () => {
    expect(isAccountActive({ isActive: true, status: "ACTIVE" })).toBe(true);
    expect(isAccountActive({ isActive: true, status: "DISABLED" })).toBe(false);
    expect(isAccountActive(undefined)).toBe(false);
  });
});
