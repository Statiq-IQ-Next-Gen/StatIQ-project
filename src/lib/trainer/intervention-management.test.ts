import { describe, it, expect } from "vitest";
import { db } from "@/db/store";
import {
  getInterventionsDashboardSummary,
  getEnrichedInterventionsList,
  detectLearnersNeedingRemediation,
  getInterventionDetailAnalytics,
  createTrainingIntervention,
  recordActivityProgress,
  verifyIntervention,
  getLearnerInterventions,
} from "@/lib/services/intervention-service";

describe("Training Intervention & Remediation Management System", () => {
  it("calculates high-level intervention dashboard summary KPIs", () => {
    const summary = getInterventionsDashboardSummary();
    expect(summary.totalInterventions).toBeGreaterThanOrEqual(4);
    expect(summary.activeInterventions).toBeGreaterThanOrEqual(1);
    expect(summary.pendingVerification).toBeGreaterThanOrEqual(1);
    expect(summary.overdueInterventions).toBeGreaterThanOrEqual(1);
    expect(summary.averageCompetencyImprovement).toBeGreaterThan(0);
    expect(summary.interventionSuccessRate).toBeGreaterThanOrEqual(50);
  });

  it("filters and enriches interventions list by status, competency, and search", () => {
    const all = getEnrichedInterventionsList();
    expect(all.length).toBeGreaterThanOrEqual(4);

    const pending = getEnrichedInterventionsList({ status: "VERIFICATION_PENDING" });
    expect(pending.length).toBeGreaterThanOrEqual(1);
    expect(pending[0].status).toBe("VERIFICATION_PENDING");
    expect(pending[0].learnerName).toBeDefined();

    const searchResults = getEnrichedInterventionsList({ search: "Sampling" });
    expect(searchResults.length).toBeGreaterThanOrEqual(1);
  });

  it("automatically detects skill-gaps, assigns priorities, and recommends learning activities", () => {
    const detected = detectLearnersNeedingRemediation();
    expect(detected.length).toBeGreaterThanOrEqual(1);

    const criticalOrHigh = detected.filter((d) => d.priority === "CRITICAL" || d.priority === "HIGH");
    expect(criticalOrHigh.length).toBeGreaterThanOrEqual(1);

    const top = detected[0];
    expect(top.employeeId).toBeDefined();
    expect(top.competencyId).toBeDefined();
    expect(top.gap).toBeGreaterThanOrEqual(10);
    expect(top.recommendedActivities.length).toBeGreaterThanOrEqual(1);
  });

  it("creates a new training intervention with multi-activity learning plan and snapshots baseline", () => {
    const emp = db.getEmployee("emp-soham") || db.listEmployees()[0];

    const itv = createTrainingIntervention({
      title: "Index Numbers & Deflators Special Remediation",
      objective: "Close 25-point gap in constant price GDP deflation formulas.",
      category: "STATISTICAL_METHODOLOGY",
      priority: "HIGH",
      trainerId: "usr-trainer",
      employeeId: emp.id,
      competencyId: "c-sampling",
      deadline: new Date(Date.now() + 14 * 86400000).toISOString(),
      targetScore: 75,
      activities: [
        {
          title: "Sampling Foundations Course",
          type: "COURSE",
          targetId: "crs-sampling",
          durationMinutes: 120,
        },
        {
          title: "Sampling Post-Assessment",
          type: "ASSESSMENT",
          targetId: "asm-sampling",
          durationMinutes: 45,
          isMandatory: true,
        },
      ],
      allowDuplicate: true,
    });

    expect(itv.id).toBeDefined();
    expect(itv.status).toBe("ACTIVE");
    expect(itv.initialScore).toBeGreaterThanOrEqual(0);
    expect(itv.initialGap).toBeGreaterThanOrEqual(0);

    // Verify activities were created
    const acts = db.listInterventionActivities(itv.id);
    expect(acts.length).toBe(2);

    // Verify progress records initialized
    const progress = db.listInterventionActivityProgress(itv.id, emp.id);
    expect(progress.length).toBe(2);
    expect(progress[0].status).toBe("NOT_STARTED");
  });

  it("tracks activity progress and automatically advances lifecycle status", () => {
    const itv = createTrainingIntervention({
      title: "Test Status Transition Plan",
      objective: "Verify automatic lifecycle transitions.",
      category: "TECHNICAL_SKILLS",
      priority: "MEDIUM",
      trainerId: "usr-trainer",
      employeeId: "emp-meera",
      competencyId: "c-sql",
      deadline: new Date(Date.now() + 10 * 86400000).toISOString(),
      activities: [
        { title: "Module A", type: "MODULE", durationMinutes: 60 },
        { title: "Module B", type: "MODULE", durationMinutes: 60 },
      ],
      allowDuplicate: true,
    });

    const acts = db.listInterventionActivities(itv.id);

    // Complete Activity 1 -> should transition to LEARNING_IN_PROGRESS
    const res1 = recordActivityProgress(itv.id, acts[0].id, "emp-meera", {
      status: "COMPLETED",
      score: 85,
    });
    expect(res1.intervention.status).toBe("LEARNING_IN_PROGRESS");
    expect(res1.intervention.progressPercent).toBe(50);

    // Complete Activity 2 -> should transition to VERIFICATION_PENDING (100% complete)
    const res2 = recordActivityProgress(itv.id, acts[1].id, "emp-meera", {
      status: "COMPLETED",
      score: 90,
    });
    expect(res2.intervention.status).toBe("VERIFICATION_PENDING");
    expect(res2.intervention.progressPercent).toBe(100);
  });

  it("verifies pre- and post-training scores, updates competency, and successfully closes intervention", () => {
    // itv-104 is in VERIFICATION_PENDING for emp-ananya on c-python
    const detail = getInterventionDetailAnalytics("itv-104");
    expect(detail).not.toBeNull();
    if (!detail) return;

    const initialComp = db
      .listEmployeeCompetencies("emp-ananya")
      .find((c) => c.competencyId === "c-python");
    const baseline = detail.metrics.baselineScore;

    // Execute verification
    const { verification, intervention } = verifyIntervention({
      interventionId: "itv-104",
      trainerId: "usr-trainer",
      trainerName: "Dr. Rajeshwar Rao",
      outcome: "SUCCESSFULLY_REMEDIATED",
      evaluatorComments: "Officer Ananya demonstrated exceptional proficiency in Python ETL pipelines and scored 85% in post-training verification exam.",
      postScore: 85,
    });

    expect(verification.outcome).toBe("SUCCESSFULLY_REMEDIATED");
    expect(verification.postScore).toBe(85);
    expect(verification.competencyGain).toBe(85 - baseline);
    expect(verification.remainingGap).toBe(0);
    expect(verification.gapReductionPercent).toBe(100);

    expect(intervention.status).toBe("CLOSED");
    expect(intervention.closedAt).toBeDefined();

    // Verify competency engine updated
    const updatedComp = db
      .listEmployeeCompetencies("emp-ananya")
      .find((c) => c.competencyId === "c-python");
    expect(updatedComp).toBeDefined();
    if (updatedComp) {
      expect(updatedComp.score).toBe(85);
      expect(updatedComp.evidenceSource).toBe("trainer_evaluation");
      expect(updatedComp.confidence).toBeGreaterThanOrEqual(0.9);
    }
  });

  it("retrieves assigned interventions and activities for the learner workspace", () => {
    const learnerInterventions = getLearnerInterventions("emp-priya");
    expect(learnerInterventions.length).toBeGreaterThanOrEqual(1);

    const first = learnerInterventions[0];
    expect(first.intervention.id).toBeDefined();
    expect(first.competencyName).toBeDefined();
    expect(first.activities.length).toBeGreaterThanOrEqual(1);
  });
});
