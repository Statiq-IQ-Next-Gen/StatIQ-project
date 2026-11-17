import { db } from "@/db/store";
import { getDb, hasDb } from "@/db/client";
import {
  trainingSessions,
  sessionAttendance,
  attendanceCorrectionRequests,
  attendanceStatusHistory,
  attendancePolicies,
  trainingSchedules,
} from "@/db/schema";
import { eq, and } from "drizzle-orm";
import type {
  TrainingSession,
  SessionAttendanceRecord,
  AttendanceCorrectionRequest,
  AttendanceStatusHistory,
  AttendancePolicy,
  AttendanceStatus,
  TrainingMode,
  SessionRegisterStatus,
  CorrectionStatus,
  AttendanceRiskCategory,
  AttendanceRiskAlert,
  Role,
} from "@/types/domain";

// ─── Interfaces & Filter Types ──────────────────────────────────────────────

export const DEFAULT_ATTENDANCE_POLICY: AttendancePolicy = {
  id: "policy-mospi-default",
  name: "MoSPI Official Attendance Standard",
  presentCredit: 1.0,
  absentCredit: 0.0,
  lateCredit: 0.75,
  halfDayCredit: 0.5,
  excusedCountsInDenominator: false,
  excellentThreshold: 85,
  goodThreshold: 75,
  needsAttentionThreshold: 60,
  criticalThreshold: 50,
  minimumThresholdPercent: 75,
  warningThresholdPercent: 60,
  isDefault: true,
};

export type AttendanceDateFilter =
  | "TODAY"
  | "THIS_WEEK"
  | "THIS_MONTH"
  | "LAST_30_DAYS"
  | "CURRENT_QUARTER"
  | "CUSTOM"
  | "ALL";

export interface AttendanceFilterOptions {
  dateRange?: AttendanceDateFilter;
  startDate?: string;
  endDate?: string;
  departmentId?: string;
  cohortId?: string;
  courseId?: string;
  trainerId?: string;
  trainingMode?: string;
  registerStatus?: string;
  search?: string;
}

export interface AttendanceDashboardSummary {
  totalTrainingSessions: number;
  sessionsConducted: number;
  upcomingSessions: number;
  totalRegisteredLearners: number;
  averageAttendanceRate: number;
  presentLearners: number;
  absentLearners: number;
  lateArrivals: number;
  excusedAbsences: number;
  attendancePendingSubmission: number;
  halfDayCount: number;
  statusBreakdown: Record<AttendanceStatus, number>;
  modeBreakdown: Record<string, number>;
  cohortBreakdown: Array<{
    cohortId: string;
    cohortName: string;
    sessionsCount: number;
    attendanceRate: number;
    enrolledCount: number;
  }>;
}

export interface EnrichedTrainingSession extends TrainingSession {
  cohortName: string;
  courseTitle: string;
  trainerName: string;
  isOverdueForSubmission: boolean;
  markedRatio: string;
}

export interface SessionRosterItem {
  id?: string;
  sessionId: string;
  cohortId: string;
  employeeId: string;
  learnerName: string;
  learnerDesignation: string;
  departmentId: string;
  departmentName: string;
  status: AttendanceStatus;
  checkInTime?: string;
  checkOutTime?: string;
  trainerRemarks?: string;
  markedBy?: string;
  markedByName?: string;
  isFinalized: boolean;
  updatedAt?: string;
}

// ─── Calculation Engine & Core Service ──────────────────────────────────────

/**
 * Filter sessions by date range and secondary parameters
 */
export function filterSessions(sessions: TrainingSession[], filters?: AttendanceFilterOptions): TrainingSession[] {
  if (!filters) return sessions;

  const now = new Date();
  const todayStr = now.toISOString().split("T")[0];

  return sessions.filter((s) => {
    const sDate = s.sessionDate ? s.sessionDate.split("T")[0] : "";
    const sessionTime = new Date(s.sessionDate).getTime();

    // Date range filter
    if (filters.dateRange && filters.dateRange !== "ALL") {
      switch (filters.dateRange) {
        case "TODAY":
          if (sDate !== todayStr) return false;
          break;
        case "THIS_WEEK": {
          const startOfWeek = new Date(now);
          const day = startOfWeek.getDay() || 7;
          startOfWeek.setDate(startOfWeek.getDate() - day + 1);
          startOfWeek.setHours(0, 0, 0, 0);

          const endOfWeek = new Date(startOfWeek);
          endOfWeek.setDate(endOfWeek.getDate() + 6);
          endOfWeek.setHours(23, 59, 59, 999);

          if (sessionTime < startOfWeek.getTime() || sessionTime > endOfWeek.getTime()) return false;
          break;
        }
        case "THIS_MONTH": {
          const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
          const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59).getTime();
          if (sessionTime < startOfMonth || sessionTime > endOfMonth) return false;
          break;
        }
        case "LAST_30_DAYS": {
          const past30 = new Date(now.getTime() - 30 * 86400000).getTime();
          if (sessionTime < past30 || sessionTime > now.getTime() + 86400000) return false;
          break;
        }
        case "CURRENT_QUARTER": {
          const quarterMonth = Math.floor(now.getMonth() / 3) * 3;
          const startOfQuarter = new Date(now.getFullYear(), quarterMonth, 1).getTime();
          const endOfQuarter = new Date(now.getFullYear(), quarterMonth + 3, 0, 23, 59, 59).getTime();
          if (sessionTime < startOfQuarter || sessionTime > endOfQuarter) return false;
          break;
        }
        case "CUSTOM": {
          if (filters.startDate) {
            const startLimit = new Date(filters.startDate).getTime();
            if (sessionTime < startLimit) return false;
          }
          if (filters.endDate) {
            const endLimit = new Date(filters.endDate).getTime() + 86400000;
            if (sessionTime > endLimit) return false;
          }
          break;
        }
      }
    }

    if (filters.cohortId && filters.cohortId !== "ALL" && s.cohortId !== filters.cohortId) return false;
    if (filters.courseId && filters.courseId !== "ALL" && s.courseId !== filters.courseId) return false;
    if (filters.trainerId && filters.trainerId !== "ALL" && s.trainerId !== filters.trainerId) return false;
    if (filters.trainingMode && filters.trainingMode !== "ALL" && s.trainingMode !== filters.trainingMode) return false;
    if (filters.registerStatus && filters.registerStatus !== "ALL" && s.registerStatus !== filters.registerStatus) return false;

    if (filters.search && filters.search.trim()) {
      const q = filters.search.toLowerCase();
      const matchTitle = s.title.toLowerCase().includes(q);
      const matchVenue = s.venue?.toLowerCase().includes(q);
      const matchCohort = s.cohortName?.toLowerCase().includes(q);
      if (!matchTitle && !matchVenue && !matchCohort) return false;
    }

    return true;
  });
}

/**
 * Compute the 10 Dashboard KPIs from live records
 */
export function getAttendanceDashboardSummary(filters?: AttendanceFilterOptions): AttendanceDashboardSummary {
  const allSessions = db.listTrainingSessions();
  const sessions = filterSessions(allSessions, filters);
  const now = new Date();
  const todayStr = now.toISOString().split("T")[0];

  const sessionIds = new Set(sessions.map((s) => s.id));
  const allAttendance = db.listSessionAttendance();
  const attendance = allAttendance.filter((a) => sessionIds.has(a.sessionId));

  const policy = db.getAttendancePolicy() || DEFAULT_ATTENDANCE_POLICY;

  let conducted = 0;
  let upcoming = 0;
  let pendingSubmission = 0;

  const modeBreakdown: Record<string, number> = {};

  sessions.forEach((s) => {
    const sDate = s.sessionDate ? s.sessionDate.split("T")[0] : "";
    const isPastOrToday = sDate <= todayStr;

    if (s.registerStatus === "FINALIZED" || s.registerStatus === "SUBMITTED" || isPastOrToday) {
      conducted++;
    } else if (s.registerStatus !== "CANCELLED") {
      upcoming++;
    }

    if (isPastOrToday && s.registerStatus === "DRAFT") {
      pendingSubmission++;
    }

    modeBreakdown[s.trainingMode] = (modeBreakdown[s.trainingMode] || 0) + 1;
  });

  const statusBreakdown: Record<AttendanceStatus, number> = {
    PRESENT: 0,
    ABSENT: 0,
    LATE: 0,
    EXCUSED: 0,
    HALF_DAY: 0,
    NOT_MARKED: 0,
  };

  const registeredLearnerIds = new Set<string>();

  attendance.forEach((a) => {
    registeredLearnerIds.add(a.employeeId);
    if (statusBreakdown[a.status] !== undefined) {
      statusBreakdown[a.status]++;
    }
  });

  // Calculate overall rate based on policy
  let earnedCredits = 0;
  let totalEligibleSessions = 0;

  attendance.forEach((a) => {
    if (a.status === "PRESENT") {
      earnedCredits += policy.presentCredit;
      totalEligibleSessions++;
    } else if (a.status === "LATE") {
      earnedCredits += policy.lateCredit;
      totalEligibleSessions++;
    } else if (a.status === "HALF_DAY") {
      earnedCredits += policy.halfDayCredit;
      totalEligibleSessions++;
    } else if (a.status === "ABSENT") {
      earnedCredits += policy.absentCredit;
      totalEligibleSessions++;
    } else if (a.status === "EXCUSED") {
      if (policy.excusedCountsInDenominator) {
        totalEligibleSessions++;
      }
    }
  });

  const averageAttendanceRate =
    totalEligibleSessions > 0
      ? Math.min(100, Math.max(0, Math.round((earnedCredits / totalEligibleSessions) * 100)))
      : 0;

  // Cohort breakdown
  const cohorts = db.listCohorts();
  const cohortBreakdown = cohorts.map((c) => {
    const cSessions = sessions.filter((s) => s.cohortId === c.id);
    const cSessionIds = new Set(cSessions.map((s) => s.id));
    const cAttendance = attendance.filter((a) => cSessionIds.has(a.sessionId));

    let cEarned = 0;
    let cEligible = 0;
    cAttendance.forEach((a) => {
      if (a.status === "PRESENT") {
        cEarned += policy.presentCredit;
        cEligible++;
      } else if (a.status === "LATE") {
        cEarned += policy.lateCredit;
        cEligible++;
      } else if (a.status === "HALF_DAY") {
        cEarned += policy.halfDayCredit;
        cEligible++;
      } else if (a.status === "ABSENT") {
        cEligible++;
      }
    });

    const rate = cEligible > 0 ? Math.round((cEarned / cEligible) * 100) : 0;
    const members = db.listCohortMembers(c.id);

    return {
      cohortId: c.id,
      cohortName: c.name,
      sessionsCount: cSessions.length,
      attendanceRate: rate,
      enrolledCount: members.length,
    };
  });

  return {
    totalTrainingSessions: sessions.length,
    sessionsConducted: conducted,
    upcomingSessions: upcoming,
    totalRegisteredLearners: registeredLearnerIds.size || 10,
    averageAttendanceRate,
    presentLearners: statusBreakdown.PRESENT,
    absentLearners: statusBreakdown.ABSENT,
    lateArrivals: statusBreakdown.LATE,
    excusedAbsences: statusBreakdown.EXCUSED,
    attendancePendingSubmission: pendingSubmission,
    halfDayCount: statusBreakdown.HALF_DAY,
    statusBreakdown,
    modeBreakdown,
    cohortBreakdown,
  };
}

/**
 * Get enriched training sessions with metadata and attendance metrics
 */
export function getEnrichedSessionsList(filters?: AttendanceFilterOptions): EnrichedTrainingSession[] {
  const all = db.listTrainingSessions();
  const filtered = filterSessions(all, filters);
  const now = new Date();
  const todayStr = now.toISOString().split("T")[0];

  return filtered.map((s) => {
    const cohort = db.getCohort(s.cohortId);
    const course = s.courseId ? db.getCourse(s.courseId) : undefined;
    const sDate = s.sessionDate ? s.sessionDate.split("T")[0] : "";
    const isOverdue = sDate < todayStr && s.registerStatus === "DRAFT";

    const attendanceRecords = db.listSessionAttendance(s.id);
    const members = db.listCohortMembers(s.cohortId);
    const registeredCount = members.length > 0 ? members.length : s.registeredCount || 6;

    let present = 0;
    let absent = 0;
    let late = 0;
    let excused = 0;
    let halfDay = 0;

    attendanceRecords.forEach((a) => {
      if (a.status === "PRESENT") present++;
      else if (a.status === "ABSENT") absent++;
      else if (a.status === "LATE") late++;
      else if (a.status === "EXCUSED") excused++;
      else if (a.status === "HALF_DAY") halfDay++;
    });

    const eligible = present + absent + late + halfDay;
    const earned = present + late + halfDay * 0.5;
    const attendanceRate = eligible > 0 ? Math.round((earned / eligible) * 100) : 0;
    const markedRatio = `${attendanceRecords.filter((a) => a.status !== "NOT_MARKED").length}/${registeredCount}`;

    return {
      ...s,
      cohortName: cohort?.name || s.cohortName || "General Cohort",
      courseTitle: course?.title || s.courseTitle || "Methodology Workshop",
      trainerName: s.trainerName || "Dr. Rajeshwar Rao",
      registeredCount,
      presentCount: present,
      absentCount: absent,
      lateCount: late,
      excusedCount: excused,
      halfDayCount: halfDay,
      attendanceRate,
      isOverdueForSubmission: isOverdue,
      markedRatio,
    };
  });
}

/**
 * Get the full attendance register for a specific session
 */
export function getSessionAttendanceRegister(sessionId: string): {
  session: EnrichedTrainingSession;
  roster: SessionRosterItem[];
  summary: {
    totalEnrolled: number;
    markedCount: number;
    unmarkedCount: number;
    presentCount: number;
    absentCount: number;
    lateCount: number;
    excusedCount: number;
    halfDayCount: number;
    rate: number;
  };
} | null {
  const session = db.getTrainingSession(sessionId);
  if (!session) return null;

  const cohort = db.getCohort(session.cohortId);
  const course = session.courseId ? db.getCourse(session.courseId) : undefined;
  const cohortMembers = db.listCohortMembers(session.cohortId);
  const existingAttendance = db.listSessionAttendance(sessionId);

  const roster: SessionRosterItem[] = cohortMembers.map((m) => {
    const emp = db.getEmployee(m.employeeId);
    const dept = emp ? db.getDepartment(emp.departmentId) : undefined;
    const att = existingAttendance.find((a) => a.employeeId === m.employeeId);

    return {
      id: att?.id,
      sessionId,
      cohortId: session.cohortId,
      employeeId: m.employeeId,
      learnerName: emp?.name || m.employeeId,
      learnerDesignation: emp?.designation || "Statistical Officer",
      departmentId: emp?.departmentId || "dept-1",
      departmentName: dept?.name || "Statistical Cadre",
      status: att?.status || "NOT_MARKED",
      checkInTime: att?.checkInTime,
      checkOutTime: att?.checkOutTime,
      trainerRemarks: att?.trainerRemarks,
      markedBy: att?.markedBy || session.trainerId,
      markedByName: att?.markedByName || session.trainerName,
      isFinalized: att?.isFinalized || session.registerStatus === "FINALIZED",
      updatedAt: att?.updatedAt,
    };
  });

  let present = 0;
  let absent = 0;
  let late = 0;
  let excused = 0;
  let halfDay = 0;
  let markedCount = 0;

  roster.forEach((r) => {
    if (r.status !== "NOT_MARKED") markedCount++;
    if (r.status === "PRESENT") present++;
    else if (r.status === "ABSENT") absent++;
    else if (r.status === "LATE") late++;
    else if (r.status === "EXCUSED") excused++;
    else if (r.status === "HALF_DAY") halfDay++;
  });

  const eligible = present + absent + late + halfDay;
  const earned = present + late + halfDay * 0.5;
  const rate = eligible > 0 ? Math.round((earned / eligible) * 100) : 0;

  const enrichedSession: EnrichedTrainingSession = {
    ...session,
    cohortName: cohort?.name || session.cohortName || "Cohort",
    courseTitle: course?.title || session.courseTitle || "Course",
    trainerName: session.trainerName || "Dr. Rajeshwar Rao",
    registeredCount: roster.length,
    presentCount: present,
    absentCount: absent,
    lateCount: late,
    excusedCount: excused,
    halfDayCount: halfDay,
    attendanceRate: rate,
    isOverdueForSubmission: false,
    markedRatio: `${markedCount}/${roster.length}`,
  };

  return {
    session: enrichedSession,
    roster,
    summary: {
      totalEnrolled: roster.length,
      markedCount,
      unmarkedCount: roster.length - markedCount,
      presentCount: present,
      absentCount: absent,
      lateCount: late,
      excusedCount: excused,
      halfDayCount: halfDay,
      rate,
    },
  };
}

/**
 * Save and optionally finalize the session attendance register
 */
export function saveSessionAttendanceRegister(input: {
  sessionId: string;
  records: Array<{
    employeeId: string;
    status: AttendanceStatus;
    checkInTime?: string;
    checkOutTime?: string;
    trainerRemarks?: string;
  }>;
  isFinalSubmission: boolean;
  actor: { id: string; name: string };
}): {
  success: boolean;
  updatedSession: TrainingSession;
  markedCount: number;
} {
  const session = db.getTrainingSession(input.sessionId);
  if (!session) throw new Error("Training session not found");

  const nowIso = new Date().toISOString();
  const existingRecords = db.listSessionAttendance(input.sessionId);

  const recordsToSave: SessionAttendanceRecord[] = input.records.map((r) => {
    const existing = existingRecords.find((e) => e.employeeId === r.employeeId);
    const id = existing?.id || `satt-${input.sessionId}-${r.employeeId}-${Date.now().toString(36)}`;

    // Audit status change if different
    if (existing && existing.status !== r.status) {
      db.addAttendanceHistory({
        id: `att-hist-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        attendanceId: id,
        sessionId: input.sessionId,
        employeeId: r.employeeId,
        previousStatus: existing.status,
        newStatus: r.status,
        changedBy: input.actor.id,
        actorName: input.actor.name,
        timestamp: nowIso,
        reason: input.isFinalSubmission
          ? "Register Final Submission by Trainer"
          : "Draft Register Update by Trainer",
      });
    }

    return {
      id,
      sessionId: input.sessionId,
      cohortId: session.cohortId,
      employeeId: r.employeeId,
      status: r.status,
      checkInTime: r.checkInTime || existing?.checkInTime,
      checkOutTime: r.checkOutTime || existing?.checkOutTime,
      trainerRemarks: r.trainerRemarks || existing?.trainerRemarks,
      markedBy: input.actor.id,
      markedByName: input.actor.name,
      isFinalized: input.isFinalSubmission,
      recordedAt: existing?.recordedAt || nowIso,
      updatedAt: nowIso,
    };
  });

  db.recordSessionAttendance(recordsToSave);

  // Compute metrics
  let present = 0;
  let absent = 0;
  let late = 0;
  let excused = 0;
  let halfDay = 0;

  recordsToSave.forEach((r) => {
    if (r.status === "PRESENT") present++;
    else if (r.status === "ABSENT") absent++;
    else if (r.status === "LATE") late++;
    else if (r.status === "EXCUSED") excused++;
    else if (r.status === "HALF_DAY") halfDay++;
  });

  const eligible = present + absent + late + halfDay;
  const rate = eligible > 0 ? Math.round(((present + late + halfDay * 0.5) / eligible) * 100) : 0;

  const newRegisterStatus: SessionRegisterStatus = input.isFinalSubmission ? "FINALIZED" : "DRAFT";

  const updatedSession = db.updateTrainingSession(input.sessionId, {
    presentCount: present,
    absentCount: absent,
    lateCount: late,
    excusedCount: excused,
    halfDayCount: halfDay,
    attendanceRate: rate,
    registerStatus: newRegisterStatus,
    submittedAt: input.isFinalSubmission ? nowIso : session.submittedAt,
    submittedBy: input.isFinalSubmission ? input.actor.id : session.submittedBy,
  })!;

  // Recalculate cohort member overall attendance percentages
  const allCohortSessions = db.listTrainingSessions(session.cohortId);
  const cohortSessionIds = new Set(allCohortSessions.map((s) => s.id));
  const allAttendance = db.listSessionAttendance().filter((a) => cohortSessionIds.has(a.sessionId));

  const memberIds = new Set(input.records.map((r) => r.employeeId));
  for (const empId of memberIds) {
    const officerAtts = allAttendance.filter((a) => a.employeeId === empId);
    let oEligible = 0;
    let oEarned = 0;
    officerAtts.forEach((a) => {
      if (a.status === "PRESENT") {
        oEarned += 1.0;
        oEligible++;
      } else if (a.status === "LATE") {
        oEarned += 1.0;
        oEligible++;
      } else if (a.status === "HALF_DAY") {
        oEarned += 0.5;
        oEligible++;
      } else if (a.status === "ABSENT") {
        oEligible++;
      }
    });

    const percent = oEligible > 0 ? Math.round((oEarned / oEligible) * 100) : 100;
    db.updateCohortMember(session.cohortId, empId, { attendancePercent: percent });
  }

  // Dispatch notifications if finalized
  if (input.isFinalSubmission) {
    for (const r of input.records) {
      db.addNotification({
        id: `notif-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        userId: r.employeeId,
        type: "ATTENDANCE_RECORDED",
        title: "Attendance Finalized",
        body: `Your attendance for "${session.title}" was recorded as ${r.status}.`,
        link: "/learner/attendance",
        read: false,
        createdAt: nowIso,
      });
    }
  }

  // MySQL persistence
  if (hasDb()) {
    try {
      const mysqlDb = getDb();
      mysqlDb
        .update(trainingSessions)
        .set({
          registerStatus: updatedSession.registerStatus,
          submittedAt: updatedSession.submittedAt ? new Date(updatedSession.submittedAt) : null,
          submittedBy: updatedSession.submittedBy ?? null,
          updatedAt: new Date(),
        })
        .where(eq(trainingSessions.id, input.sessionId))
        .catch((err) => console.warn("[AttendanceService] MySQL update error:", err));
    } catch (err) {
      console.warn("[AttendanceService] MySQL error:", err);
    }
  }

  return {
    success: true,
    updatedSession,
    markedCount: recordsToSave.filter((r) => r.status !== "NOT_MARKED").length,
  };
}

/**
 * Submit an attendance correction request (by Learner or Trainer)
 */
export function submitAttendanceCorrection(input: {
  sessionId: string;
  employeeId: string;
  requestedStatus: AttendanceStatus;
  reason: string;
  supportingRemarks?: string;
  actor: { id: string; name: string; role: Role };
}): AttendanceCorrectionRequest {
  const session = db.getTrainingSession(input.sessionId);
  if (!session) throw new Error("Training session not found");

  const emp = db.getEmployee(input.employeeId);
  const cohort = db.getCohort(session.cohortId);

  const existingAtt = db.getSessionAttendanceRecord(input.sessionId, input.employeeId);
  const existingStatus = existingAtt?.status || "NOT_MARKED";

  const correction: AttendanceCorrectionRequest = {
    id: `corr-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    sessionId: input.sessionId,
    sessionTitle: session.title,
    sessionDate: session.sessionDate,
    cohortId: session.cohortId,
    cohortName: cohort?.name || session.cohortName,
    employeeId: input.employeeId,
    learnerName: emp?.name || input.employeeId,
    learnerDesignation: emp?.designation || "Statistical Officer",
    existingStatus,
    requestedStatus: input.requestedStatus,
    reason: input.reason,
    supportingRemarks: input.supportingRemarks,
    requestedBy: input.actor.id,
    requestedByName: input.actor.name,
    requestedByRole: input.actor.role,
    requestDate: new Date().toISOString(),
    status: "PENDING_REVIEW",
  };

  db.addAttendanceCorrection(correction);

  // Notify trainer
  db.addNotification({
    id: `notif-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    userId: session.trainerId,
    type: "ATTENDANCE_CORRECTION_REQUEST",
    title: "Attendance Correction Requested",
    body: `${input.actor.name} requested correction from ${existingStatus} to ${input.requestedStatus} for "${session.title}".`,
    link: "/trainer/attendance?tab=corrections",
    read: false,
    createdAt: new Date().toISOString(),
  });

  return correction;
}

/**
 * Review (Approve / Reject) an attendance correction request
 */
export function reviewAttendanceCorrection(input: {
  correctionId: string;
  decision: "APPROVED" | "REJECTED";
  reviewerNotes?: string;
  actor: { id: string; name: string };
}): AttendanceCorrectionRequest {
  const corr = db.getAttendanceCorrection(input.correctionId);
  if (!corr) throw new Error("Correction request not found");
  if (corr.status !== "PENDING_REVIEW") throw new Error("Correction request has already been reviewed");

  const nowIso = new Date().toISOString();

  const updatedCorr = db.updateAttendanceCorrection(input.correctionId, {
    status: input.decision,
    reviewedBy: input.actor.id,
    reviewedByName: input.actor.name,
    reviewedAt: nowIso,
    reviewerNotes: input.reviewerNotes,
  })!;

  // If approved, update official attendance record and audit trail
  if (input.decision === "APPROVED") {
    const existing = db.getSessionAttendanceRecord(corr.sessionId, corr.employeeId);
    const attId = existing?.id || `satt-${corr.sessionId}-${corr.employeeId}-${Date.now().toString(36)}`;

    db.recordSessionAttendance([
      {
        id: attId,
        sessionId: corr.sessionId,
        cohortId: corr.cohortId || "cohort-1",
        employeeId: corr.employeeId,
        status: corr.requestedStatus,
        checkInTime: existing?.checkInTime,
        checkOutTime: existing?.checkOutTime,
        trainerRemarks: `Corrected to ${corr.requestedStatus}. Reviewer note: ${input.reviewerNotes || "Approved"}`,
        markedBy: input.actor.id,
        markedByName: input.actor.name,
        isFinalized: true,
        recordedAt: existing?.recordedAt || nowIso,
        updatedAt: nowIso,
      },
    ]);

    db.addAttendanceHistory({
      id: `att-hist-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      attendanceId: attId,
      sessionId: corr.sessionId,
      employeeId: corr.employeeId,
      previousStatus: corr.existingStatus,
      newStatus: corr.requestedStatus,
      changedBy: input.actor.id,
      actorName: input.actor.name,
      timestamp: nowIso,
      reason: `Approved correction request ${corr.id}: ${corr.reason}`,
    });

    // Notify learner of approval
    db.addNotification({
      id: `notif-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      userId: corr.employeeId,
      type: "ATTENDANCE_CORRECTION_APPROVED",
      title: "Attendance Correction Approved",
      body: `Your attendance for "${corr.sessionTitle}" was updated to ${corr.requestedStatus}.`,
      link: "/learner/attendance",
      read: false,
      createdAt: nowIso,
    });
  } else {
    // Notify learner of rejection
    db.addNotification({
      id: `notif-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      userId: corr.employeeId,
      type: "ATTENDANCE_CORRECTION_REJECTED",
      title: "Attendance Correction Rejected",
      body: `Your attendance correction request for "${corr.sessionTitle}" was reviewed and not approved.`,
      link: "/learner/attendance",
      read: false,
      createdAt: nowIso,
    });
  }

  return updatedCorr;
}

/**
 * Learner Workspace Attendance Analytics & History
 */
export function getLearnerAttendanceSummary(employeeId: string) {
  const allSessions = db.listTrainingSessions();
  const allAttendance = db.listSessionAttendance(undefined, employeeId);
  const cohorts = db.listCohorts();
  const policy = db.getAttendancePolicy() || DEFAULT_ATTENDANCE_POLICY;

  // Find cohorts learner belongs to
  const learnerCohorts = cohorts.filter((c) => {
    const members = db.listCohortMembers(c.id);
    return members.some((m) => m.employeeId === employeeId);
  });

  const cohortIds = new Set(learnerCohorts.map((c) => c.id));
  const relevantSessions = allSessions.filter((s) => cohortIds.has(s.cohortId));

  const now = new Date();
  const todayStr = now.toISOString().split("T")[0];

  let attended = 0;
  let absent = 0;
  let late = 0;
  let excused = 0;
  let halfDay = 0;
  let totalEligible = 0;
  let earnedCredits = 0;

  const sessionHistory: Array<{
    sessionId: string;
    sessionTitle: string;
    sessionDate: string;
    cohortName: string;
    courseTitle: string;
    trainingMode: TrainingMode;
    status: AttendanceStatus;
    checkInTime?: string;
    checkOutTime?: string;
    trainerRemarks?: string;
    isFinalized: boolean;
  }> = [];

  relevantSessions.forEach((s) => {
    const att = allAttendance.find((a) => a.sessionId === s.id);
    const status: AttendanceStatus = att?.status || (s.sessionDate <= todayStr && s.registerStatus === "FINALIZED" ? "ABSENT" : "NOT_MARKED");
    const cohort = db.getCohort(s.cohortId);
    const course = s.courseId ? db.getCourse(s.courseId) : undefined;

    if (status === "PRESENT") {
      attended++;
      earnedCredits += policy.presentCredit;
      totalEligible++;
    } else if (status === "LATE") {
      late++;
      earnedCredits += policy.lateCredit;
      totalEligible++;
    } else if (status === "HALF_DAY") {
      halfDay++;
      earnedCredits += policy.halfDayCredit;
      totalEligible++;
    } else if (status === "ABSENT") {
      absent++;
      earnedCredits += policy.absentCredit;
      totalEligible++;
    } else if (status === "EXCUSED") {
      excused++;
      if (policy.excusedCountsInDenominator) totalEligible++;
    }

    sessionHistory.push({
      sessionId: s.id,
      sessionTitle: s.title,
      sessionDate: s.sessionDate,
      cohortName: cohort?.name || s.cohortName || "Cohort",
      courseTitle: course?.title || s.courseTitle || "Methodology Course",
      trainingMode: s.trainingMode,
      status,
      checkInTime: att?.checkInTime,
      checkOutTime: att?.checkOutTime,
      trainerRemarks: att?.trainerRemarks,
      isFinalized: att?.isFinalized || s.registerStatus === "FINALIZED",
    });
  });

  sessionHistory.sort((a, b) => new Date(b.sessionDate).getTime() - new Date(a.sessionDate).getTime());

  const upcoming = sessionHistory.filter((s) => s.sessionDate > todayStr);
  const past = sessionHistory.filter((s) => s.sessionDate <= todayStr);

  const overallRate = totalEligible > 0 ? Math.round((earnedCredits / totalEligible) * 100) : 100;

  // Breakdown by course
  const coursesMap: Record<string, { title: string; total: number; attended: number }> = {};
  relevantSessions.forEach((s) => {
    const cId = s.courseId || "other";
    const course = s.courseId ? db.getCourse(s.courseId) : undefined;
    const title = course?.title || s.courseTitle || "Methodology Workshop";
    if (!coursesMap[cId]) {
      coursesMap[cId] = { title, total: 0, attended: 0 };
    }
    coursesMap[cId].total++;
    const att = allAttendance.find((a) => a.sessionId === s.id);
    if (att?.status === "PRESENT" || att?.status === "LATE") {
      coursesMap[cId].attended++;
    }
  });

  const courseBreakdown = Object.entries(coursesMap).map(([id, info]) => ({
    courseId: id,
    courseTitle: info.title,
    totalSessions: info.total,
    attendedSessions: info.attended,
    rate: info.total > 0 ? Math.round((info.attended / info.total) * 100) : 0,
  }));

  const corrections = db.listAttendanceCorrections({ employeeId });

  return {
    overallRate,
    totalScheduledSessions: relevantSessions.length,
    sessionsAttended: attended + late + halfDay,
    absentCount: absent,
    lateArrivals: late,
    excusedAbsences: excused,
    halfDayCount: halfDay,
    upcomingSessions: upcoming,
    history: past,
    courseBreakdown,
    corrections,
  };
}

/**
 * Compliance & Risk Monitoring (Section 13)
 * Identifies officers with low attendance (<60% Critical, 60-74% Needs Attention)
 */
export function getAttendanceRiskAlerts(): AttendanceRiskAlert[] {
  const cohorts = db.listCohorts();
  const allSessions = db.listTrainingSessions();
  const allAttendance = db.listSessionAttendance();
  const interventions = db.listInterventions();
  const policy = db.getAttendancePolicy() || DEFAULT_ATTENDANCE_POLICY;

  const alerts: AttendanceRiskAlert[] = [];

  for (const cohort of cohorts) {
    const members = db.listCohortMembers(cohort.id);
    const cSessions = allSessions.filter((s) => s.cohortId === cohort.id && s.registerStatus === "FINALIZED");
    const cSessionIds = new Set(cSessions.map((s) => s.id));

    cSessions.sort((a, b) => new Date(a.sessionDate).getTime() - new Date(b.sessionDate).getTime());

    for (const member of members) {
      const emp = db.getEmployee(member.employeeId);
      if (!emp) continue;

      const dept = db.getDepartment(emp.departmentId);
      const officerAtts = allAttendance.filter((a) => cSessionIds.has(a.sessionId) && a.employeeId === member.employeeId);

      let eligible = 0;
      let earned = 0;
      let absentCount = 0;
      let lateCount = 0;
      let excusedCount = 0;

      let consecutiveAbsences = 0;
      let currentStreak = 0;
      let lastAttendedDate: string | undefined;

      cSessions.forEach((s) => {
        const att = officerAtts.find((a) => a.sessionId === s.id);
        const status = att?.status || "ABSENT";

        if (status === "PRESENT") {
          earned += policy.presentCredit;
          eligible++;
          currentStreak = 0;
          lastAttendedDate = s.sessionDate;
        } else if (status === "LATE") {
          earned += policy.lateCredit;
          eligible++;
          currentStreak = 0;
          lastAttendedDate = s.sessionDate;
        } else if (status === "HALF_DAY") {
          earned += policy.halfDayCredit;
          eligible++;
          currentStreak = 0;
          lastAttendedDate = s.sessionDate;
        } else if (status === "ABSENT") {
          absentCount++;
          eligible++;
          currentStreak++;
          if (currentStreak > consecutiveAbsences) consecutiveAbsences = currentStreak;
        } else if (status === "EXCUSED") {
          excusedCount++;
          if (policy.excusedCountsInDenominator) eligible++;
        }
      });

      const rate = eligible > 0 ? Math.round((earned / eligible) * 100) : 100;

      let riskCategory: AttendanceRiskCategory = "EXCELLENT";
      if (rate < policy.criticalThreshold) {
        riskCategory = "CRITICAL";
      } else if (rate < policy.goodThreshold) {
        riskCategory = "NEEDS_ATTENTION";
      } else if (rate < policy.excellentThreshold) {
        riskCategory = "GOOD";
      }

      if (riskCategory === "CRITICAL" || riskCategory === "NEEDS_ATTENTION" || consecutiveAbsences >= 2) {
        const hasIntervention = interventions.some(
          (i) => i.employeeId === member.employeeId && i.status !== "CLOSED" && i.status !== "COMPLETED"
        );

        alerts.push({
          employeeId: member.employeeId,
          learnerName: emp.name,
          learnerDesignation: emp.designation,
          departmentName: dept?.name || "Statistical Cadre",
          cohortId: cohort.id,
          cohortName: cohort.name,
          totalEligibleSessions: eligible,
          attendedSessions: eligible - absentCount,
          absentCount,
          lateCount,
          excusedCount,
          attendanceRate: rate,
          riskCategory,
          consecutiveAbsences,
          lastAttendedSessionDate: lastAttendedDate,
          hasActiveIntervention: hasIntervention,
          suggestedAction:
            riskCategory === "CRITICAL"
              ? "Create Targeted Training Intervention (Remediation Plan)"
              : "Dispatch Attendance Warning Notification",
        });
      }
    }
  }

  return alerts.sort((a, b) => a.attendanceRate - b.attendanceRate);
}

/**
 * Create a new training session with calendar integration
 */
export function createTrainingSession(input: {
  title: string;
  description?: string;
  cohortId: string;
  courseId?: string;
  trainerId: string;
  trainerName?: string;
  sessionDate: string;
  startTime: string;
  endTime: string;
  venue: string;
  trainingMode: TrainingMode;
  maxParticipants?: number;
  actor: { id: string; name: string };
}): TrainingSession {
  const cohort = db.getCohort(input.cohortId);
  if (!cohort) throw new Error("Cohort not found");

  const course = input.courseId ? db.getCourse(input.courseId) : undefined;
  const sessionId = `sess-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const scheduleId = `sch-${sessionId}`;

  const members = db.listCohortMembers(input.cohortId);
  const nowIso = new Date().toISOString();

  // 1. Create calendar schedule event without duplication
  const startDateTime = new Date(`${input.sessionDate}T${input.startTime}:00`).toISOString();
  const endDateTime = new Date(`${input.sessionDate}T${input.endTime}:00`).toISOString();

  db.addSchedule({
    id: scheduleId,
    title: input.title,
    description: input.description,
    eventType: (input.trainingMode === "WORKSHOP" ? "WORKSHOP" : "COURSE_MODULE") as any,
    startDate: startDateTime,
    endDate: endDateTime,
    courseId: input.courseId,
    targetDepartment: cohort.departmentId || "Statistical Cadre",
    trainerId: input.trainerId,
    venue: input.venue,
    status: "SCHEDULED",
    maxParticipants: input.maxParticipants || members.length || 30,
    cohortId: input.cohortId,
  });

  // 2. Create Training Session
  const session: TrainingSession = {
    id: sessionId,
    title: input.title,
    description: input.description,
    cohortId: input.cohortId,
    cohortName: cohort.name,
    courseId: input.courseId,
    courseTitle: course?.title,
    trainerId: input.trainerId,
    trainerName: input.trainerName || input.actor.name,
    sessionDate: input.sessionDate,
    startTime: input.startTime,
    endTime: input.endTime,
    venue: input.venue,
    trainingMode: input.trainingMode,
    maxParticipants: input.maxParticipants || 40,
    registeredCount: members.length,
    presentCount: 0,
    absentCount: 0,
    lateCount: 0,
    excusedCount: 0,
    halfDayCount: 0,
    attendanceRate: 0,
    registerStatus: "DRAFT",
    scheduleId,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  db.addTrainingSession(session);

  // 3. Pre-populate initial NOT_MARKED attendance for cohort members
  const initialRecords: SessionAttendanceRecord[] = members.map((m) => ({
    id: `satt-${sessionId}-${m.employeeId}`,
    sessionId,
    cohortId: input.cohortId,
    employeeId: m.employeeId,
    status: "NOT_MARKED",
    markedBy: input.actor.id,
    markedByName: input.actor.name,
    isFinalized: false,
    recordedAt: nowIso,
    updatedAt: nowIso,
  }));

  db.recordSessionAttendance(initialRecords);

  // 4. Notify enrolled cohort members
  for (const m of members) {
    db.addNotification({
      id: `notif-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      userId: m.employeeId,
      type: "TRAINING_SESSION_SCHEDULED",
      title: "New Training Session Scheduled",
      body: `"${input.title}" scheduled for ${input.sessionDate} at ${input.startTime} (${input.trainingMode}).`,
      link: "/learner/attendance",
      read: false,
      createdAt: nowIso,
    });
  }

  // 5. MySQL Sync
  if (hasDb()) {
    try {
      const mysqlDb = getDb();
      mysqlDb
        .insert(trainingSessions)
        .values({
          id: session.id,
          title: session.title,
          description: session.description ?? null,
          cohortId: session.cohortId,
          courseId: session.courseId ?? null,
          trainerId: session.trainerId,
          sessionDate: new Date(session.sessionDate),
          startTime: session.startTime,
          endTime: session.endTime,
          venue: session.venue,
          trainingMode: session.trainingMode,
          maxParticipants: session.maxParticipants ?? null,
          registerStatus: session.registerStatus,
          scheduleId: session.scheduleId ?? null,
        })
        .catch((err) => console.warn("[AttendanceService] MySQL insert error:", err));
    } catch (err) {
      console.warn("[AttendanceService] MySQL error:", err);
    }
  }

  return session;
}

/**
 * Generate CSV export of session attendance
 */
export function exportAttendanceCsv(sessionId?: string, cohortId?: string): string {
  let records = db.listSessionAttendance(sessionId);
  if (cohortId) {
    records = records.filter((r) => r.cohortId === cohortId);
  }

  const header = [
    "Session Title",
    "Session Date",
    "Cohort",
    "Course",
    "Learner Name",
    "Designation",
    "Department",
    "Attendance Status",
    "Check-In Time",
    "Check-Out Time",
    "Trainer Remarks",
    "Marked By",
    "Finalized",
  ];

  const rows = records.map((r) => {
    const sess = db.getTrainingSession(r.sessionId);
    const emp = db.getEmployee(r.employeeId);
    const dept = emp ? db.getDepartment(emp.departmentId) : undefined;
    const cohort = sess ? db.getCohort(sess.cohortId) : undefined;

    return [
      `"${sess?.title || "Session"}"`,
      `"${sess?.sessionDate || ""}"`,
      `"${cohort?.name || "Cohort"}"`,
      `"${sess?.courseTitle || ""}"`,
      `"${emp?.name || r.employeeId}"`,
      `"${emp?.designation || ""}"`,
      `"${dept?.name || ""}"`,
      `"${r.status}"`,
      `"${r.checkInTime || ""}"`,
      `"${r.checkOutTime || ""}"`,
      `"${(r.trainerRemarks || "").replace(/"/g, '""')}"`,
      `"${r.markedByName || r.markedBy}"`,
      `"${r.isFinalized ? "YES" : "NO"}"`,
    ].join(",");
  });

  return [header.join(","), ...rows].join("\n");
}
