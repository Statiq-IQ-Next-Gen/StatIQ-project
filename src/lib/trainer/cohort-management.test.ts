import { describe, it, expect } from "vitest";
import { db } from "@/db/store";
import {
  getCohortsDashboardSummary,
  getCohortDetailAnalytics,
  parseAndValidateLearnersCsv,
  assignCoursesToCohortBatch,
  compareCohortsBatch,
} from "@/lib/services/cohort-service";

describe("Cohort & Batch Management System", () => {
  it("calculates high-level cohort dashboard summary KPIs", () => {
    const summary = getCohortsDashboardSummary();
    expect(summary.totalCohorts).toBeGreaterThanOrEqual(3);
    expect(summary.activeCohorts).toBeGreaterThanOrEqual(1);
    expect(summary.totalEnrolledLearners).toBeGreaterThanOrEqual(1);
    expect(summary.avgCohortReadiness).toBeGreaterThanOrEqual(60);
  });

  it("retrieves full 7-tab analytics and domain breakdown for a cohort", () => {
    const cohorts = db.listCohorts();
    const cohortId = cohorts[0].id;
    const analytics = getCohortDetailAnalytics(cohortId);

    expect(analytics).not.toBeNull();
    if (analytics) {
      expect(analytics.cohort.id).toBe(cohortId);
      expect(analytics.learners.length).toBeGreaterThanOrEqual(1);
      expect(analytics.domainBreakdown.length).toBe(4); // 4 official domains
      expect(analytics.kpis.avgReadiness).toBeGreaterThanOrEqual(50);
      expect(analytics.activityLogs.length).toBeGreaterThanOrEqual(1);
    }
  });

  it("validates and parses bulk learner CSV files properly", () => {
    const existingIds = new Set(["emp-ananya"]);

    const validCsv =
      `Name,Identifier,Department,Designation\n` +
      `Soham Patel,emp-soham,Field Operations Division (FOD),Statistical Officer\n` +
      `Meera Nair,emp-meera,National Accounts Division (NAD),Senior Statistical Officer\n`;

    const result = parseAndValidateLearnersCsv(validCsv, existingIds);
    expect(result.summary.totalRows).toBe(2);
    expect(result.summary.validRecords).toBe(2);
    expect(result.summary.invalidRecords).toBe(0);
    expect(result.valid.length).toBe(2);
  });

  it("detects duplicates and invalid accounts in CSV import", () => {
    const existingIds = new Set(["emp-ananya"]);

    const invalidCsv =
      `Name,Identifier,Department,Designation\n` +
      `Ananya Sharma,emp-ananya,SDRD,Statistical Officer\n` + // already in cohort
      `Ghost User,ghost@fake.com,None,None\n` + // non-existent account
      `Soham Patel,emp-soham,FOD,Statistical Officer\n` +
      `Soham Patel,emp-soham,FOD,Statistical Officer\n`; // duplicate in file

    const result = parseAndValidateLearnersCsv(invalidCsv, existingIds);
    expect(result.summary.duplicateRecords).toBeGreaterThanOrEqual(2);
    expect(result.summary.invalidRecords).toBeGreaterThanOrEqual(1);
    expect(result.errors.length).toBeGreaterThanOrEqual(2);
  });

  it("assigns courses to cohort learners and dispatches notifications", () => {
    const cohort = db.listCohorts()[0];
    const initialEnrCount = db.listEnrollments().length;

    const res = assignCoursesToCohortBatch(
      cohort.id,
      ["course-sample-design"],
      true,
      new Date(Date.now() + 14 * 86400000).toISOString(),
      "usr-trainer"
    );

    expect(res.coursesCount).toBe(1);
    expect(res.learnersTargeted).toBeGreaterThanOrEqual(1);

    // Verify activity log recorded
    const logs = db.listCohortActivityLogs(cohort.id);
    expect(logs.some((l) => l.action === "COURSES_BATCH_ASSIGNED")).toBe(true);
  });

  it("executes multi-cohort comparative analysis", () => {
    const cohorts = db.listCohorts().slice(0, 2);
    const comparison = compareCohortsBatch(cohorts.map((c) => c.id));

    expect(comparison.length).toBe(2);
    expect(comparison[0].domainPerformance.length).toBe(4);
    expect(comparison[0].capacityUtilization).toBeGreaterThanOrEqual(0);
  });
});
