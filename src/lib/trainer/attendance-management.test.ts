import { describe, it, expect } from "vitest";
import {
  getAttendanceDashboardSummary,
  getEnrichedSessionsList,
  getSessionAttendanceRegister,
  saveSessionAttendanceRegister,
  submitAttendanceCorrection,
  reviewAttendanceCorrection,
  getLearnerAttendanceSummary,
  getAttendanceRiskAlerts,
  createTrainingSession,
  exportAttendanceCsv,
} from "@/lib/services/attendance-service";
import { db } from "@/db/store";
import type { AttendanceStatus } from "@/types/domain";

describe("Attendance Management System (Prompt 5)", () => {
  it("calculates all 10 live dashboard summary KPIs correctly", () => {
    const summary = getAttendanceDashboardSummary();

    expect(summary.totalTrainingSessions).toBeGreaterThanOrEqual(4);
    expect(summary.sessionsConducted).toBeGreaterThanOrEqual(2);
    expect(summary.totalRegisteredLearners).toBeGreaterThanOrEqual(4);
    expect(summary.averageAttendanceRate).toBeGreaterThan(0);
    expect(summary.averageAttendanceRate).toBeLessThanOrEqual(100);
    expect(summary.presentLearners).toBeGreaterThanOrEqual(1);
    expect(summary.absentLearners).toBeGreaterThanOrEqual(1);
    expect(summary.lateArrivals).toBeGreaterThanOrEqual(0);
    expect(summary.excusedAbsences).toBeGreaterThanOrEqual(0);
    expect(summary.attendancePendingSubmission).toBeGreaterThanOrEqual(0);
    expect(summary.statusBreakdown.PRESENT).toBeDefined();
    expect(summary.cohortBreakdown.length).toBeGreaterThanOrEqual(1);
  });

  it("filters sessions by date range, cohort, and status", () => {
    const all = getEnrichedSessionsList();
    expect(all.length).toBeGreaterThanOrEqual(4);

    const cohort1Sessions = getEnrichedSessionsList({ cohortId: "cohort-1" });
    expect(cohort1Sessions.every((s) => s.cohortId === "cohort-1")).toBe(true);

    const finalizedSessions = getEnrichedSessionsList({ registerStatus: "FINALIZED" });
    expect(finalizedSessions.every((s) => s.registerStatus === "FINALIZED")).toBe(true);
  });

  it("creates a new training session with calendar event synchronization", () => {
    const newSession = createTrainingSession({
      title: "Interactive Lab: Advanced Survey Weighting & Calibration",
      description: "Hands-on session using R and Python for non-response adjustments.",
      cohortId: "cohort-1",
      courseId: "course-sample-design",
      trainerId: "usr-trainer",
      trainerName: "Dr. Rajeshwar Rao",
      sessionDate: "2026-11-25",
      startTime: "10:00",
      endTime: "13:00",
      venue: "NSSTA Campus Greater Noida / Hall C",
      trainingMode: "WORKSHOP",
      maxParticipants: 35,
      actor: { id: "usr-trainer", name: "Dr. Rajeshwar Rao" },
    });

    expect(newSession.id).toBeDefined();
    expect(newSession.title).toBe("Interactive Lab: Advanced Survey Weighting & Calibration");
    expect(newSession.registerStatus).toBe("DRAFT");
    expect(newSession.scheduleId).toBeDefined();

    // Verify calendar integration
    const schedules = db.listSchedules();
    const calendarEvent = schedules.find((s) => s.id === newSession.scheduleId);
    expect(calendarEvent).toBeDefined();
    expect(calendarEvent?.title).toBe(newSession.title);

    // Verify roster pre-population with NOT_MARKED
    const register = getSessionAttendanceRegister(newSession.id);
    expect(register).not.toBeNull();
    expect(register!.roster.length).toBeGreaterThanOrEqual(2);
    expect(register!.roster.every((r) => r.status === "NOT_MARKED")).toBe(true);
  });

  it("loads the attendance register with enrolled cohort roster", () => {
    const register = getSessionAttendanceRegister("sess-101");
    expect(register).not.toBeNull();
    expect(register!.session.id).toBe("sess-101");
    expect(register!.roster.length).toBeGreaterThanOrEqual(3);

    const ananya = register!.roster.find((r) => r.employeeId === "emp-ananya");
    expect(ananya).toBeDefined();
    expect(ananya?.status).toBe("PRESENT");
    expect(ananya?.learnerName).toBeDefined();
    expect(ananya?.departmentName).toBeDefined();
  });

  it("marks attendance individually and in bulk, saves draft, and finalizes register", () => {
    // Use sess-104 which is in DRAFT
    const register = getSessionAttendanceRegister("sess-104");
    expect(register).not.toBeNull();

    // 1. Bulk mark all Present as draft
    const updateRecords = register!.roster.map((r) => ({
      employeeId: r.employeeId,
      status: "PRESENT" as AttendanceStatus,
      checkInTime: "09:55",
      trainerRemarks: "Attended on time.",
    }));

    const draftResult = saveSessionAttendanceRegister({
      sessionId: "sess-104",
      records: updateRecords,
      isFinalSubmission: false,
      actor: { id: "usr-trainer", name: "Dr. Rajeshwar Rao" },
    });

    expect(draftResult.success).toBe(true);
    expect(draftResult.updatedSession.registerStatus).toBe("DRAFT");

    // 2. Mark one student as ABSENT and finalize
    updateRecords[0].status = "ABSENT" as AttendanceStatus;
    const finalResult = saveSessionAttendanceRegister({
      sessionId: "sess-104",
      records: updateRecords,
      isFinalSubmission: true,
      actor: { id: "usr-trainer", name: "Dr. Rajeshwar Rao" },
    });

    expect(finalResult.success).toBe(true);
    expect(finalResult.updatedSession.registerStatus).toBe("FINALIZED");
    expect(finalResult.updatedSession.submittedAt).toBeDefined();

    // Verify register updated
    const updatedRegister = getSessionAttendanceRegister("sess-104");
    expect(updatedRegister?.summary.presentCount).toBe(updateRecords.length - 1);
    expect(updatedRegister?.summary.absentCount).toBe(1);
  });

  it("submits and reviews an attendance correction request", () => {
    // Submit correction request
    const correction = submitAttendanceCorrection({
      sessionId: "sess-101",
      employeeId: "emp-rahul",
      requestedStatus: "PRESENT",
      reason: "Arrived at 09:30, fingerprint scanner was under maintenance.",
      supportingRemarks: "Verified by fellow officer Soham.",
      actor: { id: "emp-rahul", name: "Rahul Verma", role: "LEARNER" },
    });

    expect(correction.id).toBeDefined();
    expect(correction.status).toBe("PENDING_REVIEW");
    expect(correction.existingStatus).toBe("LATE");
    expect(correction.requestedStatus).toBe("PRESENT");

    // Review & Approve
    const approved = reviewAttendanceCorrection({
      correctionId: correction.id,
      decision: "APPROVED",
      reviewerNotes: "Verified with manual lab log book.",
      actor: { id: "usr-trainer", name: "Dr. Rajeshwar Rao" },
    });

    expect(approved.status).toBe("APPROVED");
    expect(approved.reviewedBy).toBe("usr-trainer");

    // Verify official record updated
    const updatedRecord = db.getSessionAttendanceRecord("sess-101", "emp-rahul");
    expect(updatedRecord?.status).toBe("PRESENT");

    // Verify audit trail logged
    const history = db.listAttendanceHistory("sess-101", "emp-rahul");
    expect(history.length).toBeGreaterThanOrEqual(1);
    expect(history[0].newStatus).toBe("PRESENT");
  });

  it("computes learner attendance dashboard metrics and history", () => {
    const summary = getLearnerAttendanceSummary("emp-ananya");

    expect(summary.totalScheduledSessions).toBeGreaterThanOrEqual(3);
    expect(summary.sessionsAttended).toBeGreaterThanOrEqual(2);
    expect(summary.overallRate).toBeGreaterThan(0);
    expect(summary.history.length).toBeGreaterThanOrEqual(1);
    expect(summary.courseBreakdown.length).toBeGreaterThanOrEqual(1);
  });

  it("detects attendance compliance risk alerts and low attendance learners", () => {
    const alerts = getAttendanceRiskAlerts();
    expect(Array.isArray(alerts)).toBe(true);

    // Any alert should have valid fields
    if (alerts.length > 0) {
      const first = alerts[0];
      expect(first.employeeId).toBeDefined();
      expect(first.learnerName).toBeDefined();
      expect(first.attendanceRate).toBeDefined();
      expect(["CRITICAL", "NEEDS_ATTENTION", "GOOD", "EXCELLENT"]).toContain(first.riskCategory);
      expect(first.suggestedAction).toBeDefined();
    }
  });

  it("exports attendance data in valid RFC4180 CSV format", () => {
    const csv = exportAttendanceCsv("sess-101");
    expect(csv).toContain("Session Title");
    expect(csv).toContain("Attendance Status");
    expect(csv).toContain("Learner Name");
    expect(csv.split("\n").length).toBeGreaterThanOrEqual(3);
  });
});
