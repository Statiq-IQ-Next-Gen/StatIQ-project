import { describe, expect, it } from "vitest";
import {
  domainsMatch,
  PUBLIC_COMPETENCIES,
  PUBLIC_RESEARCH_PROVENANCE,
  PUBLIC_ROLE_DEFINITIONS,
  stableReferenceId,
} from "@/lib/recommendations/public-learning-catalogue";

describe("public learning reference catalogue", () => {
  it("matches the checked-in research reference catalogue sizes", () => {
    expect(PUBLIC_COMPETENCIES).toHaveLength(19);
    expect(PUBLIC_ROLE_DEFINITIONS).toHaveLength(5);
    expect(PUBLIC_ROLE_DEFINITIONS.reduce((sum, role) => sum + role.requirements.length, 0)).toBe(25);
    expect(PUBLIC_RESEARCH_PROVENANCE).toContain("not an official government standard");
  });

  it("treats seeded domain codes and display labels as compatible", () => {
    expect(domainsMatch("STATISTICAL", "Statistical")).toBe(true);
    expect(domainsMatch("TECHNICAL", "Technical")).toBe(true);
    expect(domainsMatch("DIGITAL_GOVERNANCE", "Digital Governance")).toBe(true);
    expect(domainsMatch("BEHAVIOURAL_MANAGERIAL", "Behavioural")).toBe(true);
    expect(domainsMatch("TECHNICAL", "Statistical")).toBe(false);
  });

  it("creates stable valid UUIDs for reference rows", () => {
    const first = stableReferenceId("role", "public:Data Analyst");
    expect(first).toBe(stableReferenceId("role", "public:Data Analyst"));
    expect(first).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(first).not.toBe(stableReferenceId("role", "public:Research Officer"));
  });
});
