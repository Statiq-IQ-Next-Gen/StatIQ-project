import { describe, it, expect } from "vitest";
import { db } from "@/db/store";
import {
  getAssignmentsDashboardSummary,
  getEnrichedAssignmentsList,
  getAssignmentDetailAnalytics,
  createNewAssignment,
  allocateAssignmentBatch,
  submitAssignmentWork,
  evaluateAssignmentSubmission,
  getLearnerAssignments,
} from "@/lib/services/assignment-service";

describe("Assignments & Practical Evaluation Management System", () => {
  it("calculates high-level assignment dashboard summary KPIs", () => {
    const summary = getAssignmentsDashboardSummary();
    expect(summary.totalAssignments).toBeGreaterThanOrEqual(4);
    expect(summary.publishedAssignments).toBeGreaterThanOrEqual(3);
    expect(summary.totalSubmissions).toBeGreaterThanOrEqual(2);
    expect(summary.pendingEvaluations).toBeGreaterThanOrEqual(1);
    expect(summary.onTimeRate).toBeGreaterThanOrEqual(50);
    expect(summary.typeBreakdown.STATISTICAL_ANALYSIS).toBeGreaterThanOrEqual(1);
  });

  it("filters and enriches assignment list by type and status", () => {
    const all = getEnrichedAssignmentsList();
    expect(all.length).toBeGreaterThanOrEqual(4);

    const sqlTasks = getEnrichedAssignmentsList({ type: "SQL_EXERCISE" });
    expect(sqlTasks.length).toBeGreaterThanOrEqual(1);
    expect(sqlTasks[0].type).toBe("SQL_EXERCISE");
    expect(sqlTasks[0].competencyName).toBeDefined();

    const searchResults = getEnrichedAssignmentsList({ search: "PLFS" });
    expect(searchResults.length).toBeGreaterThanOrEqual(1);
    expect(searchResults[0].title).toContain("PLFS");
  });

  it("retrieves full detail, submissions, and metrics for an assignment", () => {
    const detail = getAssignmentDetailAnalytics("asg-nss-sampling");
    expect(detail).not.toBeNull();
    if (detail) {
      expect(detail.assignment.id).toBe("asg-nss-sampling");
      expect(detail.stats.allocatedCount).toBeGreaterThanOrEqual(2);
      expect(detail.allocatedLearners.length).toBeGreaterThanOrEqual(2);
      expect(detail.submissions.length).toBeGreaterThanOrEqual(1);
      expect(detail.activityLogs.length).toBeGreaterThanOrEqual(1);
      expect(detail.stats.averageScore).toBeGreaterThanOrEqual(70);
    }
  });

  it("creates a new assignment with rubric and validates constraints", () => {
    expect(() =>
      createNewAssignment({
        title: "",
        instructions: "Some instructions",
        type: "PYTHON_TASK",
        competencyId: "c-python",
        startDate: new Date().toISOString(),
        deadline: new Date(Date.now() + 86400000).toISOString(),
        trainerId: "usr-trainer",
        rubric: [{ name: "Accuracy", description: "Accurate code", maxMarks: 100 }],
      })
    ).toThrow("Assignment title is required");

    const newAsg = createNewAssignment({
      title: "Automated Web Scraping of Commodity Price Bulletins",
      instructions: "1. Scrape Agmarknet daily price tables.\n2. Store in cleaned CSV format.",
      type: "PYTHON_TASK",
      competencyId: "c-python",
      difficulty: "medium",
      estimatedMinutes: 90,
      maxMarks: 100,
      passingMarks: 60,
      startDate: new Date().toISOString(),
      deadline: new Date(Date.now() + 7 * 86400000).toISOString(),
      trainerId: "usr-trainer",
      rubric: [
        { name: "Parser Reliability", description: "Handles broken HTML tags", maxMarks: 50 },
        { name: "Data Normalization", description: "Cleans price columns", maxMarks: 50 },
      ],
      targetLearnerIds: ["emp-amit"],
    });

    expect(newAsg.id).toBeDefined();
    expect(newAsg.rubric.length).toBe(2);
    expect(newAsg.status).toBe("ACTIVE");

    // Verify allocated learner
    const allocations = db.listAssignmentAllocations(newAsg.id);
    expect(allocations.some((a) => a.employeeId === "emp-amit")).toBe(true);
  });

  it("handles batch assignment allocation to learners and cohorts", () => {
    const asg = db.listAssignments()[0];
    const initialAllocations = db.listAssignmentAllocations(asg.id).length;

    const res = allocateAssignmentBatch(asg.id, ["emp-deepa", "emp-kavita"], undefined, "usr-trainer");
    expect(res.allocatedCount).toBe(2);

    const newAllocations = db.listAssignmentAllocations(asg.id).length;
    expect(newAllocations).toBe(initialAllocations + 2);
  });

  it("processes learner practical work submissions and increments version", () => {
    const asg = db.listAssignments()[0];
    const empId = "emp-kavita";

    // Allocate first
    allocateAssignmentBatch(asg.id, [empId]);

    const sub = submitAssignmentWork({
      assignmentId: asg.id,
      employeeId: empId,
      comments: "Implemented stratified sampling using Python random sampling module.",
      files: [
        {
          fileName: "sampling_exercise.py",
          fileSize: 12400,
          mimeType: "text/x-python",
          fileData: "import numpy as np\nprint('Sampling done')",
        },
      ],
    });

    expect(sub.id).toBeDefined();
    expect(sub.version).toBe(1);
    expect(sub.status).toBe("SUBMITTED");
    expect(sub.files.length).toBe(1);

    // Verify submission is retrieved
    const submissions = db.listAssignmentSubmissions(asg.id, empId);
    expect(submissions.length).toBe(1);
    expect(submissions[0].id).toBe(sub.id);
  });

  it("evaluates submission, calculates rubric scores, and DIRECTLY UPDATES competency engine", () => {
    // Let's create an assignment and submission to evaluate
    const testAsg = createNewAssignment({
      title: "Specialized GVA Calculation Test",
      instructions: "Calculate GVA from manufacturing census data.",
      type: "STATISTICAL_ANALYSIS",
      competencyId: "c-sampling",
      maxMarks: 100,
      passingMarks: 60,
      startDate: new Date().toISOString(),
      deadline: new Date(Date.now() + 10 * 86400000).toISOString(),
      trainerId: "usr-trainer",
      rubric: [
        { name: "Methodology", description: "Accurate formulas", maxMarks: 50 },
        { name: "Code Execution", description: "Reproducible code", maxMarks: 50 },
      ],
      targetLearnerIds: ["emp-soham"],
    });

    const sub = submitAssignmentWork({
      assignmentId: testAsg.id,
      employeeId: "emp-soham",
      comments: "Finished calculation pipeline with complete cross-checks.",
      files: [{ fileName: "gva_test.py", fileSize: 8500, mimeType: "text/x-python" }],
    });

    const rubricCriterion1 = testAsg.rubric[0].id;
    const rubricCriterion2 = testAsg.rubric[1].id;

    // Record initial competency score for Soham
    const initialCompetency = db
      .listEmployeeCompetencies("emp-soham")
      .find((c) => c.competencyId === "c-sampling");
    const initialScore = initialCompetency?.score ?? 50;

    // Evaluate
    const evaluated = evaluateAssignmentSubmission({
      submissionId: sub.id,
      trainerId: "usr-trainer",
      trainerName: "Dr. Rajeshwar Rao",
      rubricScores: {
        [rubricCriterion1]: 48,
        [rubricCriterion2]: 46,
      },
      feedback: "Exceptional methodological precision and clean implementation.",
      strengths: ["Flawless GVA equations", "Well structured code"],
      improvements: ["Add more unit tests"],
      isDraft: false,
    });

    expect(evaluated.status).toBe("EVALUATED");
    expect(evaluated.rawScore).toBe(94);
    expect(evaluated.finalScore).toBe(94);
    expect(evaluated.percentage).toBe(94);
    expect(evaluated.passed).toBe(true);

    // CRITICAL CHECK: Verify that db.upsertEmployeeCompetency updated Soham's competency!
    const updatedComp = db
      .listEmployeeCompetencies("emp-soham")
      .find((c) => c.competencyId === "c-sampling");

    expect(updatedComp).toBeDefined();
    if (updatedComp) {
      expect(updatedComp.evidenceSource).toBe("trainer_evaluation");
      expect(updatedComp.confidence).toBeGreaterThanOrEqual(0.9);
      expect(updatedComp.score).toBeGreaterThan(initialScore);
    }

    // Verify learner received notification
    const notifications = db.listNotifications("u-soham");
    expect(notifications.some((n) => n.title.includes("Assignment Evaluated"))).toBe(true);
  });

  it("retrieves assignments allocated to learner with submission statuses", () => {
    const learnerAssignments = getLearnerAssignments("emp-ananya");
    expect(learnerAssignments.length).toBeGreaterThanOrEqual(1);

    const first = learnerAssignments[0];
    if (first) {
      expect(first.assignment).toBeDefined();
      expect(first.status).toBeDefined();
      expect(first.submissionsCount).toBeGreaterThanOrEqual(1);
    }
  });
});
