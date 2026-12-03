import { describe, expect, it } from "vitest";
import { canAccess, redirectForAuthenticatedUser, redirectForRole } from "@/lib/auth/session";

describe("role dashboard access", () => {
  it("restricts each dashboard to its intended roles", () => {
    expect(canAccess("LEARNER", "learner")).toBe(true);
    expect(canAccess("LEARNER", "trainer")).toBe(false);
    expect(canAccess("LEARNER", "admin")).toBe(false);
    expect(canAccess("TRAINER", "learner")).toBe(false);
    expect(canAccess("TRAINER", "trainer")).toBe(true);
    expect(canAccess("TRAINER", "admin")).toBe(false);
    expect(canAccess("CONTENT_MANAGER", "trainer")).toBe(true);
    expect(canAccess("ORG_ADMIN", "admin")).toBe(true);
    expect(canAccess("SUPER_ADMIN", "admin")).toBe(true);
  });

  it("redirects role-specific dashboard denials to the correct landing area", () => {
    expect(redirectForRole("LEARNER")).toBe("/learner");
    expect(redirectForRole("TRAINER")).toBe("/trainer");
    expect(redirectForRole("CONTENT_MANAGER")).toBe("/trainer");
    expect(redirectForRole("ORG_ADMIN")).toBe("/admin");
    expect(redirectForRole("SUPER_ADMIN")).toBe("/admin");
  });

  it("routes learners to the dashboard regardless of optional profile or role setup", () => {
    expect(redirectForAuthenticatedUser("LEARNER")).toBe("/learner");
    expect(redirectForAuthenticatedUser("TRAINER")).toBe("/trainer");
  });

  it("keeps the learner boundary on NextGen routes", () => {
    expect(canAccess("LEARNER", "learner")).toBe(true);
    expect(canAccess("TRAINER", "learner")).toBe(false);
    expect(canAccess("ORG_ADMIN", "learner")).toBe(false);
  });
});
