import { generateWorld, type World } from "@/db/world";
import type {
  AssessmentAttempt,
  DocumentChunk,
  DocumentRecord,
  EmployeeCompetency,
  Enrollment,
  Question,
  Recommendation,
  User,
  TrainingIntervention,
  TrainingSchedule,
  TrainerAnnouncement,
  Cohort,
  CohortMember,
  CohortCourse,
  CohortAssessment,
  CohortAttendance,
  CohortActivityLog,
  Assignment,
  AssignmentAllocation,
  AssignmentSubmission,
  AssignmentActivityLog,
  InterventionActivity,
  InterventionActivityProgress,
  InterventionStatusHistory,
  InterventionVerification,
  TrainingSession,
  SessionAttendanceRecord,
  AttendanceCorrectionRequest,
  AttendanceStatusHistory,
  AttendancePolicy,
  AttendanceStatus,
  CorrectionStatus,
  Certificate,
  CertificateTemplate,
  CertificateEligibilityRule,
  CertificateApprovalLog,
  CertificateVerificationLog,
  CertificateStatus,
  CertificateType,
  EligibilityStatus,
  ComplianceCategory,
} from "@/types/domain";
import { verifyPassword } from "@/lib/auth/password";

const scale = process.env.SEED_SCALE === "full" ? "full" : "demo";
const world: World = generateWorld(scale);

if (!world.enrollments.some((e) => e.employeeId === "emp-ananya" && (e.courseId === "course-sample-design" || e.courseId === "crs-sampling"))) {
  world.enrollments.push({
    id: "enr-ananya-sample",
    employeeId: "emp-ananya",
    courseId: "course-sample-design",
    status: "completed",
    progressPercent: 100,
    learningHours: 24,
    enrolledAt: "2026-03-01",
    completedAt: "2026-04-15",
  });
}

const extra = {
  attempts: [
    {
      id: "att-ananya-sampling",
      employeeId: "emp-ananya",
      assessmentId: "asm-sampling",
      score: 92,
      scorePercent: 92,
      passed: true,
      timeSpentSeconds: 1200,
      createdAt: new Date(Date.now() - 15 * 86400000).toISOString(),
    },
    {
      id: "att-ananya-quality",
      employeeId: "emp-ananya",
      assessmentId: "asm-quality",
      score: 88,
      scorePercent: 88,
      passed: true,
      timeSpentSeconds: 1100,
      createdAt: new Date(Date.now() - 20 * 86400000).toISOString(),
    },
    {
      id: "att-soham-sql",
      employeeId: "emp-soham",
      assessmentId: "asm-sql",
      score: 84,
      scorePercent: 84,
      passed: true,
      timeSpentSeconds: 1100,
      createdAt: new Date(Date.now() - 10 * 86400000).toISOString(),
    },
    {
      id: "att-meera-quality",
      employeeId: "emp-meera",
      assessmentId: "asm-quality",
      score: 78,
      scorePercent: 78,
      passed: true,
      timeSpentSeconds: 1350,
      createdAt: new Date(Date.now() - 5 * 86400000).toISOString(),
    },
  ] as AssessmentAttempt[],
  recommendations: [] as Recommendation[],
  learningPaths: [] as Array<{
    id: string;
    employeeId: string;
    targetRoleId: string;
    goal: string;
    estimatedHours: number;
    courseIds: string[];
  }>,
  notifications: [] as Array<{
    id: string;
    userId: string;
    type: string;
    title: string;
    body: string;
    read: boolean;
    createdAt: string;
    link?: string;
  }>,
  audit: [] as Array<{
    id: string;
    userId?: string;
    action: string;
    resource: string;
    resourceId?: string;
  }>,
  progress: [] as Array<{
    id: string;
    employeeId: string;
    courseId: string;
    moduleKey: string;
    percent: number;
    timeSpentMinutes: number;
    completed: boolean;
    idempotencyKey?: string;
  }>,
  notes: [] as Array<{
    id: string;
    employeeId: string;
    courseId: string;
    moduleKey?: string;
    timestampSeconds?: number;
    content: string;
    createdAt: string;
    updatedAt: string;
  }>,
  bookmarks: [] as Array<{
    id: string;
    employeeId: string;
    targetType: "VIDEO_TIMESTAMP" | "LESSON" | "RESOURCE" | "QUESTION";
    courseId?: string;
    moduleKey?: string;
    timestampSeconds?: number;
    label: string;
    createdAt: string;
  }>,
  moduleProgress: [] as Array<{
    id: string;
    employeeId: string;
    courseId: string;
    moduleKey: string;
    status: "LOCKED" | "NOT_STARTED" | "IN_PROGRESS" | "COMPLETED";
    videoPositionSeconds: number;
    watchedSeconds: number;
    lastOpenedAt?: string;
    completedAt?: string;
  }>,
  discussions: [] as Array<{
    id: string;
    courseId: string;
    employeeId: string;
    employeeName: string;
    parentId?: string;
    content: string;
    createdAt: string;
  }>,
  labExecutions: [] as Array<{
    id: string;
    employeeId: string;
    courseId?: string;
    language: "PYTHON" | "SQL";
    code: string;
    output?: string;
    status: "SUCCESS" | "ERROR" | "TIMEOUT";
    durationMs?: number;
    createdAt: string;
  }>,
  interventions: [
    {
      id: "itv-101",
      title: "NSS Multi-Stage Sampling Variance Remediation",
      description: "Targeted remediation for primary sampling unit variance and Horvitz-Thompson estimation errors.",
      objective: "Close critical 33-point competency deficit in complex survey sampling for PLFS and NSS rounds.",
      expectedOutcome: "Officer independently calculates calibration weights and standard errors with DEFF <= 1.5.",
      category: "SKILL_GAP_REMEDIATION" as const,
      priority: "CRITICAL" as const,
      trainerId: "usr-trainer",
      trainerName: "Dr. Rajeshwar Rao",
      employeeId: "emp-priya",
      competencyId: "c-sampling",
      courseId: "crs-sampling",
      assessmentId: "asm-sampling",
      assignmentId: "asg-nss-sampling",
      cohortId: "cohort-1",
      departmentId: "dept-1",
      status: "LEARNING_IN_PROGRESS" as const,
      startDate: new Date(Date.now() - 10 * 86400000).toISOString(),
      deadline: new Date(Date.now() + 14 * 86400000).toISOString(),
      targetCompletionDate: new Date(Date.now() + 14 * 86400000).toISOString(),
      instructions: "Focus on multi-stage stratified sampling variance calculations and Jackknife replication for NSS rounds.",
      initialScore: 42,
      requiredScore: 75,
      initialGap: 33,
      targetScore: 75,
      assignedAt: new Date(Date.now() - 10 * 86400000).toISOString(),
      progressPercent: 50,
      activitiesCount: 3,
      completedActivitiesCount: 1,
    },
    {
      id: "itv-102",
      title: "ASI Factory Microdata SQL Querying & GVA Pipeline Up-skilling",
      description: "Relational querying pipeline optimization and Common Table Expressions for industrial microdata.",
      objective: "Remediate SQL querying and database extraction gaps for industrial factory microdata.",
      expectedOutcome: "Deliver verified SQL queries calculating Gross Value Added across factory unit blocks.",
      category: "TECHNICAL_SKILLS" as const,
      priority: "HIGH" as const,
      trainerId: "usr-trainer",
      trainerName: "Dr. Rajeshwar Rao",
      employeeId: "emp-amit",
      competencyId: "c-sql",
      courseId: "crs-sql-os",
      assessmentId: "asm-sql",
      assignmentId: "asg-sql-microdata",
      cohortId: "cohort-2",
      departmentId: "dept-2",
      status: "ACTIVE" as const,
      startDate: new Date(Date.now() - 5 * 86400000).toISOString(),
      deadline: new Date(Date.now() + 10 * 86400000).toISOString(),
      targetCompletionDate: new Date(Date.now() + 10 * 86400000).toISOString(),
      instructions: "Complete ASI database extraction modules before the end of quarter audit.",
      initialScore: 48,
      requiredScore: 80,
      initialGap: 32,
      targetScore: 80,
      assignedAt: new Date(Date.now() - 5 * 86400000).toISOString(),
      progressPercent: 33,
      activitiesCount: 3,
      completedActivitiesCount: 1,
    },
    {
      id: "itv-103",
      title: "Price Index Basket Weighting & Laspeyres Formulation Recovery",
      description: "Re-training on base-year weighting adjustments and substitution bias correction.",
      objective: "Remediate conceptual errors in item basket updating and chain volume indices.",
      expectedOutcome: "Demonstrate accurate Laspeyres index compilation with 100% consistency against national benchmark.",
      category: "STATISTICAL_METHODOLOGY" as const,
      priority: "MEDIUM" as const,
      trainerId: "usr-trainer",
      trainerName: "Dr. Rajeshwar Rao",
      employeeId: "emp-sunita",
      competencyId: "c-viz",
      courseId: "crs-viz",
      assessmentId: "asm-viz",
      departmentId: "dept-3",
      status: "CLOSED" as const,
      startDate: new Date(Date.now() - 20 * 86400000).toISOString(),
      deadline: new Date(Date.now() - 2 * 86400000).toISOString(),
      targetCompletionDate: new Date(Date.now() - 2 * 86400000).toISOString(),
      instructions: "Revise Laspeyres price weighting formulas and item basket updates.",
      initialScore: 50,
      requiredScore: 75,
      initialGap: 25,
      targetScore: 75,
      finalScore: 84,
      remainingGap: 0,
      competencyGain: 34,
      gapReductionPercent: 100,
      verificationOutcome: "SUCCESSFULLY_REMEDIATED" as const,
      verificationNotes: "Officer demonstrated mastery in Laspeyres price formulations and scored 84% in post-training assessment.",
      verifiedAt: new Date(Date.now() - 2 * 86400000).toISOString(),
      verifiedBy: "usr-trainer",
      assignedAt: new Date(Date.now() - 20 * 86400000).toISOString(),
      completedAt: new Date(Date.now() - 2 * 86400000).toISOString(),
      closedAt: new Date(Date.now() - 2 * 86400000).toISOString(),
      progressPercent: 100,
      activitiesCount: 2,
      completedActivitiesCount: 2,
    },
    {
      id: "itv-104",
      title: "Python Microdata ETL Pipeline & Anonymization Acceleration",
      description: "Hands-on pipeline engineering for data masking, quasi-identifiers, and differential privacy.",
      objective: "Bridge 28-point gap in automated data sanitization and K-anonymity algorithms.",
      expectedOutcome: "Produce an end-to-end Python pipeline passing k=5 anonymity verification.",
      category: "TECHNICAL_SKILLS" as const,
      priority: "HIGH" as const,
      trainerId: "usr-trainer",
      trainerName: "Dr. Rajeshwar Rao",
      employeeId: "emp-ananya",
      competencyId: "c-python",
      courseId: "crs-python-etl",
      assessmentId: "asm-python-etl",
      assignmentId: "asg-python-etl",
      departmentId: "dept-1",
      status: "VERIFICATION_PENDING" as const,
      startDate: new Date(Date.now() - 12 * 86400000).toISOString(),
      deadline: new Date(Date.now() + 5 * 86400000).toISOString(),
      targetCompletionDate: new Date(Date.now() + 5 * 86400000).toISOString(),
      instructions: "Complete Python ETL course, submit anonymization assignment, and achieve >= 80% on post-assessment.",
      initialScore: 52,
      requiredScore: 80,
      initialGap: 28,
      targetScore: 80,
      finalScore: 85,
      remainingGap: 0,
      competencyGain: 33,
      gapReductionPercent: 100,
      assignedAt: new Date(Date.now() - 12 * 86400000).toISOString(),
      completedAt: new Date(Date.now() - 1 * 86400000).toISOString(),
      progressPercent: 100,
      activitiesCount: 3,
      completedActivitiesCount: 3,
    },
    {
      id: "itv-105",
      title: "Survey Sampling Design & Weight Calibration Intensive",
      description: "Immediate corrective action for primary sampling units selection probability errors.",
      objective: "Remediate severe 30-point deficit in survey weighting for state statistical officers.",
      expectedOutcome: "Officer recalculates expansion factors for agricultural household surveys without error.",
      category: "SKILL_GAP_REMEDIATION" as const,
      priority: "CRITICAL" as const,
      trainerId: "usr-trainer",
      trainerName: "Dr. Rajeshwar Rao",
      employeeId: "emp-soham",
      competencyId: "c-sampling",
      courseId: "crs-sampling",
      assessmentId: "asm-sampling",
      cohortId: "cohort-1",
      departmentId: "dept-5",
      status: "OVERDUE" as const,
      startDate: new Date(Date.now() - 25 * 86400000).toISOString(),
      deadline: new Date(Date.now() - 3 * 86400000).toISOString(),
      targetCompletionDate: new Date(Date.now() - 3 * 86400000).toISOString(),
      instructions: "Complete mandatory survey sampling coursework before conducting field supervision.",
      initialScore: 45,
      requiredScore: 75,
      initialGap: 30,
      targetScore: 75,
      assignedAt: new Date(Date.now() - 25 * 86400000).toISOString(),
      progressPercent: 33,
      activitiesCount: 3,
      completedActivitiesCount: 1,
    },
    {
      id: "itv-106",
      title: "PLFS Labour Force Statistics & UPSS Classification Remediation",
      description: "Structured recovery plan for principal vs subsidiary activity status coding.",
      objective: "Pre-emptively address emerging gaps in usual principal vs subsidiary status (UPSS) classification.",
      expectedOutcome: "Officer achieves 100% concordance on test survey schedules for informal sector workers.",
      category: "STATISTICAL_METHODOLOGY" as const,
      priority: "MEDIUM" as const,
      trainerId: "usr-trainer",
      trainerName: "Dr. Rajeshwar Rao",
      employeeId: "emp-meera",
      competencyId: "c-labour",
      courseId: "crs-plfs",
      assessmentId: "asm-plfs",
      departmentId: "dept-2",
      status: "PLANNED" as const,
      startDate: new Date(Date.now() + 2 * 86400000).toISOString(),
      deadline: new Date(Date.now() + 20 * 86400000).toISOString(),
      targetCompletionDate: new Date(Date.now() + 20 * 86400000).toISOString(),
      instructions: "Review PLFS conceptual guidelines and complete the pilot tabulation exercise.",
      initialScore: 55,
      requiredScore: 75,
      initialGap: 20,
      targetScore: 75,
      assignedAt: new Date(Date.now() - 1 * 86400000).toISOString(),
      progressPercent: 0,
      activitiesCount: 2,
      completedActivitiesCount: 0,
    },
  ] as TrainingIntervention[],
  interventionActivities: [
    {
      id: "act-101-1",
      interventionId: "itv-101",
      title: "Sampling Methods for Household Surveys Course",
      type: "COURSE" as const,
      targetId: "crs-sampling",
      targetTitle: "Sampling Methods for Household Surveys",
      instructions: "Study Module 2 (Stratified Multi-stage Design) and complete the self-check questions.",
      orderIndex: 0,
      durationMinutes: 180,
      deadline: new Date(Date.now() + 5 * 86400000).toISOString(),
      isMandatory: true,
      passingScore: 70,
    },
    {
      id: "act-101-2",
      interventionId: "itv-101",
      title: "PLFS & NSS Sampling Variance Estimation Practical Assignment",
      type: "ASSIGNMENT" as const,
      targetId: "asg-nss-sampling",
      targetTitle: "PLFS & NSS Stratified Multi-Stage Sampling Variance Estimation",
      instructions: "Implement Jackknife repeated replication variance estimation on NSS 79th round sample extract.",
      orderIndex: 1,
      durationMinutes: 120,
      deadline: new Date(Date.now() + 10 * 86400000).toISOString(),
      isMandatory: true,
      passingScore: 60,
    },
    {
      id: "act-101-3",
      interventionId: "itv-101",
      title: "Sampling Methods Post-Remediation Verification Assessment",
      type: "ASSESSMENT" as const,
      targetId: "asm-sampling",
      targetTitle: "Sampling Methods for Household Surveys — Assessment",
      instructions: "Formal adaptive examination verifying post-intervention mastery.",
      orderIndex: 2,
      durationMinutes: 45,
      deadline: new Date(Date.now() + 14 * 86400000).toISOString(),
      isMandatory: true,
      expectedScore: 75,
      passingScore: 70,
    },
    // itv-102 activities
    {
      id: "act-102-1",
      interventionId: "itv-102",
      title: "SQL for Official Statistics Course",
      type: "COURSE" as const,
      targetId: "crs-sql-os",
      targetTitle: "SQL for Official Statistics",
      instructions: "Complete CTEs, Window Functions, and Partition Pruning modules.",
      orderIndex: 0,
      durationMinutes: 120,
      deadline: new Date(Date.now() + 3 * 86400000).toISOString(),
      isMandatory: true,
      passingScore: 70,
    },
    {
      id: "act-102-2",
      interventionId: "itv-102",
      title: "ASI Factory Microdata Extraction Pipeline Practical",
      type: "ASSIGNMENT" as const,
      targetId: "asg-sql-microdata",
      targetTitle: "ASI Factory Microdata Extraction & Gross Value Added Pipeline",
      instructions: "Construct SQL pipeline calculating industrial GVA at 3-digit NIC tier.",
      orderIndex: 1,
      durationMinutes: 90,
      deadline: new Date(Date.now() + 7 * 86400000).toISOString(),
      isMandatory: true,
      passingScore: 65,
    },
    {
      id: "act-102-3",
      interventionId: "itv-102",
      title: "SQL Verification Assessment",
      type: "ASSESSMENT" as const,
      targetId: "asm-sql",
      targetTitle: "SQL for Official Statistics — Adaptive Check",
      instructions: "Assessment verifying query optimization and relational joins.",
      orderIndex: 2,
      durationMinutes: 30,
      deadline: new Date(Date.now() + 10 * 86400000).toISOString(),
      isMandatory: true,
      passingScore: 70,
    },
    // itv-103 activities
    {
      id: "act-103-1",
      interventionId: "itv-103",
      title: "CPI & WPI Index Number Construction Course",
      type: "COURSE" as const,
      targetId: "crs-viz",
      targetTitle: "Statistical Visualization for Policy Briefs",
      instructions: "Review price basket updates and Laspeyres weighting formula.",
      orderIndex: 0,
      durationMinutes: 90,
      deadline: new Date(Date.now() - 10 * 86400000).toISOString(),
      isMandatory: true,
      passingScore: 60,
    },
    {
      id: "act-103-2",
      interventionId: "itv-103",
      title: "Price Indices Post-Training Verification Assessment",
      type: "ASSESSMENT" as const,
      targetId: "asm-viz",
      targetTitle: "Statistical Visualization for Policy Briefs Check",
      instructions: "Verify accurate inflation basket calculation.",
      orderIndex: 1,
      durationMinutes: 40,
      deadline: new Date(Date.now() - 3 * 86400000).toISOString(),
      isMandatory: true,
      passingScore: 70,
    },
    // itv-104 activities (completed, awaiting verification)
    {
      id: "act-104-1",
      interventionId: "itv-104",
      title: "Python ETL for Statistical Pipelines Course",
      type: "COURSE" as const,
      targetId: "crs-python-etl",
      targetTitle: "Python ETL for Statistical Pipelines",
      instructions: "Complete all automated pipeline modules and pandas optimization lessons.",
      orderIndex: 0,
      durationMinutes: 180,
      deadline: new Date(Date.now() - 5 * 86400000).toISOString(),
      isMandatory: true,
      passingScore: 70,
    },
    {
      id: "act-104-2",
      interventionId: "itv-104",
      title: "Automated Microdata Ingestion & Anonymization Engine Assignment",
      type: "ASSIGNMENT" as const,
      targetId: "asg-python-etl",
      targetTitle: "Automated Microdata Ingestion & Anonymization Engine in Python",
      instructions: "Build K-anonymity masking pipeline with generalization hierarchies.",
      orderIndex: 1,
      durationMinutes: 150,
      deadline: new Date(Date.now() - 2 * 86400000).toISOString(),
      isMandatory: true,
      passingScore: 60,
    },
    {
      id: "act-104-3",
      interventionId: "itv-104",
      title: "Python ETL Post-Remediation Assessment",
      type: "ASSESSMENT" as const,
      targetId: "asm-python-etl",
      targetTitle: "Python ETL for Statistical Pipelines — Assessment",
      instructions: "Verification test on Python memory management and data transformation.",
      orderIndex: 2,
      durationMinutes: 45,
      deadline: new Date(Date.now() + 5 * 86400000).toISOString(),
      isMandatory: true,
      passingScore: 70,
    },
    // itv-105 activities (overdue)
    {
      id: "act-105-1",
      interventionId: "itv-105",
      title: "Sampling Methods Intensive Course",
      type: "COURSE" as const,
      targetId: "crs-sampling",
      targetTitle: "Sampling Methods for Household Surveys",
      instructions: "Revise multi-stage sample design fundamentals.",
      orderIndex: 0,
      durationMinutes: 120,
      deadline: new Date(Date.now() - 10 * 86400000).toISOString(),
      isMandatory: true,
      passingScore: 70,
    },
    {
      id: "act-105-2",
      interventionId: "itv-105",
      title: "Variance Estimation Remediation Assignment",
      type: "ASSIGNMENT" as const,
      targetId: "asg-nss-sampling",
      targetTitle: "PLFS & NSS Stratified Multi-Stage Sampling Variance Estimation",
      instructions: "Submit variance calculation worksheet.",
      orderIndex: 1,
      durationMinutes: 90,
      deadline: new Date(Date.now() - 5 * 86400000).toISOString(),
      isMandatory: true,
      passingScore: 60,
    },
    {
      id: "act-105-3",
      interventionId: "itv-105",
      title: "Sampling Re-test Assessment",
      type: "ASSESSMENT" as const,
      targetId: "asm-sampling",
      targetTitle: "Sampling Methods for Household Surveys — Assessment",
      instructions: "Re-test following coursework completion.",
      orderIndex: 2,
      durationMinutes: 40,
      deadline: new Date(Date.now() - 3 * 86400000).toISOString(),
      isMandatory: true,
      passingScore: 70,
    },
  ] as InterventionActivity[],
  interventionActivityProgress: [
    {
      id: "prog-101-1",
      interventionId: "itv-101",
      activityId: "act-101-1",
      employeeId: "emp-priya",
      status: "COMPLETED" as const,
      score: 82,
      completedAt: new Date(Date.now() - 4 * 86400000).toISOString(),
      notes: "Finished all modules and practice quizzes with 82% average.",
      lastUpdated: new Date(Date.now() - 4 * 86400000).toISOString(),
    },
    {
      id: "prog-101-2",
      interventionId: "itv-101",
      activityId: "act-101-2",
      employeeId: "emp-priya",
      status: "IN_PROGRESS" as const,
      notes: "Working on Jackknife replication code using NSS round 79 data.",
      lastUpdated: new Date(Date.now() - 1 * 86400000).toISOString(),
    },
    {
      id: "prog-102-1",
      interventionId: "itv-102",
      activityId: "act-102-1",
      employeeId: "emp-amit",
      status: "COMPLETED" as const,
      score: 88,
      completedAt: new Date(Date.now() - 2 * 86400000).toISOString(),
      notes: "Completed course exercises on Common Table Expressions.",
      lastUpdated: new Date(Date.now() - 2 * 86400000).toISOString(),
    },
    {
      id: "prog-103-1",
      interventionId: "itv-103",
      activityId: "act-103-1",
      employeeId: "emp-sunita",
      status: "COMPLETED" as const,
      score: 85,
      completedAt: new Date(Date.now() - 8 * 86400000).toISOString(),
      notes: "Completed review of base year adjustments.",
      lastUpdated: new Date(Date.now() - 8 * 86400000).toISOString(),
    },
    {
      id: "prog-103-2",
      interventionId: "itv-103",
      activityId: "act-103-2",
      employeeId: "emp-sunita",
      status: "COMPLETED" as const,
      score: 84,
      completedAt: new Date(Date.now() - 3 * 86400000).toISOString(),
      notes: "Scored 84% on verification assessment.",
      lastUpdated: new Date(Date.now() - 3 * 86400000).toISOString(),
    },
    {
      id: "prog-104-1",
      interventionId: "itv-104",
      activityId: "act-104-1",
      employeeId: "emp-ananya",
      status: "COMPLETED" as const,
      score: 90,
      completedAt: new Date(Date.now() - 6 * 86400000).toISOString(),
      notes: "Completed Python ETL course lessons.",
      lastUpdated: new Date(Date.now() - 6 * 86400000).toISOString(),
    },
    {
      id: "prog-104-2",
      interventionId: "itv-104",
      activityId: "act-104-2",
      employeeId: "emp-ananya",
      status: "COMPLETED" as const,
      score: 88,
      completedAt: new Date(Date.now() - 3 * 86400000).toISOString(),
      notes: "Assignment evaluated by trainer: 88/100.",
      lastUpdated: new Date(Date.now() - 3 * 86400000).toISOString(),
    },
    {
      id: "prog-104-3",
      interventionId: "itv-104",
      activityId: "act-104-3",
      employeeId: "emp-ananya",
      status: "COMPLETED" as const,
      score: 85,
      completedAt: new Date(Date.now() - 1 * 86400000).toISOString(),
      notes: "Post-training assessment completed with 85%. Ready for faculty verification.",
      lastUpdated: new Date(Date.now() - 1 * 86400000).toISOString(),
    },
    {
      id: "prog-105-1",
      interventionId: "itv-105",
      activityId: "act-105-1",
      employeeId: "emp-soham",
      status: "COMPLETED" as const,
      score: 65,
      completedAt: new Date(Date.now() - 12 * 86400000).toISOString(),
      lastUpdated: new Date(Date.now() - 12 * 86400000).toISOString(),
    },
    {
      id: "prog-105-2",
      interventionId: "itv-105",
      activityId: "act-105-2",
      employeeId: "emp-soham",
      status: "OVERDUE" as const,
      notes: "Assignment not submitted before deadline.",
      lastUpdated: new Date(Date.now() - 3 * 86400000).toISOString(),
    },
  ] as InterventionActivityProgress[],
  interventionStatusHistory: [
    {
      id: "hist-1",
      interventionId: "itv-101",
      previousStatus: "PLANNED" as const,
      newStatus: "ASSIGNED" as const,
      changedBy: "usr-trainer",
      actorName: "Dr. Rajeshwar Rao",
      timestamp: new Date(Date.now() - 10 * 86400000).toISOString(),
      reason: "Critical competency deficit detected in NSS Sampling.",
    },
    {
      id: "hist-2",
      interventionId: "itv-101",
      previousStatus: "ASSIGNED" as const,
      newStatus: "LEARNING_IN_PROGRESS" as const,
      changedBy: "usr-priya",
      actorName: "Priya Sharma",
      timestamp: new Date(Date.now() - 8 * 86400000).toISOString(),
      reason: "Learner commenced Sampling coursework.",
    },
    {
      id: "hist-3",
      interventionId: "itv-104",
      previousStatus: "LEARNING_IN_PROGRESS" as const,
      newStatus: "VERIFICATION_PENDING" as const,
      changedBy: "usr-ananya",
      actorName: "Ananya Sharma",
      timestamp: new Date(Date.now() - 1 * 86400000).toISOString(),
      reason: "All 3 required remediation activities completed with average 87.6%.",
    },
    {
      id: "hist-4",
      interventionId: "itv-103",
      previousStatus: "VERIFICATION_PENDING" as const,
      newStatus: "CLOSED" as const,
      changedBy: "usr-trainer",
      actorName: "Dr. Rajeshwar Rao",
      timestamp: new Date(Date.now() - 2 * 86400000).toISOString(),
      reason: "Successful remediation verified. Competency gap fully closed (+34 pts).",
    },
  ] as InterventionStatusHistory[],
  interventionVerifications: [
    {
      id: "ver-103",
      interventionId: "itv-103",
      employeeId: "emp-sunita",
      trainerId: "usr-trainer",
      trainerName: "Dr. Rajeshwar Rao",
      baselineScore: 50,
      postScore: 84,
      competencyGain: 34,
      initialGap: 25,
      remainingGap: 0,
      gapReductionPercent: 100,
      outcome: "SUCCESSFULLY_REMEDIATED" as const,
      evaluatorComments: "Officer Sunita demonstrated mastery in Laspeyres price formulations and successfully resolved all item basket weighting inconsistencies.",
      evidenceSummary: "Passed post-training assessment with 84% and completed all price indexing coursework.",
      verifiedAt: new Date(Date.now() - 2 * 86400000).toISOString(),
    },
  ] as InterventionVerification[],
  trainingSessions: [
    {
      id: "sess-101",
      title: "Session 1: Stratified Multi-Stage Sampling Foundations",
      description: "Theoretical basis and frame creation for large-scale household and enterprise surveys.",
      cohortId: "cohort-1",
      cohortName: "ISS In-Service Probationers Batch 2026",
      courseId: "course-sample-design",
      courseTitle: "Sample Design & Survey Methodology",
      trainerId: "usr-trainer",
      trainerName: "Dr. Rajeshwar Rao",
      sessionDate: new Date(Date.now() - 6 * 86400000).toISOString().split("T")[0],
      startTime: "09:30",
      endTime: "12:30",
      venue: "NSSTA Campus Greater Noida / Hall A",
      trainingMode: "CLASSROOM" as const,
      maxParticipants: 35,
      registeredCount: 6,
      presentCount: 5,
      absentCount: 0,
      lateCount: 1,
      excusedCount: 0,
      halfDayCount: 0,
      attendanceRate: 100,
      registerStatus: "FINALIZED" as const,
      scheduleId: "sch-101",
      submittedAt: new Date(Date.now() - 6 * 86400000 + 4 * 3600000).toISOString(),
      submittedBy: "usr-trainer",
      createdAt: new Date(Date.now() - 14 * 86400000).toISOString(),
      updatedAt: new Date(Date.now() - 6 * 86400000).toISOString(),
    },
    {
      id: "sess-102",
      title: "Session 2: Primary Sampling Units & Selection Probabilities",
      description: "Selection of sample villages and urban blocks using probability proportional to size (PPS).",
      cohortId: "cohort-1",
      cohortName: "ISS In-Service Probationers Batch 2026",
      courseId: "course-sample-design",
      courseTitle: "Sample Design & Survey Methodology",
      trainerId: "usr-trainer",
      trainerName: "Dr. Rajeshwar Rao",
      sessionDate: new Date(Date.now() - 4 * 86400000).toISOString().split("T")[0],
      startTime: "09:30",
      endTime: "12:30",
      venue: "NSSTA Campus Greater Noida / Lab 2",
      trainingMode: "WORKSHOP" as const,
      maxParticipants: 35,
      registeredCount: 6,
      presentCount: 4,
      absentCount: 1,
      lateCount: 0,
      excusedCount: 1,
      halfDayCount: 0,
      attendanceRate: 80,
      registerStatus: "FINALIZED" as const,
      scheduleId: "sch-102",
      submittedAt: new Date(Date.now() - 4 * 86400000 + 4 * 3600000).toISOString(),
      submittedBy: "usr-trainer",
      createdAt: new Date(Date.now() - 14 * 86400000).toISOString(),
      updatedAt: new Date(Date.now() - 4 * 86400000).toISOString(),
    },
    {
      id: "sess-103",
      title: "Session 3: Inverse Probability Weighting & Non-Response Calibration",
      description: "Practical estimation of multiplier weights and calibration to external benchmark population totals.",
      cohortId: "cohort-1",
      cohortName: "ISS In-Service Probationers Batch 2026",
      courseId: "course-sample-design",
      courseTitle: "Sample Design & Survey Methodology",
      trainerId: "usr-trainer",
      trainerName: "Dr. Rajeshwar Rao",
      sessionDate: new Date(Date.now() - 2 * 86400000).toISOString().split("T")[0],
      startTime: "14:00",
      endTime: "17:00",
      venue: "NSSTA Computer Center / Room 104",
      trainingMode: "PRACTICAL_LAB" as const,
      maxParticipants: 35,
      registeredCount: 6,
      presentCount: 4,
      absentCount: 1,
      lateCount: 0,
      excusedCount: 0,
      halfDayCount: 1,
      attendanceRate: 75,
      registerStatus: "FINALIZED" as const,
      scheduleId: "sch-103",
      submittedAt: new Date(Date.now() - 2 * 86400000 + 4 * 3600000).toISOString(),
      submittedBy: "usr-trainer",
      createdAt: new Date(Date.now() - 14 * 86400000).toISOString(),
      updatedAt: new Date(Date.now() - 2 * 86400000).toISOString(),
    },
    {
      id: "sess-104",
      title: "Session 4: Microdata Analysis & Survey Tabulation",
      description: "Hands-on execution of NSS 78th round tabulations and sampling error calculations.",
      cohortId: "cohort-1",
      cohortName: "ISS In-Service Probationers Batch 2026",
      courseId: "course-python-microdata",
      courseTitle: "Python for Statistical Microdata",
      trainerId: "usr-trainer",
      trainerName: "Dr. Rajeshwar Rao",
      sessionDate: new Date().toISOString().split("T")[0],
      startTime: "10:00",
      endTime: "13:00",
      venue: "NSSTA Main Auditorium & Hybrid Stream",
      trainingMode: "HYBRID" as const,
      maxParticipants: 35,
      registeredCount: 6,
      presentCount: 2,
      absentCount: 0,
      lateCount: 0,
      excusedCount: 0,
      halfDayCount: 0,
      attendanceRate: 100,
      registerStatus: "DRAFT" as const,
      scheduleId: "sch-104",
      createdAt: new Date(Date.now() - 7 * 86400000).toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: "sess-201",
      title: "Session 1: Advanced Relational Queries for Industrial Microdata",
      description: "Query optimization, indexing strategies, and GVA computation on Annual Survey of Industries.",
      cohortId: "cohort-2",
      cohortName: "Senior Statistical Officers Refresher",
      courseId: "course-sql-microdata",
      courseTitle: "SQL for Official Statistics & Microdata",
      trainerId: "usr-trainer",
      trainerName: "Dr. Rajeshwar Rao",
      sessionDate: new Date(Date.now() - 5 * 86400000).toISOString().split("T")[0],
      startTime: "09:30",
      endTime: "12:30",
      venue: "MoSPI Data Innovation Lab / New Delhi",
      trainingMode: "PRACTICAL_LAB" as const,
      maxParticipants: 30,
      registeredCount: 4,
      presentCount: 3,
      absentCount: 0,
      lateCount: 0,
      excusedCount: 1,
      halfDayCount: 0,
      attendanceRate: 100,
      registerStatus: "FINALIZED" as const,
      scheduleId: "sch-201",
      submittedAt: new Date(Date.now() - 5 * 86400000 + 4 * 3600000).toISOString(),
      submittedBy: "usr-trainer",
      createdAt: new Date(Date.now() - 12 * 86400000).toISOString(),
      updatedAt: new Date(Date.now() - 5 * 86400000).toISOString(),
    },
    {
      id: "sess-202",
      title: "Session 2: Time Series Indexing & Seasonal Adjustment in R",
      description: "Implementation of X-13ARIMA-SEATS for IIP and CPI macroeconomic time series.",
      cohortId: "cohort-2",
      cohortName: "Senior Statistical Officers Refresher",
      courseId: "course-cpi-indices",
      courseTitle: "Consumer Price Index & Inflation Metrics",
      trainerId: "usr-trainer",
      trainerName: "Dr. Rajeshwar Rao",
      sessionDate: new Date(Date.now() + 3 * 86400000).toISOString().split("T")[0],
      startTime: "14:00",
      endTime: "17:00",
      venue: "Online Webex Conference",
      trainingMode: "ONLINE" as const,
      maxParticipants: 30,
      registeredCount: 4,
      presentCount: 0,
      absentCount: 0,
      lateCount: 0,
      excusedCount: 0,
      halfDayCount: 0,
      attendanceRate: 0,
      registerStatus: "DRAFT" as const,
      scheduleId: "sch-202",
      createdAt: new Date(Date.now() - 7 * 86400000).toISOString(),
      updatedAt: new Date().toISOString(),
    },
  ] as TrainingSession[],
  sessionAttendance: [
    // sess-101
    {
      id: "satt-101-1",
      sessionId: "sess-101",
      cohortId: "cohort-1",
      employeeId: "emp-ananya",
      status: "PRESENT" as const,
      checkInTime: "09:25",
      markedBy: "usr-trainer",
      markedByName: "Dr. Rajeshwar Rao",
      trainerRemarks: "Active participant in methodology debate.",
      isFinalized: true,
      recordedAt: new Date(Date.now() - 6 * 86400000).toISOString(),
      updatedAt: new Date(Date.now() - 6 * 86400000).toISOString(),
    },
    {
      id: "satt-101-2",
      sessionId: "sess-101",
      cohortId: "cohort-1",
      employeeId: "emp-soham",
      status: "PRESENT" as const,
      checkInTime: "09:28",
      markedBy: "usr-trainer",
      markedByName: "Dr. Rajeshwar Rao",
      isFinalized: true,
      recordedAt: new Date(Date.now() - 6 * 86400000).toISOString(),
      updatedAt: new Date(Date.now() - 6 * 86400000).toISOString(),
    },
    {
      id: "satt-101-3",
      sessionId: "sess-101",
      cohortId: "cohort-1",
      employeeId: "emp-meera",
      status: "PRESENT" as const,
      checkInTime: "09:22",
      markedBy: "usr-trainer",
      markedByName: "Dr. Rajeshwar Rao",
      isFinalized: true,
      recordedAt: new Date(Date.now() - 6 * 86400000).toISOString(),
      updatedAt: new Date(Date.now() - 6 * 86400000).toISOString(),
    },
    {
      id: "satt-101-4",
      sessionId: "sess-101",
      cohortId: "cohort-1",
      employeeId: "emp-rahul",
      status: "LATE" as const,
      checkInTime: "09:48",
      markedBy: "usr-trainer",
      markedByName: "Dr. Rajeshwar Rao",
      trainerRemarks: "Arrived 18 min late due to security clearance.",
      isFinalized: true,
      recordedAt: new Date(Date.now() - 6 * 86400000).toISOString(),
      updatedAt: new Date(Date.now() - 6 * 86400000).toISOString(),
    },
    {
      id: "satt-101-5",
      sessionId: "sess-101",
      cohortId: "cohort-1",
      employeeId: "emp-priya",
      status: "PRESENT" as const,
      checkInTime: "09:29",
      markedBy: "usr-trainer",
      markedByName: "Dr. Rajeshwar Rao",
      isFinalized: true,
      recordedAt: new Date(Date.now() - 6 * 86400000).toISOString(),
      updatedAt: new Date(Date.now() - 6 * 86400000).toISOString(),
    },
    {
      id: "satt-101-6",
      sessionId: "sess-101",
      cohortId: "cohort-1",
      employeeId: "emp-vikram",
      status: "PRESENT" as const,
      checkInTime: "09:20",
      markedBy: "usr-trainer",
      markedByName: "Dr. Rajeshwar Rao",
      isFinalized: true,
      recordedAt: new Date(Date.now() - 6 * 86400000).toISOString(),
      updatedAt: new Date(Date.now() - 6 * 86400000).toISOString(),
    },
    // sess-102
    {
      id: "satt-102-1",
      sessionId: "sess-102",
      cohortId: "cohort-1",
      employeeId: "emp-ananya",
      status: "PRESENT" as const,
      checkInTime: "09:24",
      markedBy: "usr-trainer",
      markedByName: "Dr. Rajeshwar Rao",
      isFinalized: true,
      recordedAt: new Date(Date.now() - 4 * 86400000).toISOString(),
      updatedAt: new Date(Date.now() - 4 * 86400000).toISOString(),
    },
    {
      id: "satt-102-2",
      sessionId: "sess-102",
      cohortId: "cohort-1",
      employeeId: "emp-soham",
      status: "PRESENT" as const,
      checkInTime: "09:27",
      markedBy: "usr-trainer",
      markedByName: "Dr. Rajeshwar Rao",
      isFinalized: true,
      recordedAt: new Date(Date.now() - 4 * 86400000).toISOString(),
      updatedAt: new Date(Date.now() - 4 * 86400000).toISOString(),
    },
    {
      id: "satt-102-3",
      sessionId: "sess-102",
      cohortId: "cohort-1",
      employeeId: "emp-meera",
      status: "PRESENT" as const, // Corrected from LATE to PRESENT via approved correction
      checkInTime: "09:42",
      markedBy: "usr-trainer",
      markedByName: "Dr. Rajeshwar Rao",
      trainerRemarks: "Corrected from LATE to PRESENT as per approved request corr-102.",
      isFinalized: true,
      recordedAt: new Date(Date.now() - 4 * 86400000).toISOString(),
      updatedAt: new Date(Date.now() - 2 * 86400000).toISOString(),
    },
    {
      id: "satt-102-4",
      sessionId: "sess-102",
      cohortId: "cohort-1",
      employeeId: "emp-rahul",
      status: "EXCUSED" as const,
      markedBy: "usr-trainer",
      markedByName: "Dr. Rajeshwar Rao",
      trainerRemarks: "Excused for medical leave.",
      isFinalized: true,
      recordedAt: new Date(Date.now() - 4 * 86400000).toISOString(),
      updatedAt: new Date(Date.now() - 4 * 86400000).toISOString(),
    },
    {
      id: "satt-102-5",
      sessionId: "sess-102",
      cohortId: "cohort-1",
      employeeId: "emp-priya",
      status: "ABSENT" as const,
      markedBy: "usr-trainer",
      markedByName: "Dr. Rajeshwar Rao",
      trainerRemarks: "Unannounced absence.",
      isFinalized: true,
      recordedAt: new Date(Date.now() - 4 * 86400000).toISOString(),
      updatedAt: new Date(Date.now() - 4 * 86400000).toISOString(),
    },
    {
      id: "satt-102-6",
      sessionId: "sess-102",
      cohortId: "cohort-1",
      employeeId: "emp-vikram",
      status: "PRESENT" as const,
      checkInTime: "09:25",
      markedBy: "usr-trainer",
      markedByName: "Dr. Rajeshwar Rao",
      isFinalized: true,
      recordedAt: new Date(Date.now() - 4 * 86400000).toISOString(),
      updatedAt: new Date(Date.now() - 4 * 86400000).toISOString(),
    },
    // sess-103
    {
      id: "satt-103-1",
      sessionId: "sess-103",
      cohortId: "cohort-1",
      employeeId: "emp-ananya",
      status: "PRESENT" as const,
      checkInTime: "13:55",
      markedBy: "usr-trainer",
      markedByName: "Dr. Rajeshwar Rao",
      isFinalized: true,
      recordedAt: new Date(Date.now() - 2 * 86400000).toISOString(),
      updatedAt: new Date(Date.now() - 2 * 86400000).toISOString(),
    },
    {
      id: "satt-103-2",
      sessionId: "sess-103",
      cohortId: "cohort-1",
      employeeId: "emp-soham",
      status: "PRESENT" as const,
      checkInTime: "13:58",
      markedBy: "usr-trainer",
      markedByName: "Dr. Rajeshwar Rao",
      isFinalized: true,
      recordedAt: new Date(Date.now() - 2 * 86400000).toISOString(),
      updatedAt: new Date(Date.now() - 2 * 86400000).toISOString(),
    },
    {
      id: "satt-103-3",
      sessionId: "sess-103",
      cohortId: "cohort-1",
      employeeId: "emp-meera",
      status: "PRESENT" as const,
      checkInTime: "13:50",
      markedBy: "usr-trainer",
      markedByName: "Dr. Rajeshwar Rao",
      isFinalized: true,
      recordedAt: new Date(Date.now() - 2 * 86400000).toISOString(),
      updatedAt: new Date(Date.now() - 2 * 86400000).toISOString(),
    },
    {
      id: "satt-103-4",
      sessionId: "sess-103",
      cohortId: "cohort-1",
      employeeId: "emp-rahul",
      status: "ABSENT" as const,
      markedBy: "usr-trainer",
      markedByName: "Dr. Rajeshwar Rao",
      trainerRemarks: "No check-in recorded.",
      isFinalized: true,
      recordedAt: new Date(Date.now() - 2 * 86400000).toISOString(),
      updatedAt: new Date(Date.now() - 2 * 86400000).toISOString(),
    },
    {
      id: "satt-103-5",
      sessionId: "sess-103",
      cohortId: "cohort-1",
      employeeId: "emp-priya",
      status: "PRESENT" as const,
      checkInTime: "14:02",
      markedBy: "usr-trainer",
      markedByName: "Dr. Rajeshwar Rao",
      isFinalized: true,
      recordedAt: new Date(Date.now() - 2 * 86400000).toISOString(),
      updatedAt: new Date(Date.now() - 2 * 86400000).toISOString(),
    },
    {
      id: "satt-103-6",
      sessionId: "sess-103",
      cohortId: "cohort-1",
      employeeId: "emp-vikram",
      status: "HALF_DAY" as const,
      checkInTime: "14:00",
      checkOutTime: "15:30",
      markedBy: "usr-trainer",
      markedByName: "Dr. Rajeshwar Rao",
      trainerRemarks: "Left early for official ministry meeting with permission.",
      isFinalized: true,
      recordedAt: new Date(Date.now() - 2 * 86400000).toISOString(),
      updatedAt: new Date(Date.now() - 2 * 86400000).toISOString(),
    },
    // sess-104 (Today - draft)
    {
      id: "satt-104-1",
      sessionId: "sess-104",
      cohortId: "cohort-1",
      employeeId: "emp-ananya",
      status: "PRESENT" as const,
      checkInTime: "09:55",
      markedBy: "usr-trainer",
      markedByName: "Dr. Rajeshwar Rao",
      isFinalized: false,
      recordedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: "satt-104-2",
      sessionId: "sess-104",
      cohortId: "cohort-1",
      employeeId: "emp-soham",
      status: "PRESENT" as const,
      checkInTime: "09:58",
      markedBy: "usr-trainer",
      markedByName: "Dr. Rajeshwar Rao",
      isFinalized: false,
      recordedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: "satt-104-3",
      sessionId: "sess-104",
      cohortId: "cohort-1",
      employeeId: "emp-meera",
      status: "NOT_MARKED" as const,
      markedBy: "usr-trainer",
      markedByName: "Dr. Rajeshwar Rao",
      isFinalized: false,
      recordedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: "satt-104-4",
      sessionId: "sess-104",
      cohortId: "cohort-1",
      employeeId: "emp-rahul",
      status: "NOT_MARKED" as const,
      markedBy: "usr-trainer",
      markedByName: "Dr. Rajeshwar Rao",
      isFinalized: false,
      recordedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: "satt-104-5",
      sessionId: "sess-104",
      cohortId: "cohort-1",
      employeeId: "emp-priya",
      status: "NOT_MARKED" as const,
      markedBy: "usr-trainer",
      markedByName: "Dr. Rajeshwar Rao",
      isFinalized: false,
      recordedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: "satt-104-6",
      sessionId: "sess-104",
      cohortId: "cohort-1",
      employeeId: "emp-vikram",
      status: "NOT_MARKED" as const,
      markedBy: "usr-trainer",
      markedByName: "Dr. Rajeshwar Rao",
      isFinalized: false,
      recordedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    // sess-201
    {
      id: "satt-201-1",
      sessionId: "sess-201",
      cohortId: "cohort-2",
      employeeId: "emp-sunita",
      status: "PRESENT" as const,
      checkInTime: "09:26",
      markedBy: "usr-trainer",
      markedByName: "Dr. Rajeshwar Rao",
      isFinalized: true,
      recordedAt: new Date(Date.now() - 5 * 86400000).toISOString(),
      updatedAt: new Date(Date.now() - 5 * 86400000).toISOString(),
    },
    {
      id: "satt-201-2",
      sessionId: "sess-201",
      cohortId: "cohort-2",
      employeeId: "emp-amit",
      status: "PRESENT" as const,
      checkInTime: "09:28",
      markedBy: "usr-trainer",
      markedByName: "Dr. Rajeshwar Rao",
      isFinalized: true,
      recordedAt: new Date(Date.now() - 5 * 86400000).toISOString(),
      updatedAt: new Date(Date.now() - 5 * 86400000).toISOString(),
    },
    {
      id: "satt-201-3",
      sessionId: "sess-201",
      cohortId: "cohort-2",
      employeeId: "emp-arjun",
      status: "PRESENT" as const,
      checkInTime: "09:20",
      markedBy: "usr-trainer",
      markedByName: "Dr. Rajeshwar Rao",
      isFinalized: true,
      recordedAt: new Date(Date.now() - 5 * 86400000).toISOString(),
      updatedAt: new Date(Date.now() - 5 * 86400000).toISOString(),
    },
    {
      id: "satt-201-4",
      sessionId: "sess-201",
      cohortId: "cohort-2",
      employeeId: "emp-kavita",
      status: "EXCUSED" as const,
      markedBy: "usr-trainer",
      markedByName: "Dr. Rajeshwar Rao",
      trainerRemarks: "Deputed to CSO Economic Statistics Division.",
      isFinalized: true,
      recordedAt: new Date(Date.now() - 5 * 86400000).toISOString(),
      updatedAt: new Date(Date.now() - 5 * 86400000).toISOString(),
    },
    // sess-202 (Upcoming)
    {
      id: "satt-202-1",
      sessionId: "sess-202",
      cohortId: "cohort-2",
      employeeId: "emp-sunita",
      status: "NOT_MARKED" as const,
      markedBy: "usr-trainer",
      markedByName: "Dr. Rajeshwar Rao",
      isFinalized: false,
      recordedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: "satt-202-2",
      sessionId: "sess-202",
      cohortId: "cohort-2",
      employeeId: "emp-amit",
      status: "NOT_MARKED" as const,
      markedBy: "usr-trainer",
      markedByName: "Dr. Rajeshwar Rao",
      isFinalized: false,
      recordedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: "satt-202-3",
      sessionId: "sess-202",
      cohortId: "cohort-2",
      employeeId: "emp-arjun",
      status: "NOT_MARKED" as const,
      markedBy: "usr-trainer",
      markedByName: "Dr. Rajeshwar Rao",
      isFinalized: false,
      recordedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: "satt-202-4",
      sessionId: "sess-202",
      cohortId: "cohort-2",
      employeeId: "emp-kavita",
      status: "NOT_MARKED" as const,
      markedBy: "usr-trainer",
      markedByName: "Dr. Rajeshwar Rao",
      isFinalized: false,
      recordedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
  ] as SessionAttendanceRecord[],
  attendanceCorrectionRequests: [
    {
      id: "corr-101",
      sessionId: "sess-103",
      sessionTitle: "Session 3: Inverse Probability Weighting & Non-Response Calibration",
      sessionDate: new Date(Date.now() - 2 * 86400000).toISOString().split("T")[0],
      cohortId: "cohort-1",
      cohortName: "ISS In-Service Probationers Batch 2026",
      employeeId: "emp-rahul",
      learnerName: "Rahul Verma",
      learnerDesignation: "Junior Statistical Officer",
      existingStatus: "ABSENT" as const,
      requestedStatus: "EXCUSED" as const,
      reason: "Official duty deputation to Regional Field Office for PLFS survey audit.",
      supportingRemarks: "Attached MoSPI Office Order No. 42/2026 approving deputation.",
      requestedBy: "emp-rahul",
      requestedByName: "Rahul Verma",
      requestedByRole: "LEARNER" as const,
      requestDate: new Date(Date.now() - 1 * 86400000).toISOString(),
      status: "PENDING_REVIEW" as const,
    },
    {
      id: "corr-102",
      sessionId: "sess-102",
      sessionTitle: "Session 2: Primary Sampling Units & Selection Probabilities",
      sessionDate: new Date(Date.now() - 4 * 86400000).toISOString().split("T")[0],
      cohortId: "cohort-1",
      cohortName: "ISS In-Service Probationers Batch 2026",
      employeeId: "emp-meera",
      learnerName: "Meera Nair",
      learnerDesignation: "Assistant Director",
      existingStatus: "LATE" as const,
      requestedStatus: "PRESENT" as const,
      reason: "Train delayed due to fog; arrived 12 minutes past scheduled time but completed all practical assignments.",
      supportingRemarks: "Checked in with faculty at 09:42 and verified lab code.",
      requestedBy: "emp-meera",
      requestedByName: "Meera Nair",
      requestedByRole: "LEARNER" as const,
      requestDate: new Date(Date.now() - 3 * 86400000).toISOString(),
      status: "APPROVED" as const,
      reviewedBy: "usr-trainer",
      reviewedByName: "Dr. Rajeshwar Rao",
      reviewedAt: new Date(Date.now() - 2 * 86400000).toISOString(),
      reviewerNotes: "Approved. Officer participated actively in lab exercises.",
    },
  ] as AttendanceCorrectionRequest[],
  attendanceStatusHistory: [
    {
      id: "att-hist-1",
      attendanceId: "satt-102-3",
      sessionId: "sess-102",
      employeeId: "emp-meera",
      previousStatus: "NOT_MARKED" as const,
      newStatus: "LATE" as const,
      changedBy: "usr-trainer",
      actorName: "Dr. Rajeshwar Rao",
      timestamp: new Date(Date.now() - 4 * 86400000).toISOString(),
      reason: "Initial register submission.",
    },
    {
      id: "att-hist-2",
      attendanceId: "satt-102-3",
      sessionId: "sess-102",
      employeeId: "emp-meera",
      previousStatus: "LATE" as const,
      newStatus: "PRESENT" as const,
      changedBy: "usr-trainer",
      actorName: "Dr. Rajeshwar Rao",
      timestamp: new Date(Date.now() - 2 * 86400000).toISOString(),
      reason: "Approved attendance correction request corr-102.",
    },
  ] as AttendanceStatusHistory[],
  attendancePolicies: [
    {
      id: "pol-default",
      name: "MoSPI Official Attendance Standard",
      presentCredit: 1.0,
      absentCredit: 0.0,
      lateCredit: 1.0,
      halfDayCredit: 0.5,
      excusedCountsInDenominator: false,
      excellentThreshold: 90,
      goodThreshold: 75,
      needsAttentionThreshold: 60,
      criticalThreshold: 60,
      isDefault: true,
    },
  ] as AttendancePolicy[],
  certificateTemplates: [
    {
      id: "tmpl-mospi-standard",
      name: "MoSPI Official National Certificate of Competency",
      type: "COURSE_COMPLETION" as CertificateType,
      layout: "STANDARD" as const,
      primaryColor: "#006A4E",
      secondaryColor: "#D4AF37",
      signatureTitle: "Director General, Central Statistics Office",
      isDefault: true,
      createdAt: "2026-01-15T00:00:00.000Z",
    },
    {
      id: "tmpl-nssta-executive",
      name: "NSSTA Executive Statistical Specialization Award",
      type: "PROGRAMME_COMPLETION" as CertificateType,
      layout: "EXECUTIVE" as const,
      primaryColor: "#1E3A8A",
      secondaryColor: "#F59E0B",
      signatureTitle: "Dean & Course Director, NSSTA Greater Noida",
      isDefault: false,
      createdAt: "2026-01-15T00:00:00.000Z",
    },
    {
      id: "tmpl-honours-distinction",
      name: "National Statistical Cadre Certificate of Distinction",
      type: "SPECIAL_ACHIEVEMENT" as CertificateType,
      layout: "HONOURS" as const,
      primaryColor: "#065F46",
      secondaryColor: "#EAB308",
      signatureTitle: "Chief Statistician of India & Secretary, MoSPI",
      isDefault: false,
      createdAt: "2026-01-15T00:00:00.000Z",
    },
  ] as CertificateTemplate[],
  certificateEligibilityRules: [
    {
      id: "rule-mospi-default",
      name: "MoSPI Standard Cadre Certification Policy",
      programmeId: undefined,
      courseId: undefined,
      cohortId: undefined,
      minAttendancePercent: 75,
      minAssessmentScore: 70,
      requireAllAssignmentsCompleted: true,
      minPracticalScore: 60,
      requireInterventionResolved: true,
      requireTrainerApproval: true,
      validityMonths: 24,
      isDefault: true,
      createdAt: "2026-01-15T00:00:00.000Z",
      updatedAt: "2026-01-15T00:00:00.000Z",
    },
    {
      id: "rule-advanced-executive",
      name: "NSSTA Advanced Statistical Executive Policy",
      programmeId: "prog-advanced-sampling",
      courseId: "course-sample-design",
      cohortId: "cohort-1",
      minAttendancePercent: 80,
      minAssessmentScore: 75,
      requireAllAssignmentsCompleted: true,
      minPracticalScore: 70,
      requireInterventionResolved: true,
      requireTrainerApproval: true,
      validityMonths: 36,
      isDefault: false,
      createdAt: "2026-01-15T00:00:00.000Z",
      updatedAt: "2026-01-15T00:00:00.000Z",
    },
  ] as CertificateEligibilityRule[],
  certificates: [
    {
      id: "cert-101",
      certificateNumber: "STIQ-2026-004812",
      verificationReference: "STIQ-VER-8F3A-92E1-44B7",
      type: "COURSE_COMPLETION" as CertificateType,
      title: "Certificate of Competency in Advanced Sampling & Estimation",
      employeeId: "emp-ananya",
      learnerName: "Ananya Sharma",
      learnerDesignation: "Junior Statistical Officer",
      departmentId: "dept-esd",
      departmentName: "Economic Statistics Division (ESD)",
      courseId: "course-sample-design",
      courseTitle: "Advanced Sampling Techniques & Estimation",
      cohortId: "cohort-1",
      cohortName: "Batch 2026-A: NSSO & National Accounts Cadre",
      trainingDuration: "40 Hours",
      completionDate: "2026-10-15",
      issuingOrganization: "Ministry of Statistics and Programme Implementation (MoSPI) / NSSTA",
      trainerId: "usr-trainer",
      trainerName: "Dr. Rajeshwar Rao",
      approverId: "usr-admin",
      approverName: "Kavita Iyer (Director General)",
      issueDate: "2026-10-18T10:00:00.000Z",
      expiryDate: "2028-10-18T10:00:00.000Z",
      status: "ISSUED" as CertificateStatus,
      templateId: "tmpl-mospi-standard",
      metadata: { grade: "Distinction", finalScore: 92, attendanceRate: 95 },
      createdAt: "2026-10-16T08:00:00.000Z",
      updatedAt: "2026-10-18T10:00:00.000Z",
    },
    {
      id: "cert-102",
      certificateNumber: "STIQ-2026-005129",
      verificationReference: "STIQ-VER-5C1B-77A9-12D4",
      type: "COURSE_COMPLETION" as CertificateType,
      title: "Certificate of Achievement in NSS Household Survey Design",
      employeeId: "emp-ananya",
      learnerName: "Ananya Sharma",
      learnerDesignation: "Junior Statistical Officer",
      departmentId: "dept-esd",
      departmentName: "Economic Statistics Division (ESD)",
      courseId: "course-nss-sampling",
      courseTitle: "National Sample Survey Sampling Methodology",
      cohortId: "cohort-1",
      cohortName: "Batch 2026-A: NSSO & National Accounts Cadre",
      trainingDuration: "35 Hours",
      completionDate: "2026-09-20",
      issuingOrganization: "Ministry of Statistics and Programme Implementation (MoSPI) / NSSTA",
      trainerId: "usr-trainer",
      trainerName: "Dr. Rajeshwar Rao",
      approverId: "usr-admin",
      approverName: "Kavita Iyer (Director General)",
      issueDate: "2026-09-22T11:30:00.000Z",
      expiryDate: "2028-09-22T11:30:00.000Z",
      status: "ISSUED" as CertificateStatus,
      templateId: "tmpl-mospi-standard",
      metadata: { grade: "First Class", finalScore: 88, attendanceRate: 90 },
      createdAt: "2026-09-21T09:00:00.000Z",
      updatedAt: "2026-09-22T11:30:00.000Z",
    },
    {
      id: "cert-103",
      certificateNumber: "STIQ-2026-006201",
      verificationReference: "STIQ-VER-2A9F-44C8-88E0",
      type: "COURSE_COMPLETION" as CertificateType,
      title: "Certificate of Competency in Advanced Sampling & Estimation",
      employeeId: "emp-soham",
      learnerName: "Soham Patel",
      learnerDesignation: "Assistant Director",
      departmentId: "dept-nad",
      departmentName: "National Accounts Division (NAD)",
      courseId: "course-sample-design",
      courseTitle: "Advanced Sampling Techniques & Estimation",
      cohortId: "cohort-1",
      cohortName: "Batch 2026-A: NSSO & National Accounts Cadre",
      trainingDuration: "40 Hours",
      completionDate: "2026-11-10",
      issuingOrganization: "Ministry of Statistics and Programme Implementation (MoSPI) / NSSTA",
      trainerId: "usr-trainer",
      trainerName: "Dr. Rajeshwar Rao",
      status: "PENDING_APPROVAL" as CertificateStatus,
      templateId: "tmpl-mospi-standard",
      metadata: { grade: "Pass", finalScore: 78, attendanceRate: 85 },
      createdAt: "2026-11-11T14:20:00.000Z",
      updatedAt: "2026-11-11T14:20:00.000Z",
    },
    {
      id: "cert-104",
      certificateNumber: "STIQ-2026-006344",
      verificationReference: "STIQ-VER-7D8E-33A1-99F5",
      type: "COURSE_COMPLETION" as CertificateType,
      title: "Certificate of Achievement in NSS Household Survey Design",
      employeeId: "emp-meera",
      learnerName: "Meera Sen",
      learnerDesignation: "Senior Statistical Officer",
      departmentId: "dept-sdrd",
      departmentName: "Survey Design and Research Division (SDRD)",
      courseId: "course-nss-sampling",
      courseTitle: "National Sample Survey Sampling Methodology",
      cohortId: "cohort-1",
      cohortName: "Batch 2026-A: NSSO & National Accounts Cadre",
      trainingDuration: "35 Hours",
      completionDate: "2026-11-12",
      issuingOrganization: "Ministry of Statistics and Programme Implementation (MoSPI) / NSSTA",
      trainerId: "usr-trainer",
      trainerName: "Dr. Rajeshwar Rao",
      status: "ELIGIBILITY_VERIFIED" as CertificateStatus,
      templateId: "tmpl-mospi-standard",
      metadata: { grade: "First Class", finalScore: 84, attendanceRate: 88 },
      createdAt: "2026-11-13T10:15:00.000Z",
      updatedAt: "2026-11-13T10:15:00.000Z",
    },
    {
      id: "cert-105",
      certificateNumber: "STIQ-2026-006411",
      verificationReference: "STIQ-VER-9E2B-11F4-66C3",
      type: "COURSE_COMPLETION" as CertificateType,
      title: "Certificate in Data Quality Assurance & Statistical Standards",
      employeeId: "emp-soham",
      learnerName: "Soham Patel",
      learnerDesignation: "Assistant Director",
      departmentId: "dept-nad",
      departmentName: "National Accounts Division (NAD)",
      courseId: "course-data-quality",
      courseTitle: "Data Quality Assurance in Official Statistics",
      cohortId: "cohort-1",
      cohortName: "Batch 2026-A: NSSO & National Accounts Cadre",
      trainingDuration: "30 Hours",
      completionDate: "2026-11-08",
      issuingOrganization: "Ministry of Statistics and Programme Implementation (MoSPI) / NSSTA",
      trainerId: "usr-trainer",
      trainerName: "Dr. Rajeshwar Rao",
      approverId: "usr-admin",
      approverName: "Kavita Iyer (Director General)",
      status: "APPROVED" as CertificateStatus,
      templateId: "tmpl-mospi-standard",
      metadata: { grade: "Pass", finalScore: 79, attendanceRate: 82 },
      createdAt: "2026-11-09T16:00:00.000Z",
      updatedAt: "2026-11-12T11:00:00.000Z",
    },
    {
      id: "cert-106",
      certificateNumber: "STIQ-2024-001092",
      verificationReference: "STIQ-VER-1B4C-66D9-33A2",
      type: "COURSE_COMPLETION" as CertificateType,
      title: "Certificate of Competency in Advanced Sampling & Estimation",
      employeeId: "emp-vikram",
      learnerName: "Vikram Rao",
      learnerDesignation: "Statistical Investigator Gr. I",
      departmentId: "dept-fod",
      departmentName: "Field Operations Division (FOD)",
      courseId: "course-sample-design",
      courseTitle: "Advanced Sampling Techniques & Estimation",
      cohortId: "cohort-1",
      cohortName: "Batch 2026-A: NSSO & National Accounts Cadre",
      trainingDuration: "40 Hours",
      completionDate: "2024-10-01",
      issuingOrganization: "Ministry of Statistics and Programme Implementation (MoSPI) / NSSTA",
      trainerId: "usr-trainer",
      trainerName: "Dr. Rajeshwar Rao",
      approverId: "usr-admin",
      approverName: "Kavita Iyer (Director General)",
      issueDate: "2024-10-05T09:00:00.000Z",
      expiryDate: "2026-10-05T09:00:00.000Z",
      status: "EXPIRED" as CertificateStatus,
      templateId: "tmpl-mospi-standard",
      metadata: { grade: "Pass", finalScore: 72, attendanceRate: 76 },
      createdAt: "2024-10-02T08:00:00.000Z",
      updatedAt: "2026-10-06T00:00:00.000Z",
    },
    {
      id: "cert-107",
      certificateNumber: "STIQ-2025-003319",
      verificationReference: "STIQ-VER-3C8A-00F1-55B9",
      type: "COURSE_COMPLETION" as CertificateType,
      title: "Certificate in SQL & Database Querying for Statistical Analysis",
      employeeId: "emp-vikram",
      learnerName: "Vikram Rao",
      learnerDesignation: "Statistical Investigator Gr. I",
      departmentId: "dept-fod",
      departmentName: "Field Operations Division (FOD)",
      courseId: "course-sql-analytics",
      courseTitle: "SQL & Database Querying for Statistical Analysis",
      cohortId: "cohort-1",
      cohortName: "Batch 2026-A: NSSO & National Accounts Cadre",
      trainingDuration: "25 Hours",
      completionDate: "2025-05-14",
      issuingOrganization: "Ministry of Statistics and Programme Implementation (MoSPI) / NSSTA",
      trainerId: "usr-trainer",
      trainerName: "Dr. Rajeshwar Rao",
      approverId: "usr-admin",
      approverName: "Kavita Iyer (Director General)",
      issueDate: "2025-05-18T10:00:00.000Z",
      status: "REVOKED" as CertificateStatus,
      statusReason: "Revoked due to integrity audit discrepancy during practical evaluation re-examination.",
      templateId: "tmpl-mospi-standard",
      metadata: { grade: "Revoked", finalScore: 0, attendanceRate: 65 },
      createdAt: "2025-05-15T09:00:00.000Z",
      updatedAt: "2025-09-10T14:30:00.000Z",
    },
  ] as Certificate[],
  certificateApprovalHistory: [
    {
      id: "cert-appr-1",
      certificateId: "cert-101",
      previousStatus: "PENDING_APPROVAL" as CertificateStatus,
      newStatus: "APPROVED" as CertificateStatus,
      changedBy: "usr-admin",
      actorName: "Kavita Iyer",
      actorRole: "ORG_ADMIN" as const,
      reason: "Verified all requirements met with distinction.",
      timestamp: "2026-10-18T09:45:00.000Z",
    },
    {
      id: "cert-appr-2",
      certificateId: "cert-101",
      previousStatus: "APPROVED" as CertificateStatus,
      newStatus: "ISSUED" as CertificateStatus,
      changedBy: "usr-trainer",
      actorName: "Dr. Rajeshwar Rao",
      actorRole: "TRAINER" as const,
      reason: "Certificate generated and released to learner portal.",
      timestamp: "2026-10-18T10:00:00.000Z",
    },
    {
      id: "cert-appr-3",
      certificateId: "cert-105",
      previousStatus: "PENDING_APPROVAL" as CertificateStatus,
      newStatus: "APPROVED" as CertificateStatus,
      changedBy: "usr-admin",
      actorName: "Kavita Iyer",
      actorRole: "ORG_ADMIN" as const,
      reason: "Approved based on practical data quality test results.",
      timestamp: "2026-11-12T11:00:00.000Z",
    },
    {
      id: "cert-appr-4",
      certificateId: "cert-107",
      previousStatus: "ISSUED" as CertificateStatus,
      newStatus: "REVOKED" as CertificateStatus,
      changedBy: "usr-admin",
      actorName: "Kavita Iyer",
      actorRole: "ORG_ADMIN" as const,
      reason: "Revoked due to integrity audit discrepancy during practical evaluation re-examination.",
      timestamp: "2025-09-10T14:30:00.000Z",
    },
  ] as CertificateApprovalLog[],
  certificateVerificationLogs: [
    {
      id: "verif-log-1",
      verificationReference: "STIQ-VER-8F3A-92E1-44B7",
      certificateId: "cert-101",
      ipAddress: "14.139.45.12",
      userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64)",
      result: "VALID" as const,
      verifiedAt: "2026-10-25T14:10:00.000Z",
    },
    {
      id: "verif-log-2",
      verificationReference: "STIQ-VER-1B4C-66D9-33A2",
      certificateId: "cert-106",
      ipAddress: "103.27.8.91",
      userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X)",
      result: "EXPIRED" as const,
      verifiedAt: "2026-10-10T09:22:00.000Z",
    },
    {
      id: "verif-log-3",
      verificationReference: "STIQ-VER-3C8A-00F1-55B9",
      certificateId: "cert-107",
      ipAddress: "182.72.68.2",
      userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64)",
      result: "REVOKED" as const,
      verifiedAt: "2026-10-01T16:45:00.000Z",
    },
  ] as CertificateVerificationLog[],
  schedules: [
    {
      id: "sch-201",
      title: "NSSTA Workshop: Modern Survey Weighting & Calibration",
      description: "Interactive session on inverse probability weighting and post-stratification using PLFS microdata.",
      eventType: "WORKSHOP" as const,
      startDate: new Date(Date.now() + 3 * 86400000).toISOString(),
      endDate: new Date(Date.now() + 3 * 86400000 + 4 * 3600000).toISOString(),
      courseId: "course-sample-design",
      targetDepartment: "Survey Design and Research Division (SDRD)",
      trainerId: "usr-trainer",
      venue: "NSSTA Greater Noida / Hall A",
      status: "SCHEDULED" as const,
      maxParticipants: 40,
    },
    {
      id: "sch-202",
      title: "Quarterly Assessment Window: SQL & Official Microdata",
      description: "Mandatory benchmark examination for all statistical investigators and analysts.",
      eventType: "ASSESSMENT_WINDOW" as const,
      startDate: new Date(Date.now() + 7 * 86400000).toISOString(),
      endDate: new Date(Date.now() + 8 * 86400000).toISOString(),
      assessmentId: "asm-sql",
      targetDepartment: "Data Quality & Assurance",
      trainerId: "usr-trainer",
      venue: "Online Standard Secure Assessment Sandbox",
      status: "SCHEDULED" as const,
      maxParticipants: 100,
    },
    {
      id: "sch-203",
      title: "Executive Seminar: System of National Accounts (SNA 2008)",
      description: "In-depth review of gross value added calculations and informal sector estimation.",
      eventType: "WEBINAR" as const,
      startDate: new Date(Date.now() + 12 * 86400000).toISOString(),
      endDate: new Date(Date.now() + 12 * 86400000 + 3 * 3600000).toISOString(),
      targetDepartment: "National Accounts Division (NAD)",
      trainerId: "usr-trainer",
      venue: "Virtual Auditorium (NIC Webcast)",
      status: "SCHEDULED" as const,
      maxParticipants: 150,
    },
    {
      id: "sch-204",
      title: "Certification Deadline: Price Index Computation (CPI/WPI)",
      description: "Final deadline for batch submission of CPI commodity basket pricing exercises.",
      eventType: "COURSE_DEADLINE" as const,
      startDate: new Date(Date.now() + 18 * 86400000).toISOString(),
      endDate: new Date(Date.now() + 18 * 86400000).toISOString(),
      courseId: "course-cpi-wpi",
      targetDepartment: "Economic Statistics Division (ESD)",
      trainerId: "usr-trainer",
      venue: "StatIQ Portal",
      status: "SCHEDULED" as const,
      maxParticipants: 50,
    },
  ] as TrainingSchedule[],
  announcements: [
    {
      id: "ann-301",
      trainerId: "usr-trainer",
      title: "New MoSPI PLFS 2024-25 Microdata Dataset Live in Training Sandbox",
      content: "The latest Periodic Labour Force Survey unit records are now indexed and available in the Microdata assignment section. Trainers may assign practice exercises on rural vs urban labour metrics.",
      targetType: "ALL" as const,
      priority: "HIGH" as const,
      createdAt: new Date(Date.now() - 2 * 86400000).toISOString(),
    },
    {
      id: "ann-302",
      trainerId: "usr-trainer",
      title: "Notice: Standard Secure Mode Enforced for All Benchmark Exams",
      content: "All upcoming assessment attempts will require Standard Secure Mode with fullscreen monitoring, tab-switch tracking, and server-authoritative answer validation.",
      targetType: "ALL" as const,
      priority: "NORMAL" as const,
      createdAt: new Date(Date.now() - 5 * 86400000).toISOString(),
    },
  ] as TrainerAnnouncement[],
  cohorts: [
    {
      id: "cohort-1",
      name: "NSS Survey Sampling & Weights Specialization Batch 2026-A",
      code: "COHORT-2026-NSS-01",
      description: "Intensive workforce cohort covering stratified multi-stage design, primary sampling units, and calibration weighting for NSS 80th Round.",
      trainingProgramme: "NSS Cadre Induction & Up-skilling",
      category: "Statistical Methodology",
      departmentId: "dept-1",
      targetRoleId: "role-so",
      level: "INTERMEDIATE" as const,
      mode: "HYBRID" as const,
      venue: "NSSTA Greater Noida / Online",
      capacity: 30,
      startDate: new Date(Date.now() - 30 * 86400000).toISOString(),
      endDate: new Date(Date.now() + 35 * 86400000).toISOString(),
      enrollmentDeadline: new Date(Date.now() - 25 * 86400000).toISOString(),
      durationWeeks: 10,
      primaryTrainerId: "usr-trainer",
      attendanceThreshold: 75,
      minPassScore: 70,
      status: "ACTIVE" as const,
      createdAt: new Date(Date.now() - 35 * 86400000).toISOString(),
      updatedAt: new Date(Date.now() - 10 * 86400000).toISOString(),
    },
    {
      id: "cohort-2",
      name: "Annual Survey of Industries & Microdata Informatics Cohort",
      code: "COHORT-2026-ASI-02",
      description: "Data processing, extraction, validation, and SQL pipeline certification for factory sector microdata.",
      trainingProgramme: "Industrial Statistics Quality Programme",
      category: "Official Microdata",
      departmentId: "dept-2",
      targetRoleId: "role-da",
      level: "ADVANCED" as const,
      mode: "ONLINE" as const,
      venue: "Virtual Lab Environment",
      capacity: 25,
      startDate: new Date(Date.now() - 14 * 86400000).toISOString(),
      endDate: new Date(Date.now() + 60 * 86400000).toISOString(),
      enrollmentDeadline: new Date(Date.now() - 10 * 86400000).toISOString(),
      durationWeeks: 12,
      primaryTrainerId: "usr-trainer",
      attendanceThreshold: 80,
      minPassScore: 75,
      status: "ACTIVE" as const,
      createdAt: new Date(Date.now() - 20 * 86400000).toISOString(),
      updatedAt: new Date(Date.now() - 5 * 86400000).toISOString(),
    },
    {
      id: "cohort-3",
      name: "National Accounts & Macroeconomic Aggregates Executive Cohort",
      code: "COHORT-2026-SNA-03",
      description: "Advanced GVA estimation, informal economy modeling, and chain volume measures for state statistical bureaus.",
      trainingProgramme: "National Accounts Capacity Building",
      category: "Economic Accounts",
      departmentId: "dept-3",
      targetRoleId: "role-sso",
      level: "EXECUTIVE" as const,
      mode: "OFFLINE" as const,
      venue: "NSSTA Campus, Greater Noida",
      capacity: 20,
      startDate: new Date(Date.now() + 20 * 86400000).toISOString(),
      endDate: new Date(Date.now() + 80 * 86400000).toISOString(),
      enrollmentDeadline: new Date(Date.now() + 15 * 86400000).toISOString(),
      durationWeeks: 8,
      primaryTrainerId: "usr-trainer",
      attendanceThreshold: 85,
      minPassScore: 75,
      status: "SCHEDULED" as const,
      createdAt: new Date(Date.now() - 10 * 86400000).toISOString(),
      updatedAt: new Date(Date.now() - 2 * 86400000).toISOString(),
    },
    {
      id: "cohort-4",
      name: "Price Indices & Basket Weighting Verification Batch",
      code: "COHORT-2026-CPI-04",
      description: "Comprehensive hands-on training on Laspeyres index formulation, urban/rural price data scrutiny, and inflation forecasting.",
      trainingProgramme: "Price Statistics Modernization",
      category: "Statistical Methodology",
      departmentId: "dept-4",
      targetRoleId: "role-so",
      level: "FOUNDATIONAL" as const,
      mode: "HYBRID" as const,
      venue: "Regional Training Center, Kolkata",
      capacity: 35,
      startDate: new Date(Date.now() - 90 * 86400000).toISOString(),
      endDate: new Date(Date.now() - 15 * 86400000).toISOString(),
      enrollmentDeadline: new Date(Date.now() - 85 * 86400000).toISOString(),
      durationWeeks: 10,
      primaryTrainerId: "usr-trainer",
      attendanceThreshold: 75,
      minPassScore: 70,
      status: "COMPLETED" as const,
      createdAt: new Date(Date.now() - 100 * 86400000).toISOString(),
      updatedAt: new Date(Date.now() - 15 * 86400000).toISOString(),
    },
  ] as Cohort[],
  cohortMembers: [
    {
      id: "cm-101",
      cohortId: "cohort-1",
      employeeId: "emp-ananya",
      enrolledAt: new Date(Date.now() - 28 * 86400000).toISOString(),
      enrolledBy: "usr-trainer",
      status: "ACTIVE" as const,
      completionPercent: 65,
      readinessScore: 71,
      attendancePercent: 92,
    },
    {
      id: "cm-102",
      cohortId: "cohort-1",
      employeeId: "emp-soham",
      enrolledAt: new Date(Date.now() - 28 * 86400000).toISOString(),
      enrolledBy: "usr-trainer",
      status: "ACTIVE" as const,
      completionPercent: 80,
      readinessScore: 82,
      attendancePercent: 95,
    },
    {
      id: "cm-103",
      cohortId: "cohort-1",
      employeeId: "emp-meera",
      enrolledAt: new Date(Date.now() - 27 * 86400000).toISOString(),
      enrolledBy: "usr-trainer",
      status: "ACTIVE" as const,
      completionPercent: 70,
      readinessScore: 75,
      attendancePercent: 88,
    },
    {
      id: "cm-201",
      cohortId: "cohort-2",
      employeeId: "emp-5",
      enrolledAt: new Date(Date.now() - 12 * 86400000).toISOString(),
      enrolledBy: "usr-trainer",
      status: "ACTIVE" as const,
      completionPercent: 45,
      readinessScore: 89,
      attendancePercent: 90,
    },
    {
      id: "cm-202",
      cohortId: "cohort-2",
      employeeId: "emp-6",
      enrolledAt: new Date(Date.now() - 12 * 86400000).toISOString(),
      enrolledBy: "usr-trainer",
      status: "ACTIVE" as const,
      completionPercent: 35,
      readinessScore: 70,
      attendancePercent: 85,
    },
    {
      id: "cm-401",
      cohortId: "cohort-4",
      employeeId: "emp-10",
      enrolledAt: new Date(Date.now() - 88 * 86400000).toISOString(),
      enrolledBy: "usr-trainer",
      status: "COMPLETED" as const,
      completionPercent: 100,
      readinessScore: 85,
      attendancePercent: 96,
      completedAt: new Date(Date.now() - 16 * 86400000).toISOString(),
    },
  ] as CohortMember[],
  cohortCourses: [
    {
      id: "cc-101",
      cohortId: "cohort-1",
      courseId: "course-sample-design",
      isMandatory: true,
      deadline: new Date(Date.now() + 20 * 86400000).toISOString(),
      assignedAt: new Date(Date.now() - 29 * 86400000).toISOString(),
      assignedBy: "usr-trainer",
    },
    {
      id: "cc-102",
      cohortId: "cohort-1",
      courseId: "course-python-microdata",
      isMandatory: false,
      deadline: new Date(Date.now() + 30 * 86400000).toISOString(),
      assignedAt: new Date(Date.now() - 29 * 86400000).toISOString(),
      assignedBy: "usr-trainer",
    },
    {
      id: "cc-201",
      cohortId: "cohort-2",
      courseId: "course-sql-microdata",
      isMandatory: true,
      deadline: new Date(Date.now() + 45 * 86400000).toISOString(),
      assignedAt: new Date(Date.now() - 13 * 86400000).toISOString(),
      assignedBy: "usr-trainer",
    },
  ] as CohortCourse[],
  cohortAssessments: [
    {
      id: "ca-101",
      cohortId: "cohort-1",
      assessmentId: "asm-sample",
      windowStart: new Date(Date.now() + 10 * 86400000).toISOString(),
      windowEnd: new Date(Date.now() + 15 * 86400000).toISOString(),
      attemptLimit: 2,
      assignedAt: new Date(Date.now() - 25 * 86400000).toISOString(),
      assignedBy: "usr-trainer",
    },
    {
      id: "ca-201",
      cohortId: "cohort-2",
      assessmentId: "asm-sql",
      windowStart: new Date(Date.now() + 25 * 86400000).toISOString(),
      windowEnd: new Date(Date.now() + 30 * 86400000).toISOString(),
      attemptLimit: 3,
      assignedAt: new Date(Date.now() - 10 * 86400000).toISOString(),
      assignedBy: "usr-trainer",
    },
  ] as CohortAssessment[],
  cohortAttendance: [
    {
      id: "att-101",
      cohortId: "cohort-1",
      sessionTitle: "Session 1: Stratified Multi-Stage Sampling Foundations",
      sessionDate: new Date(Date.now() - 20 * 86400000).toISOString(),
      employeeId: "emp-ananya",
      status: "PRESENT" as const,
      recordedBy: "usr-trainer",
      recordedAt: new Date(Date.now() - 20 * 86400000).toISOString(),
    },
    {
      id: "att-102",
      cohortId: "cohort-1",
      sessionTitle: "Session 1: Stratified Multi-Stage Sampling Foundations",
      sessionDate: new Date(Date.now() - 20 * 86400000).toISOString(),
      employeeId: "emp-soham",
      status: "PRESENT" as const,
      recordedBy: "usr-trainer",
      recordedAt: new Date(Date.now() - 20 * 86400000).toISOString(),
    },
    {
      id: "att-103",
      cohortId: "cohort-1",
      sessionTitle: "Session 2: Primary Sampling Units & Selection Probabilities",
      sessionDate: new Date(Date.now() - 12 * 86400000).toISOString(),
      employeeId: "emp-ananya",
      status: "PRESENT" as const,
      recordedBy: "usr-trainer",
      recordedAt: new Date(Date.now() - 12 * 86400000).toISOString(),
    },
    {
      id: "att-104",
      cohortId: "cohort-1",
      sessionTitle: "Session 2: Primary Sampling Units & Selection Probabilities",
      sessionDate: new Date(Date.now() - 12 * 86400000).toISOString(),
      employeeId: "emp-meera",
      status: "LATE" as const,
      recordedBy: "usr-trainer",
      recordedAt: new Date(Date.now() - 12 * 86400000).toISOString(),
    },
  ] as CohortAttendance[],
  cohortActivityLogs: [
    {
      id: "log-1",
      cohortId: "cohort-1",
      action: "COHORT_CREATED",
      details: "Cohort established by Dr. Rajeshwar Rao with capacity 30.",
      actorId: "usr-trainer",
      actorName: "Dr. Rajeshwar Rao",
      timestamp: new Date(Date.now() - 35 * 86400000).toISOString(),
    },
    {
      id: "log-2",
      cohortId: "cohort-1",
      action: "LEARNERS_ENROLLED",
      details: "Enrolled 3 statistical officers from SDRD cadre.",
      actorId: "usr-trainer",
      actorName: "Dr. Rajeshwar Rao",
      timestamp: new Date(Date.now() - 28 * 86400000).toISOString(),
    },
    {
      id: "log-3",
      cohortId: "cohort-1",
      action: "COURSE_ASSIGNED",
      details: "Assigned mandatory course 'NSS Survey Sampling Design & Weights'.",
      actorId: "usr-trainer",
      actorName: "Dr. Rajeshwar Rao",
      timestamp: new Date(Date.now() - 29 * 86400000).toISOString(),
    },
    {
      id: "log-4",
      cohortId: "cohort-2",
      action: "COHORT_CREATED",
      details: "Cohort established for factory sector microdata processing.",
      actorId: "usr-trainer",
      actorName: "Dr. Rajeshwar Rao",
      timestamp: new Date(Date.now() - 20 * 86400000).toISOString(),
    },
  ] as CohortActivityLog[],
  assignments: [
    {
      id: "asg-nss-sampling",
      title: "PLFS & NSS Stratified Multi-Stage Sampling Variance Estimation",
      code: "ASG-2026-NSS-01",
      description: "Perform real-world sampling variance calculations and bootstrap standard errors on NSS 79th/80th round microdata.",
      instructions: "1. Download the PLFS sample extract attached in resources.\n2. Implement Horvitz-Thompson or Jackknife variance estimation in Python or R.\n3. Calibrate non-response weights according to census projected totals.\n4. Document design effect (DEFF) and 95% confidence intervals for urban unemployment rates.\n5. Submit your script and analytical write-up.",
      type: "STATISTICAL_ANALYSIS" as const,
      courseId: "crs-sampling",
      competencyId: "c-sampling",
      difficulty: "medium" as const,
      estimatedMinutes: 120,
      maxMarks: 100,
      passingMarks: 60,
      startDate: new Date(Date.now() - 14 * 86400000).toISOString(),
      deadline: new Date(Date.now() + 7 * 86400000).toISOString(),
      lateSubmissionAllowed: true,
      latePenaltyPercent: 5,
      maxAttempts: 2,
      resubmissionAllowed: true,
      status: "ACTIVE" as const,
      trainerId: "usr-trainer",
      cohortId: "cohort-1",
      rubric: [
        { id: "rub-1", name: "Sampling Weights & Design Effect", description: "Correct computation of multiplier weights and stratification factors.", maxMarks: 25 },
        { id: "rub-2", name: "Variance Calculation Formula & Implementation", description: "Appropriate Horvitz-Thompson or Jackknife implementation without leakage.", maxMarks: 25 },
        { id: "rub-3", name: "Outlier Treatment & Imputation Method", description: "Methodological handling of high-value wage outliers.", maxMarks: 20 },
        { id: "rub-4", name: "Analytical Interpretation of PLFS Estimators", description: "Economic and policy significance of calculated rates.", maxMarks: 20 },
        { id: "rub-5", name: "Documentation & Code Structure", description: "Clean code, comments, and reproducible report structure.", maxMarks: 10 },
      ],
      resources: [
        { id: "res-1", assignmentId: "asg-nss-sampling", title: "PLFS Urban Subsample 2024", fileName: "plfs_urban_subsample_2024.csv", fileSize: 420000, mimeType: "text/csv" },
        { id: "res-2", assignmentId: "asg-nss-sampling", title: "NSS Variance Estimation Guidelines", fileName: "nss_sampling_guide.pdf", fileSize: 1250000, mimeType: "application/pdf" },
      ],
      createdAt: new Date(Date.now() - 15 * 86400000).toISOString(),
      updatedAt: new Date(Date.now() - 5 * 86400000).toISOString(),
    },
    {
      id: "asg-sql-microdata",
      title: "ASI Factory Microdata Extraction & Gross Value Added Pipeline",
      code: "ASG-2026-ASI-02",
      description: "Construct an end-to-end SQL query pipeline to calculate industrial output and GVA for factory sector units.",
      instructions: "1. Review the ASI schema and relational dependencies (Block A, Block E, Block J).\n2. Write SQL scripts using Common Table Expressions (CTEs) to aggregate ex-factory values.\n3. Compute intermediate inputs and net value added (NVA) at NIC 3-digit level.\n4. Include data sanity checks (e.g. negative capital stocks, gross output discrepancies).\n5. Submit your .sql script and query output summary.",
      type: "SQL_EXERCISE" as const,
      courseId: "crs-sql-os",
      competencyId: "c-sql",
      difficulty: "hard" as const,
      estimatedMinutes: 90,
      maxMarks: 100,
      passingMarks: 65,
      startDate: new Date(Date.now() - 10 * 86400000).toISOString(),
      deadline: new Date(Date.now() + 4 * 86400000).toISOString(),
      lateSubmissionAllowed: true,
      latePenaltyPercent: 10,
      maxAttempts: 2,
      resubmissionAllowed: true,
      status: "ACTIVE" as const,
      trainerId: "usr-trainer",
      cohortId: "cohort-2",
      rubric: [
        { id: "rub-sql-1", name: "Relational Query Design & Indexing", description: "Efficient JOIN conditions, partition pruning, and execution planning.", maxMarks: 25 },
        { id: "rub-sql-2", name: "Gross Value Added (GVA) Logic", description: "Accurate National Accounts formulation for industrial aggregates.", maxMarks: 30 },
        { id: "rub-sql-3", name: "Data Validation & Missing Values", description: "Robust treatment of null attributes and edge-case transactions.", maxMarks: 25 },
        { id: "rub-sql-4", name: "Code Readability & Comments", description: "Well-structured SQL formatting and descriptive CTE headers.", maxMarks: 20 },
      ],
      resources: [
        { id: "res-3", assignmentId: "asg-sql-microdata", title: "ASI Schema & Data Dictionary", fileName: "asi_factory_schema.sql", fileSize: 45000, mimeType: "text/x-sql" },
        { id: "res-4", assignmentId: "asg-sql-microdata", title: "ASI Block Sample Records", fileName: "asi_block_a_sample.csv", fileSize: 320000, mimeType: "text/csv" },
      ],
      createdAt: new Date(Date.now() - 11 * 86400000).toISOString(),
      updatedAt: new Date(Date.now() - 2 * 86400000).toISOString(),
    },
    {
      id: "asg-python-etl",
      title: "Automated Microdata Ingestion & Anonymization Engine in Python",
      code: "ASG-2026-PY-03",
      description: "Develop a reproducible Python pipeline for confidential statistical data sanitization and masking.",
      instructions: "1. Load raw enterprise survey data.\n2. Apply K-Anonymity (k=5) and L-Diversity algorithms on sensitive demographic and wage columns.\n3. Generate audit log of suppression and generalization transformations.\n4. Export sanitized dataset and validation metrics.",
      type: "PYTHON_TASK" as const,
      courseId: "crs-python-etl",
      competencyId: "c-python",
      difficulty: "medium" as const,
      estimatedMinutes: 150,
      maxMarks: 100,
      passingMarks: 60,
      startDate: new Date(Date.now() - 7 * 86400000).toISOString(),
      deadline: new Date(Date.now() + 10 * 86400000).toISOString(),
      lateSubmissionAllowed: true,
      latePenaltyPercent: 5,
      maxAttempts: 2,
      resubmissionAllowed: true,
      status: "ACTIVE" as const,
      trainerId: "usr-trainer",
      rubric: [
        { id: "rub-py-1", name: "Data Cleansing & Type Cast Integrity", description: "Proper typing and null-handling across pandas DataFrame.", maxMarks: 25 },
        { id: "rub-py-2", name: "Statistical Anonymization & K-Anonymity", description: "Correct implementation of quasi-identifier perturbation.", maxMarks: 30 },
        { id: "rub-py-3", name: "Pipeline Performance & Memory", description: "Streaming or chunked processing for large survey extracts.", maxMarks: 25 },
        { id: "rub-py-4", name: "Unit Tests & Code Style", description: "Adherence to PEP 8, modular architecture, and pytest test suite.", maxMarks: 20 },
      ],
      resources: [
        { id: "res-5", assignmentId: "asg-python-etl", title: "Synthetic Microdata Sample", fileName: "microdata_unmasked_sample.csv", fileSize: 210000, mimeType: "text/csv" },
      ],
      createdAt: new Date(Date.now() - 8 * 86400000).toISOString(),
      updatedAt: new Date(Date.now() - 3 * 86400000).toISOString(),
    },
    {
      id: "asg-viz-policy",
      title: "Executive Dashboard: State-Wise CPI Inflation & WPI Disaggregation",
      code: "ASG-2026-VIZ-04",
      description: "Design publication-ready charts and policy dashboards communicating price trends for government economic briefings.",
      instructions: "1. Ingest historical CPI (Rural/Urban/Combined) and WPI monthly index files.\n2. Create dual-axis and disaggregated item-basket heatmaps.\n3. Write a 500-word executive summary explaining headline vs core inflation divergence.",
      type: "DATA_VISUALIZATION" as const,
      courseId: "crs-viz",
      competencyId: "c-viz",
      difficulty: "medium" as const,
      estimatedMinutes: 90,
      maxMarks: 100,
      passingMarks: 50,
      startDate: new Date(Date.now() - 5 * 86400000).toISOString(),
      deadline: new Date(Date.now() + 12 * 86400000).toISOString(),
      lateSubmissionAllowed: true,
      latePenaltyPercent: 5,
      maxAttempts: 1,
      resubmissionAllowed: false,
      status: "ACTIVE" as const,
      trainerId: "usr-trainer",
      rubric: [
        { id: "rub-viz-1", name: "Visual Clarity & Chart Selection", description: "Appropriate visualization choices for time-series and state comparisons.", maxMarks: 30 },
        { id: "rub-viz-2", name: "Data Accuracy & Weighting", description: "Proper representation of base year 2012 item weights.", maxMarks: 30 },
        { id: "rub-viz-3", name: "Executive Narrative & Key Insights", description: "Clear commentary for policy makers and ministry officials.", maxMarks: 25 },
        { id: "rub-viz-4", name: "Aesthetics & Accessibility", description: "High-contrast palette, legible typography, and neat annotations.", maxMarks: 15 },
      ],
      resources: [],
      createdAt: new Date(Date.now() - 5 * 86400000).toISOString(),
      updatedAt: new Date(Date.now() - 5 * 86400000).toISOString(),
    },
    {
      id: "asg-survey-design",
      title: "Field Survey Questionnaire Design & Pilot Methodology: Services Sector",
      code: "ASG-2026-SURV-05",
      description: "Develop a structured questionnaire and sampling protocol for measuring informal services sector employment.",
      instructions: "Draft the survey schedule, skip patterns, enumerator instructions, and validation checklist for field testing.",
      type: "FIELD_SURVEY" as const,
      courseId: "crs-plfs",
      competencyId: "c-labour",
      difficulty: "hard" as const,
      estimatedMinutes: 180,
      maxMarks: 100,
      passingMarks: 60,
      startDate: new Date(Date.now() - 3 * 86400000).toISOString(),
      deadline: new Date(Date.now() + 16 * 86400000).toISOString(),
      lateSubmissionAllowed: false,
      latePenaltyPercent: 0,
      maxAttempts: 1,
      resubmissionAllowed: true,
      status: "ACTIVE" as const,
      trainerId: "usr-trainer",
      rubric: [
        { id: "rub-surv-1", name: "Concept Definition & Operationalization", description: "Clear definition of informal enterprise units.", maxMarks: 30 },
        { id: "rub-surv-2", name: "Question Framing & Skip Logic", description: "Objective, unambiguous questions with valid filter rules.", maxMarks: 30 },
        { id: "rub-surv-3", name: "Enumerator Instructions & Probing Rules", description: "Guidance notes for handling non-standard accounts.", maxMarks: 20 },
        { id: "rub-surv-4", name: "Pre-Testing & Validation Protocol", description: "Plan for pilot run and consistency check formulas.", maxMarks: 20 },
      ],
      resources: [],
      createdAt: new Date(Date.now() - 3 * 86400000).toISOString(),
      updatedAt: new Date(Date.now() - 3 * 86400000).toISOString(),
    },
    {
      id: "asg-draft-example",
      title: "R-Based Time Series Seasonal Adjustment using X-13ARIMA-SEATS",
      code: "ASG-2026-R-06",
      description: "Apply seasonal decomposition on quarterly Index of Industrial Production (IIP) data series.",
      instructions: "Decompose manufacturing sub-indices and evaluate Henderson moving averages.",
      type: "R_TASK" as const,
      competencyId: "c-sampling",
      difficulty: "hard" as const,
      estimatedMinutes: 120,
      maxMarks: 100,
      passingMarks: 70,
      startDate: new Date(Date.now() + 5 * 86400000).toISOString(),
      deadline: new Date(Date.now() + 25 * 86400000).toISOString(),
      lateSubmissionAllowed: true,
      latePenaltyPercent: 5,
      maxAttempts: 2,
      resubmissionAllowed: true,
      status: "DRAFT" as const,
      trainerId: "usr-trainer",
      rubric: [
        { id: "rub-r-1", name: "ARIMA Model Identification", description: "Correct selection of order and seasonal factors.", maxMarks: 35 },
        { id: "rub-r-2", name: "Trading-Day & Calendar Adjustments", description: "Accurate working-day effect regression.", maxMarks: 35 },
        { id: "rub-r-3", name: "Diagnostic Testing & Residuals", description: "Ljung-Box Q-stat and spectral analysis.", maxMarks: 30 },
      ],
      resources: [],
      createdAt: new Date(Date.now() - 1 * 86400000).toISOString(),
      updatedAt: new Date(Date.now() - 1 * 86400000).toISOString(),
    },
  ] as Assignment[],
  assignmentAllocations: [
    {
      id: "asg-alloc-1",
      assignmentId: "asg-nss-sampling",
      employeeId: "emp-ananya",
      cohortId: "cohort-1",
      allocatedAt: new Date(Date.now() - 14 * 86400000).toISOString(),
      allocatedBy: "usr-trainer",
      status: "EVALUATED" as const,
    },
    {
      id: "asg-alloc-2",
      assignmentId: "asg-nss-sampling",
      employeeId: "emp-priya",
      cohortId: "cohort-1",
      allocatedAt: new Date(Date.now() - 14 * 86400000).toISOString(),
      allocatedBy: "usr-trainer",
      status: "SUBMITTED" as const,
    },
    {
      id: "asg-alloc-3",
      assignmentId: "asg-nss-sampling",
      employeeId: "emp-soham",
      cohortId: "cohort-1",
      allocatedAt: new Date(Date.now() - 14 * 86400000).toISOString(),
      allocatedBy: "usr-trainer",
      status: "ASSIGNED" as const,
    },
    {
      id: "asg-alloc-4",
      assignmentId: "asg-sql-microdata",
      employeeId: "emp-amit",
      cohortId: "cohort-2",
      allocatedAt: new Date(Date.now() - 10 * 86400000).toISOString(),
      allocatedBy: "usr-trainer",
      status: "EVALUATED" as const,
    },
    {
      id: "asg-alloc-5",
      assignmentId: "asg-sql-microdata",
      employeeId: "emp-sunita",
      cohortId: "cohort-2",
      allocatedAt: new Date(Date.now() - 10 * 86400000).toISOString(),
      allocatedBy: "usr-trainer",
      status: "SUBMITTED" as const,
    },
    {
      id: "asg-alloc-6",
      assignmentId: "asg-sql-microdata",
      employeeId: "emp-vikram",
      cohortId: "cohort-2",
      allocatedAt: new Date(Date.now() - 10 * 86400000).toISOString(),
      allocatedBy: "usr-trainer",
      status: "ASSIGNED" as const,
    },
    {
      id: "asg-alloc-7",
      assignmentId: "asg-python-etl",
      employeeId: "emp-priya",
      allocatedAt: new Date(Date.now() - 7 * 86400000).toISOString(),
      allocatedBy: "usr-trainer",
      status: "EVALUATED" as const,
    },
    {
      id: "asg-alloc-8",
      assignmentId: "asg-python-etl",
      employeeId: "emp-ananya",
      allocatedAt: new Date(Date.now() - 7 * 86400000).toISOString(),
      allocatedBy: "usr-trainer",
      status: "ASSIGNED" as const,
    },
    {
      id: "asg-alloc-9",
      assignmentId: "asg-viz-policy",
      employeeId: "emp-meera",
      allocatedAt: new Date(Date.now() - 5 * 86400000).toISOString(),
      allocatedBy: "usr-trainer",
      status: "ASSIGNED" as const,
    },
  ] as AssignmentAllocation[],
  assignmentSubmissions: [
    {
      id: "sub-1",
      assignmentId: "asg-nss-sampling",
      employeeId: "emp-ananya",
      version: 1,
      comments: "Implemented Horvitz-Thompson variance estimator and bootstrap replication for PLFS urban wage data. Replaced missing wages with median imputation within NSS strata.",
      submittedAt: new Date(Date.now() - 8 * 86400000).toISOString(),
      isLate: false,
      daysLate: 0,
      status: "EVALUATED" as const,
      files: [
        { id: "sub-f-1", submissionId: "sub-1", fileName: "nss_ht_variance_pipeline.py", fileSize: 24500, mimeType: "text/x-python" },
        { id: "sub-f-2", submissionId: "sub-1", fileName: "variance_estimation_findings.pdf", fileSize: 1850000, mimeType: "application/pdf" },
      ],
      evaluatedAt: new Date(Date.now() - 5 * 86400000).toISOString(),
      evaluatedBy: "usr-trainer",
      evaluatorName: "Dr. Rajeshwar Rao",
      rubricScores: { "rub-1": 24, "rub-2": 23, "rub-3": 18, "rub-4": 15, "rub-5": 8 },
      rawScore: 88,
      penaltyApplied: 0,
      finalScore: 88,
      percentage: 88,
      passed: true,
      feedback: "Exceptional mastery of official sampling theory. The Horvitz-Thompson implementation accurately accommodates complex multi-stage sampling weights. Excellent documentation.",
      strengths: ["Rigorous treatment of PSU selection probabilities", "Vectorized Python implementation", "Comprehensive outlier diagnostics"],
      improvements: ["Include visual confidence intervals in the summary section"],
      evaluationStatus: "FINAL" as const,
    },
    {
      id: "sub-2",
      assignmentId: "asg-nss-sampling",
      employeeId: "emp-priya",
      version: 1,
      comments: "Completed variance calculations using Jackknife repeated replications on NSS round 79 data. Attached Python script and results summary table.",
      submittedAt: new Date(Date.now() - 2 * 86400000).toISOString(),
      isLate: false,
      daysLate: 0,
      status: "SUBMITTED" as const,
      files: [
        { id: "sub-f-3", submissionId: "sub-2", fileName: "nss_jackknife_variance.py", fileSize: 19800, mimeType: "text/x-python" },
        { id: "sub-f-4", submissionId: "sub-2", fileName: "jackknife_output_table.csv", fileSize: 45000, mimeType: "text/csv" },
      ],
    },
    {
      id: "sub-3",
      assignmentId: "asg-sql-microdata",
      employeeId: "emp-amit",
      version: 1,
      comments: "Constructed comprehensive CTE query pipeline to compute Gross Value Added (GVA) across 15,000 factory units in ASI Block E & J.",
      submittedAt: new Date(Date.now() - 4 * 86400000).toISOString(),
      isLate: false,
      daysLate: 0,
      status: "EVALUATED" as const,
      files: [
        { id: "sub-f-5", submissionId: "sub-3", fileName: "asi_gva_pipeline.sql", fileSize: 14200, mimeType: "text/x-sql" },
      ],
      evaluatedAt: new Date(Date.now() - 1 * 86400000).toISOString(),
      evaluatedBy: "usr-trainer",
      evaluatorName: "Dr. Rajeshwar Rao",
      rubricScores: { "rub-sql-1": 24, "rub-sql-2": 28, "rub-sql-3": 22, "rub-sql-4": 18 },
      rawScore: 92,
      penaltyApplied: 0,
      finalScore: 92,
      percentage: 92,
      passed: true,
      feedback: "Outstanding SQL pipeline. The use of window functions and clean CTE modularization ensures accurate GVA aggregation at the 3-digit NIC tier.",
      strengths: ["Optimal query execution plan with index hints", "Thorough validation of intermediate consumption"],
      improvements: ["Provide error handling for division by zero on empty factory blocks"],
      evaluationStatus: "FINAL" as const,
    },
    {
      id: "sub-4",
      assignmentId: "asg-sql-microdata",
      employeeId: "emp-sunita",
      version: 1,
      comments: "Extracted Block E and Block J tables and created analytical views for annual turnover.",
      submittedAt: new Date(Date.now() - 1 * 86400000).toISOString(),
      isLate: false,
      daysLate: 0,
      status: "SUBMITTED" as const,
      files: [
        { id: "sub-f-6", submissionId: "sub-4", fileName: "asi_turnover_analysis.sql", fileSize: 9800, mimeType: "text/x-sql" },
      ],
    },
    {
      id: "sub-5",
      assignmentId: "asg-python-etl",
      employeeId: "emp-priya",
      version: 1,
      comments: "Implemented k-anonymity algorithm with generalization hierarchies for wage bands.",
      submittedAt: new Date(Date.now() - 3 * 86400000).toISOString(),
      isLate: false,
      daysLate: 0,
      status: "EVALUATED" as const,
      files: [
        { id: "sub-f-7", submissionId: "sub-5", fileName: "anonymization_engine.py", fileSize: 22100, mimeType: "text/x-python" },
      ],
      evaluatedAt: new Date(Date.now() - 1 * 86400000).toISOString(),
      evaluatedBy: "usr-trainer",
      evaluatorName: "Dr. Rajeshwar Rao",
      rubricScores: { "rub-py-1": 20, "rub-py-2": 24, "rub-py-3": 18, "rub-py-4": 16 },
      rawScore: 78,
      penaltyApplied: 0,
      finalScore: 78,
      percentage: 78,
      passed: true,
      feedback: "Well executed privacy pipeline. Python code is modular and correctly implements generalization hierarchy.",
      strengths: ["Clean algorithm design", "Correct suppression metrics"],
      improvements: ["Optimize memory allocation for chunks larger than 500MB"],
      evaluationStatus: "FINAL" as const,
    },
  ] as AssignmentSubmission[],
  assignmentActivityLogs: [
    {
      id: "asg-log-1",
      assignmentId: "asg-nss-sampling",
      action: "ASSIGNMENT_CREATED",
      details: "Practical assignment 'PLFS & NSS Stratified Multi-Stage Sampling Variance Estimation' created.",
      actorId: "usr-trainer",
      actorName: "Dr. Rajeshwar Rao",
      timestamp: new Date(Date.now() - 15 * 86400000).toISOString(),
    },
    {
      id: "asg-log-2",
      assignmentId: "asg-nss-sampling",
      action: "ASSIGNMENT_ALLOCATED",
      details: "Allocated to Cohort 'NSS Survey Sampling & Weights Specialization Batch 2026-A' (3 officers).",
      actorId: "usr-trainer",
      actorName: "Dr. Rajeshwar Rao",
      timestamp: new Date(Date.now() - 14 * 86400000).toISOString(),
    },
    {
      id: "asg-log-3",
      assignmentId: "asg-nss-sampling",
      action: "SUBMISSION_RECEIVED",
      details: "Submission received from Ananya Sharma (v1, 2 files).",
      actorId: "usr-ananya",
      actorName: "Ananya Sharma",
      timestamp: new Date(Date.now() - 8 * 86400000).toISOString(),
    },
    {
      id: "asg-log-4",
      assignmentId: "asg-nss-sampling",
      action: "EVALUATION_FINALIZED",
      details: "Evaluated Ananya Sharma's submission: 88/100 (PASSED). Competency 'c-sampling' updated.",
      actorId: "usr-trainer",
      actorName: "Dr. Rajeshwar Rao",
      timestamp: new Date(Date.now() - 5 * 86400000).toISOString(),
    },
    {
      id: "asg-log-5",
      assignmentId: "asg-sql-microdata",
      action: "ASSIGNMENT_CREATED",
      details: "Practical exercise 'ASI Factory Microdata Extraction & Gross Value Added Pipeline' created.",
      actorId: "usr-trainer",
      actorName: "Dr. Rajeshwar Rao",
      timestamp: new Date(Date.now() - 11 * 86400000).toISOString(),
    },
  ] as AssignmentActivityLog[],

};

export const db = {
  backend: process.env.DATABASE_URL ? "mysql" : "in-process-world",
  synthetic: true as const,
  getOrganization: () => world.organization,
  listUsers: () => world.users,
  findUserByEmail: (email: string) =>
    world.users.find((user) => user.email.toLowerCase() === email.toLowerCase()),
  findUserById: (id: string) => world.users.find((user) => user.id === id),
  addUser: (user: User) => {
    world.users.push(user);
    return user;
  },
  listEmployees: () => world.employees,
  addEmployee: (emp: (typeof world.employees)[number]) => {
    world.employees.push(emp);
    return emp;
  },
  getEmployee: (id: string) => {
    const found = world.employees.find((item) => item.id === id);
    if (found) return found;
    // Fallback shim to prevent Next.js UI from triggering a force-logout when querying Postgres UUIDs
    return {
      id,
      userId: id,
      organizationId: "org1",
      name: "Authenticated Learner",
      designation: "Learner",
      departmentId: "d1",
      jobRoleId: "r1",
      targetRoleId: "r2",
      careerGoal: "Continuous Learning",
      preferredLanguage: "en",
      education: [],
      experienceYears: 0
    } as any;
  },
  resolveEmployeeForSession: (session: { id: string; email: string; employeeId?: string, name?: string }) => {
    if (session.employeeId) {
      const byId = world.employees.find((item) => item.id === session.employeeId);
      if (byId) return byId;
      const byUserAsEmployeeId = world.employees.find((item) => item.userId === session.employeeId);
      if (byUserAsEmployeeId) return byUserAsEmployeeId;
    }
    const localUser =
      world.users.find((item) => item.id === session.id) ??
      world.users.find((item) => item.email.toLowerCase() === session.email.toLowerCase());
    if (localUser?.employeeId) {
      const linked = world.employees.find((item) => item.id === localUser.employeeId);
      if (linked) return linked;
    }
    const fallback = world.employees.find((item) => item.userId === session.id);
    if (fallback) return fallback;

    // Fallback shim to prevent UI from triggering a force-logout
    return {
      id: session.employeeId || session.id,
      userId: session.id,
      organizationId: "org1",
      name: session.name || session.email.split("@")[0],
      designation: "Learner",
      departmentId: "d1",
      jobRoleId: "r1",
      targetRoleId: "r2",
      careerGoal: "Continuous Learning",
      preferredLanguage: "en",
      education: [],
      experienceYears: 0
    } as any;
  },
  updateEmployee: (id: string, patch: Partial<{ careerGoal: string; targetRoleId: string; preferredLanguage: string }>) => {
    const employee = world.employees.find((item) => item.id === id);
    if (!employee) return null;
    Object.assign(employee, patch);
    return employee;
  },
  listDepartments: () => world.departments,
  getDepartment: (id: string) => world.departments.find((item) => item.id === id),
  listRoles: () => world.jobRoles,
  getRole: (id: string) => world.jobRoles.find((item) => item.id === id),
  listCategories: () => world.categories,
  listCompetencies: () => world.competencies,
  getCompetency: (id: string) => world.competencies.find((item) => item.id === id),
  listEmployeeCompetencies: (employeeId?: string) =>
    employeeId
      ? world.employeeCompetencies.filter((item) => item.employeeId === employeeId)
      : world.employeeCompetencies,
  listRoleCompetencies: (roleId?: string) =>
    roleId
      ? world.roleCompetencies.filter((item) => item.roleId === roleId)
      : world.roleCompetencies,
  listCourses: () => world.courses.filter((c) => c.availability !== "closed"),
  addCourse: (course: (typeof world.courses)[number]) => {
    world.courses.push(course);
    return course;
  },
  getCourse: (id: string) => {
    if (!id) return undefined;
    const direct = world.courses.find((item) => item.id === id);
    if (direct) return direct;
    if (id === "course-sample-design") {
      const match = world.courses.find((c) => c.id === "crs-sampling");
      if (match) return { ...match, id: "course-sample-design", title: "Sampling Methods & Survey Design" };
    }
    if (id === "course-python-microdata") {
      const match = world.courses.find((c) => c.id === "crs-python-etl");
      if (match) return { ...match, id: "course-python-microdata", title: "Python ETL & Microdata Processing" };
    }
    if (id === "course-sql-microdata") {
      const match = world.courses.find((c) => c.id === "crs-sql-os");
      if (match) return { ...match, id: "course-sql-microdata", title: "SQL for Official Statistics & Microdata" };
    }
    return undefined;
  },
  listCourseCompetencies: () => world.courseCompetencies,
  listProgrammes: () => world.programmes,
  listEnrollments: (employeeId?: string) =>
    employeeId
      ? world.enrollments.filter((item) => item.employeeId === employeeId)
      : world.enrollments,
  addEnrollment: (enrollment: Enrollment) => {
    world.enrollments.push(enrollment);
    return enrollment;
  },
  listAssessments: () => world.assessments,
  getAssessment: (id: string) => {
    const found = world.assessments.find(
      (item) => item.id === id || item.courseId === id || `asm-${item.courseId}` === id
    );
    if (found) return found;
    const courseId = id.replace(/^asm-/, "");
    const course = world.courses.find((c) => c.id === courseId || c.id === id);
    if (course) {
      const dynamicAsm = {
        id,
        title: `${course.title} — Module Assessment`,
        competencyId: "c-sql",
        courseId: course.id,
        questionCount: 5,
        adaptive: true,
      };
      world.assessments.push(dynamicAsm);
      return dynamicAsm;
    }
    return undefined;
  },
  listQuestions: (assessmentId?: string) => {
    if (!assessmentId) return world.questions;
    const direct = world.questions.filter((item) => item.assessmentId === assessmentId);
    if (direct.length > 0) return direct;
    const asm = world.assessments.find((a) => a.id === assessmentId);
    if (asm?.courseId) {
      const byCourse = world.questions.filter((item) => item.assessmentId && item.assessmentId.includes(asm.courseId!));
      if (byCourse.length > 0) return byCourse;
    }
    return world.questions.slice(0, 5);
  },
  addQuestions: (items: Question[]) => {
    world.questions.push(...items);
  },
  updateQuestionStatus: (id: string, status: Question["status"]) => {
    const question = world.questions.find((item) => item.id === id);
    if (question) question.status = status;
    return question;
  },
  listAttempts: (employeeId?: string) =>
    employeeId
      ? extra.attempts.filter((item) => item.employeeId === employeeId)
      : extra.attempts,
  listAssessmentAttempts: (employeeId?: string) =>
    employeeId
      ? extra.attempts.filter((item) => item.employeeId === employeeId)
      : extra.attempts,
  addAttempt: (attempt: AssessmentAttempt) => {
    extra.attempts.push(attempt);
    return attempt;
  },
  upsertEmployeeCompetency: (record: EmployeeCompetency) => {
    const index = world.employeeCompetencies.findIndex(
      (item) =>
        item.employeeId === record.employeeId &&
        item.competencyId === record.competencyId,
    );
    if (index >= 0) world.employeeCompetencies[index] = record;
    else world.employeeCompetencies.push(record);
    return record;
  },
  listDocuments: () => world.documents,
  listChunks: () => world.chunks,
  addChunks: (chunks: DocumentChunk[]) => {
    world.chunks.push(...chunks);
  },
  addDocument: (doc: DocumentRecord) => {
    world.documents.push(doc);
    return doc;
  },
  saveRecommendations: (employeeId: string, recs: Recommendation[]) => {
    extra.recommendations = extra.recommendations.filter(
      (item) => !recs.some((rec) => rec.courseId === item.courseId),
    );
    extra.recommendations.push(...recs);
    return recs;
  },
  listRecommendations: () => extra.recommendations,
  addLearningPath: (path: (typeof extra.learningPaths)[number]) => {
    extra.learningPaths.push(path);
    return path;
  },
  listLearningPaths: (employeeId: string) =>
    extra.learningPaths.filter((p) => p.employeeId === employeeId),
  addNotification: (n: (typeof extra.notifications)[number]) => {
    extra.notifications.push(n);
    return n;
  },
  listNotifications: (userId: string) => extra.notifications.filter((n) => n.userId === userId),
  addAudit: (row: (typeof extra.audit)[number]) => extra.audit.push(row),
  addProgress: (row: (typeof extra.progress)[number]) => {
    if (row.idempotencyKey && extra.progress.some((p) => p.idempotencyKey === row.idempotencyKey)) {
      return extra.progress.find((p) => p.idempotencyKey === row.idempotencyKey)!;
    }
    extra.progress.push(row);
    return row;
  },
  listProgress: (employeeId: string) => extra.progress.filter((p) => p.employeeId === employeeId),
  // Notes
  addNote: (note: (typeof extra.notes)[number]) => { extra.notes.push(note); return note; },
  updateNote: (id: string, content: string) => {
    const note = extra.notes.find((n) => n.id === id);
    if (note) { note.content = content; note.updatedAt = new Date().toISOString(); }
    return note;
  },
  deleteNote: (id: string) => { const idx = extra.notes.findIndex((n) => n.id === id); if (idx >= 0) extra.notes.splice(idx, 1); },
  listNotes: (employeeId: string) => extra.notes.filter((n) => n.employeeId === employeeId),
  // Bookmarks
  addBookmark: (bm: (typeof extra.bookmarks)[number]) => { extra.bookmarks.push(bm); return bm; },
  deleteBookmark: (id: string) => { const idx = extra.bookmarks.findIndex((b) => b.id === id); if (idx >= 0) extra.bookmarks.splice(idx, 1); },
  listBookmarks: (employeeId: string) => extra.bookmarks.filter((b) => b.employeeId === employeeId),
  // Module progress
  upsertModuleProgress: (record: (typeof extra.moduleProgress)[number]) => {
    const idx = extra.moduleProgress.findIndex((m) => m.employeeId === record.employeeId && m.courseId === record.courseId && m.moduleKey === record.moduleKey);
    if (idx >= 0) extra.moduleProgress[idx] = record; else extra.moduleProgress.push(record);
    return record;
  },
  getModuleProgress: (employeeId: string, courseId: string, moduleKey: string) =>
    extra.moduleProgress.find((m) => m.employeeId === employeeId && m.courseId === courseId && m.moduleKey === moduleKey),
  listModuleProgress: (employeeId: string, courseId?: string) =>
    courseId ? extra.moduleProgress.filter((m) => m.employeeId === employeeId && m.courseId === courseId) : extra.moduleProgress.filter((m) => m.employeeId === employeeId),
  // Discussions
  addDiscussion: (d: (typeof extra.discussions)[number]) => { extra.discussions.push(d); return d; },
  listDiscussions: (courseId: string) => extra.discussions.filter((d) => d.courseId === courseId),
  // Lab executions
  addLabExecution: (exec: (typeof extra.labExecutions)[number]) => { extra.labExecutions.push(exec); return exec; },
  listLabExecutions: (employeeId: string) => extra.labExecutions.filter((e) => e.employeeId === employeeId),
  // Mark notifications read
  markNotificationRead: (id: string) => {
    const n = extra.notifications.find((n) => n.id === id);
    if (n) n.read = true;
    return n;
  },
  countUnreadNotifications: (userId: string) => extra.notifications.filter((n) => n.userId === userId && !n.read).length,
  // Interventions
  getIntervention: (id: string) => extra.interventions.find((i) => i.id === id),
  listInterventions: (employeeId?: string) =>
    employeeId ? extra.interventions.filter((i) => i.employeeId === employeeId) : extra.interventions,
  addIntervention: (itv: TrainingIntervention) => {
    extra.interventions.unshift(itv);
    return itv;
  },
  updateIntervention: (id: string, patch: Partial<TrainingIntervention>) => {
    const itv = extra.interventions.find((i) => i.id === id);
    if (itv) {
      Object.assign(itv, patch);
      itv.updatedAt = new Date().toISOString();
    }
    return itv;
  },
  deleteIntervention: (id: string) => {
    const idx = extra.interventions.findIndex((i) => i.id === id);
    if (idx >= 0) {
      extra.interventions.splice(idx, 1);
      return true;
    }
    return false;
  },
  listInterventionActivities: (interventionId?: string) =>
    interventionId
      ? extra.interventionActivities
          .filter((a) => a.interventionId === interventionId)
          .sort((a, b) => a.orderIndex - b.orderIndex)
      : extra.interventionActivities,
  getInterventionActivity: (id: string) =>
    extra.interventionActivities.find((a) => a.id === id),
  addInterventionActivity: (act: InterventionActivity) => {
    extra.interventionActivities.push(act);
    return act;
  },
  updateInterventionActivity: (id: string, patch: Partial<InterventionActivity>) => {
    const act = extra.interventionActivities.find((a) => a.id === id);
    if (act) {
      Object.assign(act, patch);
    }
    return act;
  },
  removeInterventionActivity: (id: string) => {
    const idx = extra.interventionActivities.findIndex((a) => a.id === id);
    if (idx >= 0) {
      extra.interventionActivities.splice(idx, 1);
      return true;
    }
    return false;
  },
  listInterventionActivityProgress: (interventionId?: string, employeeId?: string) => {
    let list = extra.interventionActivityProgress;
    if (interventionId) list = list.filter((p) => p.interventionId === interventionId);
    if (employeeId) list = list.filter((p) => p.employeeId === employeeId);
    return list;
  },
  upsertInterventionActivityProgress: (prog: InterventionActivityProgress) => {
    const idx = extra.interventionActivityProgress.findIndex(
      (p) => p.activityId === prog.activityId && p.employeeId === prog.employeeId
    );
    if (idx >= 0) {
      extra.interventionActivityProgress[idx] = {
        ...extra.interventionActivityProgress[idx],
        ...prog,
        lastUpdated: new Date().toISOString(),
      };
      return extra.interventionActivityProgress[idx];
    } else {
      extra.interventionActivityProgress.push(prog);
      return prog;
    }
  },
  listInterventionStatusHistory: (interventionId?: string) => {
    const list = interventionId
      ? extra.interventionStatusHistory.filter((h) => h.interventionId === interventionId)
      : extra.interventionStatusHistory;
    return list.slice().sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  },
  addInterventionStatusHistory: (log: InterventionStatusHistory) => {
    extra.interventionStatusHistory.unshift(log);
    return log;
  },
  listInterventionVerifications: (interventionId?: string) => {
    const list = interventionId
      ? extra.interventionVerifications.filter((v) => v.interventionId === interventionId)
      : extra.interventionVerifications;
    return list.slice().sort((a, b) => new Date(b.verifiedAt).getTime() - new Date(a.verifiedAt).getTime());
  },
  addInterventionVerification: (ver: InterventionVerification) => {
    extra.interventionVerifications.unshift(ver);
    return ver;
  },
  // Training Schedules & Calendar
  listSchedules: () => extra.schedules,
  addSchedule: (sch: TrainingSchedule) => {
    extra.schedules.push(sch);
    return sch;
  },
  updateSchedule: (id: string, patch: Partial<TrainingSchedule>) => {
    const sch = extra.schedules.find((s) => s.id === id);
    if (sch) {
      Object.assign(sch, patch);
    }
    return sch;
  },
  deleteSchedule: (id: string) => {
    const idx = extra.schedules.findIndex((s) => s.id === id);
    if (idx >= 0) extra.schedules.splice(idx, 1);
  },
  // Trainer Announcements
  listAnnouncements: () => extra.announcements,
  addAnnouncement: (ann: TrainerAnnouncement) => {
    extra.announcements.unshift(ann);
    return ann;
  },
  // Courses management
  updateCourse: (id: string, patch: Partial<(typeof world.courses)[number]>) => {
    const course = world.courses.find((c) => c.id === id);
    if (course) {
      Object.assign(course, patch);
    }
    return course;
  },
  // Cohorts & Batches
  listCohorts: (filter?: { status?: string; departmentId?: string; search?: string }) => {
    let list = extra.cohorts;
    if (filter?.status && filter.status !== "ALL") {
      list = list.filter((c) => c.status === filter.status);
    }
    if (filter?.departmentId && filter.departmentId !== "ALL") {
      list = list.filter((c) => c.departmentId === filter.departmentId);
    }
    if (filter?.search) {
      const q = filter.search.toLowerCase();
      list = list.filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          c.code.toLowerCase().includes(q) ||
          (c.description && c.description.toLowerCase().includes(q))
      );
    }
    return list;
  },
  getCohort: (id: string) => extra.cohorts.find((c) => c.id === id),
  getCohortByCode: (code: string) =>
    extra.cohorts.find((c) => c.code.toLowerCase() === code.toLowerCase()),
  addCohort: (cohort: Cohort) => {
    extra.cohorts.unshift(cohort);
    return cohort;
  },
  updateCohort: (id: string, patch: Partial<Cohort>) => {
    const cohort = extra.cohorts.find((c) => c.id === id);
    if (cohort) {
      Object.assign(cohort, patch, { updatedAt: new Date().toISOString() });
    }
    return cohort;
  },
  deleteCohort: (id: string) => {
    const idx = extra.cohorts.findIndex((c) => c.id === id);
    if (idx >= 0) {
      extra.cohorts.splice(idx, 1);
      return true;
    }
    return false;
  },
  listCohortMembers: (cohortId?: string) =>
    cohortId
      ? extra.cohortMembers.filter((m) => m.cohortId === cohortId)
      : extra.cohortMembers,
  addCohortMember: (member: CohortMember) => {
    const existing = extra.cohortMembers.find(
      (m) => m.cohortId === member.cohortId && m.employeeId === member.employeeId
    );
    if (existing) return existing;
    extra.cohortMembers.push(member);
    return member;
  },
  removeCohortMember: (cohortId: string, employeeId: string) => {
    const idx = extra.cohortMembers.findIndex(
      (m) => m.cohortId === cohortId && m.employeeId === employeeId
    );
    if (idx >= 0) {
      extra.cohortMembers.splice(idx, 1);
      return true;
    }
    return false;
  },
  updateCohortMember: (cohortId: string, employeeId: string, patch: Partial<CohortMember>) => {
    const member = extra.cohortMembers.find(
      (m) => m.cohortId === cohortId && m.employeeId === employeeId
    );
    if (member) {
      Object.assign(member, patch);
    }
    return member;
  },
  listCohortCourses: (cohortId?: string) =>
    cohortId
      ? extra.cohortCourses.filter((c) => c.cohortId === cohortId)
      : extra.cohortCourses,
  addCohortCourse: (cc: CohortCourse) => {
    const existing = extra.cohortCourses.find(
      (c) => c.cohortId === cc.cohortId && c.courseId === cc.courseId
    );
    if (existing) return existing;
    extra.cohortCourses.push(cc);
    return cc;
  },
  removeCohortCourse: (cohortId: string, courseId: string) => {
    const idx = extra.cohortCourses.findIndex(
      (c) => c.cohortId === cohortId && c.courseId === courseId
    );
    if (idx >= 0) {
      extra.cohortCourses.splice(idx, 1);
      return true;
    }
    return false;
  },
  listCohortAssessments: (cohortId?: string) =>
    cohortId
      ? extra.cohortAssessments.filter((a) => a.cohortId === cohortId)
      : extra.cohortAssessments,
  addCohortAssessment: (ca: CohortAssessment) => {
    const existing = extra.cohortAssessments.find(
      (a) => a.cohortId === ca.cohortId && a.assessmentId === ca.assessmentId
    );
    if (existing) return existing;
    extra.cohortAssessments.push(ca);
    return ca;
  },
  removeCohortAssessment: (cohortId: string, assessmentId: string) => {
    const idx = extra.cohortAssessments.findIndex(
      (a) => a.cohortId === cohortId && a.assessmentId === assessmentId
    );
    if (idx >= 0) {
      extra.cohortAssessments.splice(idx, 1);
      return true;
    }
    return false;
  },
  listCohortAttendance: (cohortId?: string, sessionDate?: string) => {
    let list = extra.cohortAttendance;
    if (cohortId) list = list.filter((a) => a.cohortId === cohortId);
    if (sessionDate) list = list.filter((a) => a.sessionDate.startsWith(sessionDate));
    return list;
  },
  recordCohortAttendance: (records: CohortAttendance[]) => {
    for (const rec of records) {
      const idx = extra.cohortAttendance.findIndex(
        (a) =>
          a.cohortId === rec.cohortId &&
          a.sessionTitle === rec.sessionTitle &&
          a.employeeId === rec.employeeId
      );
      if (idx >= 0) {
        extra.cohortAttendance[idx] = rec;
      } else {
        extra.cohortAttendance.push(rec);
      }
    }
    return records;
  },
  listCohortActivityLogs: (cohortId?: string) => {
    const list = cohortId
      ? extra.cohortActivityLogs.filter((l) => l.cohortId === cohortId)
      : extra.cohortActivityLogs;
    return list.slice().sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  },
  addCohortActivityLog: (log: CohortActivityLog) => {
    extra.cohortActivityLogs.unshift(log);
    return log;
  },
  // ─── Assignment Management Store Methods ─────────────────────────────────
  listAssignments: (filter?: {
    status?: string;
    type?: string;
    cohortId?: string;
    competencyId?: string;
    search?: string;
  }) => {
    let list = extra.assignments;
    if (filter?.status && filter.status !== "ALL") {
      list = list.filter((a) => a.status === filter.status);
    }
    if (filter?.type && filter.type !== "ALL") {
      list = list.filter((a) => a.type === filter.type);
    }
    if (filter?.cohortId) {
      list = list.filter((a) => a.cohortId === filter.cohortId);
    }
    if (filter?.competencyId) {
      list = list.filter((a) => a.competencyId === filter.competencyId);
    }
    if (filter?.search) {
      const q = filter.search.toLowerCase();
      list = list.filter(
        (a) =>
          a.title.toLowerCase().includes(q) ||
          a.code.toLowerCase().includes(q) ||
          a.description.toLowerCase().includes(q)
      );
    }
    return list.slice().sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  },
  getAssignment: (id: string) => extra.assignments.find((a) => a.id === id),
  addAssignment: (assignment: Assignment) => {
    extra.assignments.unshift(assignment);
    return assignment;
  },
  updateAssignment: (id: string, patch: Partial<Assignment>) => {
    const idx = extra.assignments.findIndex((a) => a.id === id);
    if (idx >= 0) {
      extra.assignments[idx] = {
        ...extra.assignments[idx],
        ...patch,
        updatedAt: new Date().toISOString(),
      };
      return extra.assignments[idx];
    }
    return undefined;
  },
  deleteAssignment: (id: string) => {
    const idx = extra.assignments.findIndex((a) => a.id === id);
    if (idx >= 0) {
      extra.assignments.splice(idx, 1);
      return true;
    }
    return false;
  },
  listAssignmentAllocations: (assignmentId?: string, employeeId?: string) => {
    let list = extra.assignmentAllocations;
    if (assignmentId) list = list.filter((a) => a.assignmentId === assignmentId);
    if (employeeId) list = list.filter((a) => a.employeeId === employeeId);
    return list;
  },
  addAssignmentAllocation: (alloc: AssignmentAllocation) => {
    const existing = extra.assignmentAllocations.find(
      (a) => a.assignmentId === alloc.assignmentId && a.employeeId === alloc.employeeId
    );
    if (existing) return existing;
    extra.assignmentAllocations.push(alloc);
    return alloc;
  },
  updateAssignmentAllocationStatus: (assignmentId: string, employeeId: string, status: AssignmentAllocation["status"]) => {
    const alloc = extra.assignmentAllocations.find(
      (a) => a.assignmentId === assignmentId && a.employeeId === employeeId
    );
    if (alloc) {
      alloc.status = status;
      return alloc;
    }
    return undefined;
  },
  listAssignmentSubmissions: (assignmentId?: string, employeeId?: string) => {
    let list = extra.assignmentSubmissions;
    if (assignmentId) list = list.filter((s) => s.assignmentId === assignmentId);
    if (employeeId) list = list.filter((s) => s.employeeId === employeeId);
    return list.slice().sort((a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime());
  },
  getAssignmentSubmission: (id: string) => extra.assignmentSubmissions.find((s) => s.id === id),
  addAssignmentSubmission: (sub: AssignmentSubmission) => {
    extra.assignmentSubmissions.unshift(sub);
    return sub;
  },
  updateAssignmentSubmission: (id: string, patch: Partial<AssignmentSubmission>) => {
    const idx = extra.assignmentSubmissions.findIndex((s) => s.id === id);
    if (idx >= 0) {
      extra.assignmentSubmissions[idx] = {
        ...extra.assignmentSubmissions[idx],
        ...patch,
      };
      return extra.assignmentSubmissions[idx];
    }
    return undefined;
  },
  listAssignmentActivityLogs: (assignmentId?: string) => {
    let list = extra.assignmentActivityLogs;
    if (assignmentId) list = list.filter((l) => l.assignmentId === assignmentId);
    return list.slice().sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  },
  addAssignmentActivityLog: (log: AssignmentActivityLog) => {
    extra.assignmentActivityLogs.unshift(log);
    return log;
  },
  // ─── Attendance Management (Prompt 5) ──────────────────────────────────────
  listTrainingSessions: (cohortId?: string) => {
    let list = extra.trainingSessions;
    if (cohortId && cohortId !== "ALL") {
      list = list.filter((s) => s.cohortId === cohortId);
    }
    return list.slice().sort((a, b) => new Date(b.sessionDate).getTime() - new Date(a.sessionDate).getTime());
  },
  getTrainingSession: (id: string) => extra.trainingSessions.find((s) => s.id === id),
  addTrainingSession: (sess: TrainingSession) => {
    extra.trainingSessions.unshift(sess);
    return sess;
  },
  updateTrainingSession: (id: string, patch: Partial<TrainingSession>) => {
    const idx = extra.trainingSessions.findIndex((s) => s.id === id);
    if (idx >= 0) {
      extra.trainingSessions[idx] = {
        ...extra.trainingSessions[idx],
        ...patch,
        updatedAt: new Date().toISOString(),
      };
      return extra.trainingSessions[idx];
    }
    return undefined;
  },
  deleteTrainingSession: (id: string) => {
    const idx = extra.trainingSessions.findIndex((s) => s.id === id);
    if (idx >= 0) {
      extra.trainingSessions.splice(idx, 1);
      return true;
    }
    return false;
  },

  listSessionAttendance: (sessionId?: string, employeeId?: string) => {
    let list = extra.sessionAttendance;
    if (sessionId) list = list.filter((a) => a.sessionId === sessionId);
    if (employeeId) list = list.filter((a) => a.employeeId === employeeId);
    return list;
  },
  getSessionAttendanceRecord: (sessionId: string, employeeId: string) => {
    return extra.sessionAttendance.find(
      (a) => a.sessionId === sessionId && a.employeeId === employeeId
    );
  },
  recordSessionAttendance: (records: SessionAttendanceRecord[]) => {
    for (const rec of records) {
      const idx = extra.sessionAttendance.findIndex(
        (a) => a.sessionId === rec.sessionId && a.employeeId === rec.employeeId
      );
      if (idx >= 0) {
        extra.sessionAttendance[idx] = {
          ...extra.sessionAttendance[idx],
          ...rec,
          updatedAt: new Date().toISOString(),
        };
      } else {
        extra.sessionAttendance.push(rec);
      }
    }
    return records;
  },
  updateSessionAttendanceRecord: (id: string, patch: Partial<SessionAttendanceRecord>) => {
    const idx = extra.sessionAttendance.findIndex((a) => a.id === id);
    if (idx >= 0) {
      extra.sessionAttendance[idx] = {
        ...extra.sessionAttendance[idx],
        ...patch,
        updatedAt: new Date().toISOString(),
      };
      return extra.sessionAttendance[idx];
    }
    return undefined;
  },

  listAttendanceCorrections: (filters?: { sessionId?: string; employeeId?: string; status?: CorrectionStatus }) => {
    let list = extra.attendanceCorrectionRequests;
    if (filters?.sessionId) list = list.filter((c) => c.sessionId === filters.sessionId);
    if (filters?.employeeId) list = list.filter((c) => c.employeeId === filters.employeeId);
    if (filters?.status && (filters.status as string) !== "ALL") list = list.filter((c) => c.status === filters.status);
    return list.slice().sort((a, b) => new Date(b.requestDate).getTime() - new Date(a.requestDate).getTime());
  },
  getAttendanceCorrection: (id: string) => extra.attendanceCorrectionRequests.find((c) => c.id === id),
  addAttendanceCorrection: (corr: AttendanceCorrectionRequest) => {
    extra.attendanceCorrectionRequests.unshift(corr);
    return corr;
  },
  updateAttendanceCorrection: (id: string, patch: Partial<AttendanceCorrectionRequest>) => {
    const idx = extra.attendanceCorrectionRequests.findIndex((c) => c.id === id);
    if (idx >= 0) {
      extra.attendanceCorrectionRequests[idx] = {
        ...extra.attendanceCorrectionRequests[idx],
        ...patch,
      };
      return extra.attendanceCorrectionRequests[idx];
    }
    return undefined;
  },

  listAttendanceHistory: (sessionId?: string, employeeId?: string) => {
    let list = extra.attendanceStatusHistory;
    if (sessionId) list = list.filter((h) => h.sessionId === sessionId);
    if (employeeId) list = list.filter((h) => h.employeeId === employeeId);
    return list.slice().sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  },
  addAttendanceHistory: (hist: AttendanceStatusHistory) => {
    extra.attendanceStatusHistory.unshift(hist);
    return hist;
  },

  getAttendancePolicy: (id?: string) => {
    if (id) return extra.attendancePolicies.find((p) => p.id === id);
    return extra.attendancePolicies.find((p) => p.isDefault) || extra.attendancePolicies[0];
  },
  updateAttendancePolicy: (id: string, patch: Partial<AttendancePolicy>) => {
    const idx = extra.attendancePolicies.findIndex((p) => p.id === id);
    if (idx >= 0) {
      extra.attendancePolicies[idx] = {
        ...extra.attendancePolicies[idx],
        ...patch,
      };
      return extra.attendancePolicies[idx];
    }
    return undefined;
  },
  // Certification & Compliance Methods
  listCertificates: (filters?: {
    employeeId?: string;
    courseId?: string;
    cohortId?: string;
    status?: CertificateStatus | "ALL";
    type?: CertificateType;
    search?: string;
  }) => {
    let list = extra.certificates;
    if (filters?.employeeId) list = list.filter((c) => c.employeeId === filters.employeeId);
    if (filters?.courseId) list = list.filter((c) => c.courseId === filters.courseId);
    if (filters?.cohortId) list = list.filter((c) => c.cohortId === filters.cohortId);
    if (filters?.status && filters.status !== "ALL") list = list.filter((c) => c.status === filters.status);
    if (filters?.type) list = list.filter((c) => c.type === filters.type);
    if (filters?.search) {
      const q = filters.search.toLowerCase();
      list = list.filter(
        (c) =>
          c.title.toLowerCase().includes(q) ||
          c.learnerName.toLowerCase().includes(q) ||
          c.certificateNumber.toLowerCase().includes(q) ||
          c.verificationReference.toLowerCase().includes(q) ||
          (c.courseTitle && c.courseTitle.toLowerCase().includes(q))
      );
    }
    return list.slice().sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  },
  getCertificate: (id: string) => extra.certificates.find((c) => c.id === id),
  getCertificateByReference: (reference: string) =>
    extra.certificates.find(
      (c) =>
        c.verificationReference.toLowerCase() === reference.trim().toLowerCase() ||
        c.certificateNumber.toLowerCase() === reference.trim().toLowerCase()
    ),
  addCertificate: (cert: Certificate) => {
    extra.certificates.unshift(cert);
    return cert;
  },
  updateCertificate: (id: string, patch: Partial<Certificate>) => {
    const idx = extra.certificates.findIndex((c) => c.id === id);
    if (idx >= 0) {
      extra.certificates[idx] = {
        ...extra.certificates[idx],
        ...patch,
        updatedAt: new Date().toISOString(),
      };
      return extra.certificates[idx];
    }
    return undefined;
  },
  deleteCertificate: (id: string) => {
    const idx = extra.certificates.findIndex((c) => c.id === id);
    if (idx >= 0) {
      const removed = extra.certificates.splice(idx, 1);
      return removed[0];
    }
    return undefined;
  },

  listCertificateTemplates: () => extra.certificateTemplates,
  getCertificateTemplate: (id: string) =>
    extra.certificateTemplates.find((t) => t.id === id) || extra.certificateTemplates[0],

  listCertificateEligibilityRules: () => extra.certificateEligibilityRules,
  getCertificateEligibilityRule: (filters?: { programmeId?: string; courseId?: string; cohortId?: string }) => {
    if (filters?.courseId) {
      const match = extra.certificateEligibilityRules.find((r) => r.courseId === filters.courseId);
      if (match) return match;
    }
    if (filters?.cohortId) {
      const match = extra.certificateEligibilityRules.find((r) => r.cohortId === filters.cohortId);
      if (match) return match;
    }
    if (filters?.programmeId) {
      const match = extra.certificateEligibilityRules.find((r) => r.programmeId === filters.programmeId);
      if (match) return match;
    }
    return (
      extra.certificateEligibilityRules.find((r) => r.isDefault) ||
      extra.certificateEligibilityRules[0]
    );
  },
  addCertificateEligibilityRule: (rule: CertificateEligibilityRule) => {
    extra.certificateEligibilityRules.unshift(rule);
    return rule;
  },
  updateCertificateEligibilityRule: (id: string, patch: Partial<CertificateEligibilityRule>) => {
    const idx = extra.certificateEligibilityRules.findIndex((r) => r.id === id);
    if (idx >= 0) {
      extra.certificateEligibilityRules[idx] = {
        ...extra.certificateEligibilityRules[idx],
        ...patch,
        updatedAt: new Date().toISOString(),
      };
      return extra.certificateEligibilityRules[idx];
    }
    return undefined;
  },

  listCertificateApprovalHistory: (certificateId?: string) => {
    let list = extra.certificateApprovalHistory;
    if (certificateId) list = list.filter((h) => h.certificateId === certificateId);
    return list.slice().sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  },
  addCertificateApprovalHistory: (log: CertificateApprovalLog) => {
    extra.certificateApprovalHistory.unshift(log);
    return log;
  },

  listCertificateVerificationLogs: (reference?: string, certificateId?: string) => {
    let list = extra.certificateVerificationLogs;
    if (reference) list = list.filter((l) => l.verificationReference.toLowerCase() === reference.toLowerCase());
    if (certificateId) list = list.filter((l) => l.certificateId === certificateId);
    return list.slice().sort((a, b) => new Date(b.verifiedAt).getTime() - new Date(a.verifiedAt).getTime());
  },
  addCertificateVerificationLog: (log: CertificateVerificationLog) => {
    extra.certificateVerificationLogs.unshift(log);
    return log;
  },

  authenticate: (email: string, password: string): User | undefined => {
    const user = world.users.find((item) => item.email.toLowerCase() === email.toLowerCase());
    if (!user) return undefined;
    const ok = verifyPassword(password, user.password);
    return ok ? user : undefined;
  },
};
