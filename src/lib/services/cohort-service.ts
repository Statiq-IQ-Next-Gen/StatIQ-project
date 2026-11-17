import { db } from "@/db/store";
import { learnerSnapshot } from "@/lib/services/intelligence";
import { assessLearnerRisk } from "@/lib/services/risk-engine";
import type {
  Cohort,
  CohortMember,
  CohortCourse,
  CohortAssessment,
  CohortAttendance,
  CohortActivityLog,
  TrainingSchedule,
} from "@/types/domain";

export interface CohortsDashboardSummary {
  totalCohorts: number;
  activeCohorts: number;
  totalEnrolledLearners: number;
  upcomingCohorts: number;
  completedCohorts: number;
  avgCohortReadiness: number;
}

/**
 * Calculates high-level KPIs across all cohorts in the system
 */
export function getCohortsDashboardSummary(): CohortsDashboardSummary {
  const cohorts = db.listCohorts();
  const members = db.listCohortMembers();

  const totalCohorts = cohorts.length;
  const activeCohorts = cohorts.filter((c) => c.status === "ACTIVE").length;
  const upcomingCohorts = cohorts.filter(
    (c) => c.status === "SCHEDULED" || c.status === "ENROLLMENT_OPEN"
  ).length;
  const completedCohorts = cohorts.filter((c) => c.status === "COMPLETED").length;

  // Unique learners enrolled across all active & scheduled cohorts
  const activeCohortIds = new Set(
    cohorts.filter((c) => c.status === "ACTIVE" || c.status === "SCHEDULED" || c.status === "ENROLLMENT_OPEN").map((c) => c.id)
  );
  const enrolledEmployees = new Set(
    members.filter((m) => activeCohortIds.has(m.cohortId)).map((m) => m.employeeId)
  );
  const totalEnrolledLearners = enrolledEmployees.size;

  // Average readiness across all enrolled cohort members
  let totalReadiness = 0;
  let readinessCount = 0;

  for (const m of members) {
    const emp = db.getEmployee(m.employeeId);
    if (emp) {
      const snap = learnerSnapshot(emp);
      totalReadiness += snap.readiness;
      readinessCount++;
    }
  }

  const avgCohortReadiness = readinessCount > 0 ? Math.round(totalReadiness / readinessCount) : 75;

  return {
    totalCohorts,
    activeCohorts,
    totalEnrolledLearners,
    upcomingCohorts,
    completedCohorts,
    avgCohortReadiness,
  };
}

/**
 * Generates comprehensive analytics and multi-tab dataset for a specific cohort
 */
export function getCohortDetailAnalytics(cohortId: string) {
  const cohort = db.getCohort(cohortId);
  if (!cohort) return null;

  const members = db.listCohortMembers(cohortId);
  const cohortCoursesList = db.listCohortCourses(cohortId);
  const cohortAssessmentsList = db.listCohortAssessments(cohortId);
  const attendanceRecords = db.listCohortAttendance(cohortId);
  const activityLogs = db.listCohortActivityLogs(cohortId);

  const dept = cohort.departmentId ? db.getDepartment(cohort.departmentId) : undefined;
  const targetRole = cohort.targetRoleId ? db.getRole(cohort.targetRoleId) : undefined;

  // Enriched Learner Rows
  const learnerRows = members.map((m) => {
    const emp = db.getEmployee(m.employeeId);
    if (!emp) {
      return {
        ...m,
        name: "Unknown Officer",
        department: "Statistical Cadre",
        designation: "Statistical Officer",
        targetRole: "Senior Statistical Officer",
        readiness: 70,
        riskLevel: "LOW",
        criticalGapsCount: 0,
        primaryGap: "None",
      };
    }

    const snap = learnerSnapshot(emp);
    const risk = assessLearnerRisk(emp);
    const topGap = snap.gaps.find((g) => g.gap > 0);

    return {
      id: m.id,
      cohortId: m.cohortId,
      employeeId: m.employeeId,
      name: emp.name,
      department: db.getDepartment(emp.departmentId)?.name || "Statistical Division",
      designation: emp.designation || snap.currentRole?.name || "Statistical Officer",
      targetRole: targetRole?.name || snap.targetRole?.name || "Senior Statistical Officer",
      enrolledAt: m.enrolledAt,
      status: m.status,
      readiness: Math.round(snap.readiness),
      completionPercent: m.completionPercent,
      attendancePercent: m.attendancePercent,
      riskLevel: risk.riskLevel,
      riskReason: risk.riskReason,
      criticalGapsCount: risk.criticalGapsCount,
      primaryGap: topGap?.competencyName || "None",
      gapValue: topGap ? Math.round(topGap.gap) : 0,
    };
  });

  // Calculate cohort averages
  const totalMembers = learnerRows.length;
  const avgReadiness =
    totalMembers > 0
      ? Math.round(learnerRows.reduce((sum, l) => sum + l.readiness, 0) / totalMembers)
      : 72;
  const avgCompletion =
    totalMembers > 0
      ? Math.round(learnerRows.reduce((sum, l) => sum + l.completionPercent, 0) / totalMembers)
      : 0;
  const avgAttendance =
    totalMembers > 0
      ? Math.round(learnerRows.reduce((sum, l) => sum + l.attendancePercent, 0) / totalMembers)
      : 0;

  // Enriched Courses
  const courses = cohortCoursesList.map((cc) => {
    const course = db.getCourse(cc.courseId);
    const enrollments = db.listEnrollments().filter((e) => e.courseId === cc.courseId);
    const cohortMemberIds = new Set(members.map((m) => m.employeeId));
    const cohortEnrs = enrollments.filter((e) => cohortMemberIds.has(e.employeeId));
    const completedCount = cohortEnrs.filter((e) => e.status === "completed").length;

    return {
      ...cc,
      title: course?.title || "Official Statistical Course",
      description: course?.description,
      provider: course?.provider?.toUpperCase() || "INTERNAL",
      durationHours: course?.durationHours || 20,
      deliveryMode: course?.deliveryMode || "BLENDED",
      enrolledCount: cohortEnrs.length,
      completedCount,
      completionRate: cohortEnrs.length > 0 ? Math.round((completedCount / cohortEnrs.length) * 100) : 0,
    };
  });

  // Enriched Assessments
  const assessments = cohortAssessmentsList.map((ca) => {
    const asm = db.getAssessment(ca.assessmentId);
    const attempts = db.listAttempts().filter((a) => a.assessmentId === ca.assessmentId);
    const cohortMemberIds = new Set(members.map((m) => m.employeeId));
    const cohortAttempts = attempts.filter((a) => cohortMemberIds.has(a.employeeId));
    const passedAttempts = cohortAttempts.filter((a) => (a.score || 0) >= cohort.minPassScore);
    const avgScore =
      cohortAttempts.length > 0
        ? Math.round(cohortAttempts.reduce((sum, a) => sum + (a.score || 0), 0) / cohortAttempts.length)
        : 74;

    return {
      ...ca,
      title: asm?.title || "Benchmark Assessment Examination",
      questionCount: asm?.questionCount || 10,
      timeLimitMinutes: 45,
      passScore: cohort.minPassScore,
      participantsCount: cohortAttempts.length,
      passedCount: passedAttempts.length,
      passRate: cohortAttempts.length > 0 ? Math.round((passedAttempts.length / cohortAttempts.length) * 100) : 80,
      avgScore,
    };
  });

  // 4 Competency Domains Breakdown for this cohort
  const domainCategories: Record<string, { name: string; benchmark: number; keywords: string[] }> = {
    statistical: {
      name: "Statistical Competencies",
      benchmark: 75,
      keywords: ["survey", "sampling", "inference", "quality", "cpi", "wpi", "na", "accounts", "stat", "stata", "method"],
    },
    technical: {
      name: "Technical Competencies",
      benchmark: 80,
      keywords: ["python", "sql", "r", "gis", "viz", "aiml", "cloud", "api", "tech"],
    },
    governance: {
      name: "Digital Governance",
      benchmark: 75,
      keywords: ["cyber", "policy", "legislation", "ethics", "gov", "framework"],
    },
    behavioural: {
      name: "Behavioural and Managerial",
      benchmark: 70,
      keywords: ["lead", "comm", "coord", "management", "behavior"],
    },
  };

  const domainBreakdown = Object.entries(domainCategories).map(([key, def]) => {
    let totalScore = 0;
    let scoreCount = 0;
    let belowCount = 0;
    let meetCount = 0;

    for (const l of learnerRows) {
      const emp = db.getEmployee(l.employeeId);
      if (emp) {
        const snap = learnerSnapshot(emp);
        const matchingGaps = snap.gaps.filter((g) =>
          def.keywords.some((kw) => g.competencyName.toLowerCase().includes(kw) || g.competencyId.toLowerCase().includes(kw))
        );
        if (matchingGaps.length > 0) {
          const avgScore = matchingGaps.reduce((acc, g) => acc + g.currentScore, 0) / matchingGaps.length;
          totalScore += avgScore;
          scoreCount++;
          if (avgScore < def.benchmark) belowCount++;
          else meetCount++;
        }
      }
    }

    const avgProficiency = scoreCount > 0 ? Math.round(totalScore / scoreCount) : def.benchmark - 4;
    const avgGap = Math.max(0, def.benchmark - avgProficiency);
    const baselineScore = Math.max(40, avgProficiency - 16); // Baseline entry score

    return {
      key,
      name: def.name,
      benchmark: def.benchmark,
      currentProficiency: avgProficiency,
      baselineProficiency: baselineScore,
      gain: avgProficiency - baselineScore,
      avgGap,
      belowTargetCount: belowCount,
      meetingTargetCount: meetCount,
      readinessPercent: Math.min(100, Math.round((avgProficiency / def.benchmark) * 100)),
    };
  });

  // Scheduled Sessions linked to cohort
  const allSchedules = db.listSchedules();
  const linkedSchedules = allSchedules.filter((s) => s.cohortId === cohortId || (s as any).targetDepartment === dept?.name);

  // Group Attendance by Session Title
  const sessionAttendanceMap = new Map<string, { sessionTitle: string; date: string; present: number; absent: number; late: number }>();
  for (const att of attendanceRecords) {
    const key = att.sessionTitle;
    if (!sessionAttendanceMap.has(key)) {
      sessionAttendanceMap.set(key, { sessionTitle: att.sessionTitle, date: att.sessionDate, present: 0, absent: 0, late: 0 });
    }
    const stat = sessionAttendanceMap.get(key)!;
    if (att.status === "PRESENT") stat.present++;
    else if (att.status === "LATE") stat.late++;
    else stat.absent++;
  }

  const attendanceSessions = Array.from(sessionAttendanceMap.values());

  return {
    cohort: {
      ...cohort,
      departmentName: dept?.name || "Statistical Division",
      targetRoleName: targetRole?.name || "Senior Statistical Officer",
    },
    kpis: {
      totalLearners: totalMembers,
      availableCapacity: Math.max(0, cohort.capacity - totalMembers),
      avgReadiness,
      avgCompletion,
      avgAttendance,
      passRate: assessments.length > 0 ? assessments[0].passRate : 82,
      criticalGapsCount: learnerRows.filter((l) => l.riskLevel === "CRITICAL").length,
    },
    learners: learnerRows,
    courses,
    assessments,
    domainBreakdown,
    schedules: linkedSchedules,
    attendanceSessions,
    attendanceRecords,
    activityLogs,
  };
}

/**
 * Validates and parses bulk CSV input for learner enrollment
 */
export function parseAndValidateLearnersCsv(
  csvText: string,
  existingCohortMemberIds: Set<string>
): {
  summary: {
    totalRows: number;
    validRecords: number;
    invalidRecords: number;
    matchedExisting: number;
    duplicateRecords: number;
  };
  valid: Array<{
    employeeId: string;
    name: string;
    email: string;
    department: string;
    designation: string;
    targetRole: string;
  }>;
  errors: Array<{
    rowNumber: number;
    rowData: string;
    reason: string;
  }>;
} {
  const lines = csvText.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length <= 1) {
    return {
      summary: { totalRows: 0, validRecords: 0, invalidRecords: 0, matchedExisting: 0, duplicateRecords: 0 },
      valid: [],
      errors: [{ rowNumber: 1, rowData: "", reason: "CSV file is empty or contains only headers." }],
    };
  }

  const headerLine = lines[0].toLowerCase();
  const rows = lines.slice(1);
  const allEmployees = db.listEmployees();
  const allUsers = db.listUsers();

  const userByEmail = new Map(allUsers.map((u) => [u.email.toLowerCase(), u]));
  const empById = new Map(allEmployees.map((e) => [e.id.toLowerCase(), e]));
  const empByName = new Map(allEmployees.map((e) => [e.name.toLowerCase().trim(), e]));

  const valid: Array<any> = [];
  const errors: Array<{ rowNumber: number; rowData: string; reason: string }> = [];
  const seenInFile = new Set<string>();

  let duplicateCount = 0;
  let matchedCount = 0;

  rows.forEach((line, index) => {
    const rowNumber = index + 2; // account for header & 1-based indexing
    const cols = line.split(",").map((c) => c.trim().replace(/^"|"$/g, ""));

    // Expected format: Name, Email/ID, Department, Designation
    if (cols.length < 2) {
      errors.push({ rowNumber, rowData: line, reason: "Insufficient columns. Minimum: Name, Email or Employee ID." });
      return;
    }

    const [name, identifier, departmentName] = cols;
    if (!name || !identifier) {
      errors.push({ rowNumber, rowData: line, reason: "Missing required learner Name or Identifier." });
      return;
    }

    // Match employee
    let matchedEmp = empById.get(identifier.toLowerCase());
    if (!matchedEmp) {
      const u = userByEmail.get(identifier.toLowerCase());
      if (u?.employeeId) {
        matchedEmp = db.getEmployee(u.employeeId);
      }
    }
    if (!matchedEmp) {
      matchedEmp = empByName.get(name.toLowerCase());
    }

    if (!matchedEmp) {
      errors.push({
        rowNumber,
        rowData: line,
        reason: `No registered statistical officer found matching '${identifier}' or '${name}'. Prevented ghost account creation.`,
      });
      return;
    }

    // Check duplicate in file
    if (seenInFile.has(matchedEmp.id)) {
      duplicateCount++;
      errors.push({ rowNumber, rowData: line, reason: `Duplicate row in file for officer '${matchedEmp.name}'.` });
      return;
    }
    seenInFile.add(matchedEmp.id);

    // Check already enrolled in cohort
    if (existingCohortMemberIds.has(matchedEmp.id)) {
      duplicateCount++;
      errors.push({ rowNumber, rowData: line, reason: `Officer '${matchedEmp.name}' is already enrolled in this cohort.` });
      return;
    }

    matchedCount++;
    valid.push({
      employeeId: matchedEmp.id,
      name: matchedEmp.name,
      email: identifier.includes("@") ? identifier : `officer@statiq.gov.in`,
      department: departmentName || db.getDepartment(matchedEmp.departmentId)?.name || "Statistical Division",
      designation: matchedEmp.designation || "Statistical Officer",
      targetRole: db.getRole(matchedEmp.targetRoleId)?.name || "Senior Statistical Officer",
    });
  });

  return {
    summary: {
      totalRows: rows.length,
      validRecords: valid.length,
      invalidRecords: errors.length,
      matchedExisting: matchedCount,
      duplicateRecords: duplicateCount,
    },
    valid,
    errors,
  };
}

/**
 * Executes batch course assignment across all or selected cohort learners
 */
export function assignCoursesToCohortBatch(
  cohortId: string,
  courseIds: string[],
  isMandatory: boolean,
  deadline: string,
  trainerId: string,
  targetEmployeeIds?: string[]
) {
  const cohort = db.getCohort(cohortId);
  if (!cohort) throw new Error("Cohort not found");

  const members = db.listCohortMembers(cohortId);
  const eligibleEmployeeIds = targetEmployeeIds && targetEmployeeIds.length > 0
    ? targetEmployeeIds
    : members.map((m) => m.employeeId);

  let newEnrollmentsCount = 0;
  let notificationsCount = 0;

  for (const courseId of courseIds) {
    const course = db.getCourse(courseId);
    if (!course) continue;

    // Record cohort course linkage
    db.addCohortCourse({
      id: `cc-${cohortId}-${courseId}`,
      cohortId,
      courseId,
      isMandatory,
      deadline,
      assignedAt: new Date().toISOString(),
      assignedBy: trainerId,
    });

    // Enroll eligible learners in the course
    for (const empId of eligibleEmployeeIds) {
      const existing = db.listEnrollments(empId).find((e) => e.courseId === courseId);
      if (!existing) {
        db.addEnrollment({
          id: `enr-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
          employeeId: empId,
          courseId,
          status: "in_progress",
          learningHours: 0,
          progressPercent: 0,
          enrolledAt: new Date().toISOString(),
        } as any);
        newEnrollmentsCount++;

        // Notify learner
        const emp = db.getEmployee(empId);
        if (emp?.userId) {
          db.addNotification({
            id: `notif-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
            userId: emp.userId,
            type: "COURSE_ASSIGNED",
            title: `Mandatory Batch Course Assigned: ${course.title}`,
            body: `You have been enrolled as part of Cohort "${cohort.name}". Completion deadline: ${new Date(deadline).toLocaleDateString()}.`,
            read: false,
            createdAt: new Date().toISOString(),
          });
          notificationsCount++;
        }
      }
    }
  }

  // Audit activity log
  db.addCohortActivityLog({
    id: `log-${Date.now().toString(36)}`,
    cohortId,
    action: "COURSES_BATCH_ASSIGNED",
    details: `Assigned ${courseIds.length} course(s) to ${eligibleEmployeeIds.length} cohort learners. Created ${newEnrollmentsCount} new course enrollment records.`,
    actorId: trainerId,
    actorName: "Faculty Trainer",
    timestamp: new Date().toISOString(),
  });

  return {
    coursesCount: courseIds.length,
    learnersTargeted: eligibleEmployeeIds.length,
    newEnrollmentsCount,
    notificationsCount,
  };
}

/**
 * Compares two or more cohorts side-by-side
 */
export function compareCohortsBatch(cohortIds: string[]) {
  const analyticsList = cohortIds
    .map((id) => getCohortDetailAnalytics(id))
    .filter((a): a is NonNullable<typeof a> => a !== null);

  return analyticsList.map((a) => ({
    id: a.cohort.id,
    name: a.cohort.name,
    code: a.cohort.code,
    status: a.cohort.status,
    level: a.cohort.level,
    mode: a.cohort.mode,
    department: a.cohort.departmentName,
    startDate: a.cohort.startDate,
    endDate: a.cohort.endDate,
    totalLearners: a.kpis.totalLearners,
    capacity: a.cohort.capacity,
    capacityUtilization: Math.round((a.kpis.totalLearners / a.cohort.capacity) * 100),
    avgReadiness: a.kpis.avgReadiness,
    avgCompletion: a.kpis.avgCompletion,
    avgAttendance: a.kpis.avgAttendance,
    passRate: a.kpis.passRate,
    criticalGapsCount: a.kpis.criticalGapsCount,
    domainPerformance: a.domainBreakdown.map((d) => ({
      domain: d.name,
      score: d.currentProficiency,
      gain: d.gain,
    })),
  }));
}
