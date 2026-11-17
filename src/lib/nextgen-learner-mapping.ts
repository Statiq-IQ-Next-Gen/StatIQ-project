import type { Learner } from "@/lib/nextgen-api";

/**
 * Maps the existing StatIQ demo/application employees
 * to the synthetic research learners.
 *
 * The research experiment intentionally uses synthetic learner IDs
 * (L0001 ... L0500), while the application uses employee IDs.
 *
 * This bridge keeps the research dataset unchanged while allowing
 * the application demo to use the authenticated learner.
 */
const EMPLOYEE_TO_RESEARCH_LEARNER: Record<string, string> = {
  "emp-ananya": "L0001",
  "emp-soham": "L0002",
  "emp-meera": "L0003",
  "emp-arjun": "L0004",
  "emp-leena": "L0005",
  "emp-imran": "L0006",
  "emp-priya": "L0007",
};

/**
 * Returns the research learner ID associated with an
 * authenticated application employee.
 */
export function getResearchLearnerId(
  employeeId: string | null | undefined,
): string | null {
  if (!employeeId) {
    return null;
  }

  return EMPLOYEE_TO_RESEARCH_LEARNER[employeeId] ?? null;
}

/**
 * Optional fallback for the research demo.
 *
 * This should only be used when explicitly viewing the
 * research prototype without an authenticated learner.
 */
export function getDefaultResearchLearnerId(): string {
  return "L0001";
}

/**
 * Checks whether the research learner is available.
 */
export function isResearchLearnerMapped(
  employeeId: string | null | undefined,
): boolean {
  return Boolean(
    employeeId && EMPLOYEE_TO_RESEARCH_LEARNER[employeeId],
  );
}