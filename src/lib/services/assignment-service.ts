import { db } from "@/db/store";
import type {
  Assignment,
  AssignmentAllocation,
  AssignmentSubmission,
  AssignmentActivityLog,
  AssignmentType,
  AssignmentStatus,
  RubricCriterion,
  Difficulty,
  EmployeeCompetency,
} from "@/types/domain";

// ─── Interfaces & DTOs ──────────────────────────────────────────────────────

export interface AssignmentDashboardSummary {
  totalAssignments: number;
  publishedAssignments: number;
  draftAssignments: number;
  completedAssignments: number;
  totalAllocations: number;
  totalSubmissions: number;
  pendingEvaluations: number;
  completedEvaluations: number;
  averageScore: number;
  onTimeRate: number;
  typeBreakdown: Record<AssignmentType, number>;
  statusBreakdown: Record<AssignmentStatus, number>;
}

export interface EnrichedAssignmentListItem extends Assignment {
  competencyName: string;
  courseTitle?: string;
  cohortName?: string;
  allocatedCount: number;
  submittedCount: number;
  evaluatedCount: number;
  pendingCount: number;
  averageScore?: number;
}

export interface AssignmentDetailAnalytics {
  assignment: Assignment;
  competencyName: string;
  courseTitle?: string;
  cohortName?: string;
  stats: {
    allocatedCount: number;
    submittedCount: number;
    evaluatedCount: number;
    pendingCount: number;
    overdueCount: number;
    passCount: number;
    failCount: number;
    averageScore: number;
  };
  allocatedLearners: Array<{
    allocationId: string;
    employeeId: string;
    name: string;
    designation: string;
    department: string;
    status: AssignmentAllocation["status"];
    allocatedAt: string;
    submissionCount: number;
    latestSubmission?: AssignmentSubmission;
  }>;
  submissions: Array<
    AssignmentSubmission & {
      learnerName: string;
      learnerDesignation: string;
      learnerDepartment: string;
    }
  >;
  activityLogs: AssignmentActivityLog[];
}

export interface CreateAssignmentInput {
  title: string;
  code?: string;
  description?: string;
  instructions: string;
  type: AssignmentType;
  courseId?: string;
  competencyId: string;
  difficulty?: Difficulty;
  estimatedMinutes?: number;
  maxMarks?: number;
  passingMarks?: number;
  startDate: string;
  deadline: string;
  lateSubmissionAllowed?: boolean;
  latePenaltyPercent?: number;
  maxAttempts?: number;
  resubmissionAllowed?: boolean;
  status?: AssignmentStatus;
  trainerId: string;
  cohortId?: string;
  rubric: Array<{
    name: string;
    description: string;
    maxMarks: number;
  }>;
  resources?: Array<{
    title: string;
    fileName: string;
    fileSize: number;
    mimeType: string;
    fileUrl?: string;
  }>;
  targetLearnerIds?: string[];
}

export interface SubmitAssignmentInput {
  assignmentId: string;
  employeeId: string;
  comments: string;
  files: Array<{
    fileName: string;
    fileSize: number;
    mimeType: string;
    fileData?: string;
  }>;
}

export interface EvaluateSubmissionInput {
  submissionId: string;
  trainerId: string;
  trainerName?: string;
  rubricScores: Record<string, number>;
  feedback: string;
  strengths?: string[];
  improvements?: string[];
  isDraft?: boolean;
  requestResubmission?: boolean;
}

// ─── Service Methods ────────────────────────────────────────────────────────

/**
 * Computes high-level KPI summary cards for Trainer Assignment Dashboard.
 */
export function getAssignmentsDashboardSummary(trainerId?: string): AssignmentDashboardSummary {
  const allAssignments = db.listAssignments();
  const assignments = trainerId
    ? allAssignments.filter((a) => a.trainerId === trainerId)
    : allAssignments;

  const assignmentIds = new Set(assignments.map((a) => a.id));
  const allocations = db
    .listAssignmentAllocations()
    .filter((al) => assignmentIds.has(al.assignmentId));
  const submissions = db
    .listAssignmentSubmissions()
    .filter((s) => assignmentIds.has(s.assignmentId));

  const published = assignments.filter((a) => a.status === "ACTIVE" || a.status === "PUBLISHED").length;
  const draft = assignments.filter((a) => a.status === "DRAFT").length;
  const completed = assignments.filter((a) => a.status === "COMPLETED").length;

  const pendingEvaluations = submissions.filter(
    (s) => s.status === "SUBMITTED" || s.status === "UNDER_REVIEW"
  ).length;
  const evaluatedSubmissions = submissions.filter((s) => s.status === "EVALUATED");
  const completedEvaluations = evaluatedSubmissions.length;

  const totalScoreSum = evaluatedSubmissions.reduce(
    (sum, s) => sum + (s.percentage ?? 0),
    0
  );
  const averageScore =
    completedEvaluations > 0 ? Math.round(totalScoreSum / completedEvaluations) : 0;

  const onTimeCount = submissions.filter((s) => !s.isLate).length;
  const onTimeRate =
    submissions.length > 0 ? Math.round((onTimeCount / submissions.length) * 100) : 100;

  const typeBreakdown: Record<AssignmentType, number> = {
    PRACTICAL_EXERCISE: 0,
    STATISTICAL_ANALYSIS: 0,
    PYTHON_TASK: 0,
    R_TASK: 0,
    SQL_EXERCISE: 0,
    DATA_VISUALIZATION: 0,
    CASE_STUDY: 0,
    RESEARCH_ASSIGNMENT: 0,
    DOCUMENT_BASED: 0,
    FIELD_SURVEY: 0,
  };
  for (const a of assignments) {
    if (typeBreakdown[a.type] !== undefined) {
      typeBreakdown[a.type]++;
    }
  }

  const statusBreakdown: Record<AssignmentStatus, number> = {
    DRAFT: draft,
    PUBLISHED: assignments.filter((a) => a.status === "PUBLISHED").length,
    ACTIVE: assignments.filter((a) => a.status === "ACTIVE").length,
    COMPLETED: completed,
    ARCHIVED: assignments.filter((a) => a.status === "ARCHIVED").length,
  };

  return {
    totalAssignments: assignments.length,
    publishedAssignments: published,
    draftAssignments: draft,
    completedAssignments: completed,
    totalAllocations: allocations.length,
    totalSubmissions: submissions.length,
    pendingEvaluations,
    completedEvaluations,
    averageScore,
    onTimeRate,
    typeBreakdown,
    statusBreakdown,
  };
}

/**
 * Returns filtered and enriched assignment list for Trainer Table view.
 */
export function getEnrichedAssignmentsList(filter?: {
  status?: string;
  type?: string;
  cohortId?: string;
  competencyId?: string;
  search?: string;
  trainerId?: string;
}): EnrichedAssignmentListItem[] {
  let list = db.listAssignments(filter);
  if (filter?.trainerId) {
    list = list.filter((a) => a.trainerId === filter.trainerId);
  }

  const allAllocations = db.listAssignmentAllocations();
  const allSubmissions = db.listAssignmentSubmissions();

  return list.map((a) => {
    const comp = db.getCompetency(a.competencyId);
    const course = a.courseId ? db.getCourse(a.courseId) : undefined;
    const cohort = a.cohortId ? db.getCohort(a.cohortId) : undefined;

    const allocations = allAllocations.filter((al) => al.assignmentId === a.id);
    const submissions = allSubmissions.filter((s) => s.assignmentId === a.id);
    const evaluated = submissions.filter((s) => s.status === "EVALUATED");
    const pending = submissions.filter(
      (s) => s.status === "SUBMITTED" || s.status === "UNDER_REVIEW"
    );

    const avgScore =
      evaluated.length > 0
        ? Math.round(
            evaluated.reduce((sum, s) => sum + (s.percentage ?? 0), 0) / evaluated.length
          )
        : undefined;

    return {
      ...a,
      competencyName: comp?.name ?? a.competencyId,
      courseTitle: course?.title,
      cohortName: cohort?.name,
      allocatedCount: allocations.length,
      submittedCount: submissions.length,
      evaluatedCount: evaluated.length,
      pendingCount: pending.length,
      averageScore: avgScore,
    };
  });
}

/**
 * Retrieves deep detail, learners list, submissions, and metrics for a specific assignment.
 */
export function getAssignmentDetailAnalytics(
  assignmentId: string
): AssignmentDetailAnalytics | null {
  const assignment = db.getAssignment(assignmentId);
  if (!assignment) return null;

  const comp = db.getCompetency(assignment.competencyId);
  const course = assignment.courseId ? db.getCourse(assignment.courseId) : undefined;
  const cohort = assignment.cohortId ? db.getCohort(assignment.cohortId) : undefined;

  const allocations = db.listAssignmentAllocations(assignmentId);
  const submissions = db.listAssignmentSubmissions(assignmentId);
  const activityLogs = db.listAssignmentActivityLogs(assignmentId);

  const evaluated = submissions.filter((s) => s.status === "EVALUATED");
  const pending = submissions.filter(
    (s) => s.status === "SUBMITTED" || s.status === "UNDER_REVIEW"
  );
  const passed = evaluated.filter((s) => s.passed);
  const failed = evaluated.filter((s) => s.passed === false);

  const now = new Date();
  const deadlineDate = new Date(assignment.deadline);
  const overdueCount = allocations.filter((al) => {
    const hasSubmitted = submissions.some((s) => s.employeeId === al.employeeId);
    return !hasSubmitted && now > deadlineDate;
  }).length;

  const avgScore =
    evaluated.length > 0
      ? Math.round(
          evaluated.reduce((sum, s) => sum + (s.percentage ?? 0), 0) / evaluated.length
        )
      : 0;

  // Enrich allocated learners
  const allocatedLearners = allocations.map((al) => {
    const emp = db.getEmployee(al.employeeId);
    const empSubmissions = submissions.filter((s) => s.employeeId === al.employeeId);
    const latestSubmission = empSubmissions[0]; // sorted latest first

    return {
      allocationId: al.id,
      employeeId: al.employeeId,
      name: emp?.name ?? al.employeeId,
      designation: emp?.designation ?? "Statistical Officer",
      department: emp?.departmentId ?? "Official Statistics",
      status: al.status,
      allocatedAt: al.allocatedAt,
      submissionCount: empSubmissions.length,
      latestSubmission,
    };
  });

  // Enrich submissions
  const enrichedSubmissions = submissions.map((s) => {
    const emp = db.getEmployee(s.employeeId);
    return {
      ...s,
      learnerName: emp?.name ?? s.employeeId,
      learnerDesignation: emp?.designation ?? "Statistical Officer",
      learnerDepartment: emp?.departmentId ?? "Official Statistics",
    };
  });

  return {
    assignment,
    competencyName: comp?.name ?? assignment.competencyId,
    courseTitle: course?.title,
    cohortName: cohort?.name,
    stats: {
      allocatedCount: allocations.length,
      submittedCount: submissions.length,
      evaluatedCount: evaluated.length,
      pendingCount: pending.length,
      overdueCount,
      passCount: passed.length,
      failCount: failed.length,
      averageScore: avgScore,
    },
    allocatedLearners,
    submissions: enrichedSubmissions,
    activityLogs,
  };
}

/**
 * Validates and creates a new Assignment with rubrics, starter resources, and optional allocation.
 */
export function createNewAssignment(input: CreateAssignmentInput): Assignment {
  if (!input.title || input.title.trim().length === 0) {
    throw new Error("Assignment title is required");
  }
  if (!input.instructions || input.instructions.trim().length === 0) {
    throw new Error("Assignment instructions are required");
  }
  if (!input.competencyId) {
    throw new Error("Target competency is required");
  }

  const maxMarks = input.maxMarks ?? 100;
  const passingMarks = input.passingMarks ?? 50;
  if (passingMarks > maxMarks) {
    throw new Error("Passing marks cannot exceed maximum marks");
  }

  if (new Date(input.deadline) <= new Date(input.startDate)) {
    throw new Error("Submission deadline must be after the start date");
  }

  if (!input.rubric || input.rubric.length === 0) {
    throw new Error("At least one rubric criterion is required");
  }

  // Format code
  const code =
    input.code?.trim() ||
    `ASG-${new Date().getFullYear()}-${input.type.slice(0, 3)}-${Math.floor(
      100 + Math.random() * 900
    )}`;

  const assignmentId = `asg-${Date.now()}`;
  const now = new Date().toISOString();

  // Map rubrics with IDs
  const rubric: RubricCriterion[] = input.rubric.map((r, idx) => ({
    id: `rub-${Date.now()}-${idx}`,
    name: r.name,
    description: r.description,
    maxMarks: r.maxMarks,
  }));

  // Map resources with IDs
  const resources = (input.resources || []).map((res, idx) => ({
    id: `res-${Date.now()}-${idx}`,
    assignmentId,
    title: res.title,
    fileName: res.fileName,
    fileSize: res.fileSize,
    mimeType: res.mimeType,
    fileUrl: res.fileUrl || `/api/documents/download/${res.fileName}`,
  }));

  const assignment: Assignment = {
    id: assignmentId,
    title: input.title.trim(),
    code,
    description: input.description?.trim() || "",
    instructions: input.instructions.trim(),
    type: input.type,
    courseId: input.courseId,
    competencyId: input.competencyId,
    difficulty: input.difficulty || "medium",
    estimatedMinutes: input.estimatedMinutes || 60,
    maxMarks,
    passingMarks,
    startDate: input.startDate,
    deadline: input.deadline,
    lateSubmissionAllowed: input.lateSubmissionAllowed ?? true,
    latePenaltyPercent: input.latePenaltyPercent ?? 5,
    maxAttempts: input.maxAttempts || 2,
    resubmissionAllowed: input.resubmissionAllowed ?? true,
    status: input.status || "ACTIVE",
    trainerId: input.trainerId,
    cohortId: input.cohortId,
    rubric,
    resources,
    createdAt: now,
    updatedAt: now,
  };

  db.addAssignment(assignment);

  // Log activity
  db.addAssignmentActivityLog({
    id: `asg-log-${Date.now()}`,
    assignmentId,
    action: "ASSIGNMENT_CREATED",
    details: `Assignment "${assignment.title}" (${assignment.code}) created by trainer.`,
    actorId: input.trainerId,
    actorName: "Trainer",
    timestamp: now,
  });

  // Allocate immediately if target learners or cohort provided
  const targetLearners = new Set<string>();
  if (input.targetLearnerIds && input.targetLearnerIds.length > 0) {
    input.targetLearnerIds.forEach((id) => targetLearners.add(id));
  }
  if (input.cohortId) {
    const cohortMembers = db.listCohortMembers(input.cohortId);
    cohortMembers.forEach((m) => targetLearners.add(m.employeeId));
  }

  if (targetLearners.size > 0) {
    allocateAssignmentBatch(
      assignmentId,
      Array.from(targetLearners),
      input.cohortId,
      input.trainerId
    );
  }

  return assignment;
}

/**
 * Allocates an assignment to specific learners or a cohort.
 */
export function allocateAssignmentBatch(
  assignmentId: string,
  employeeIds: string[],
  cohortId?: string,
  allocatedBy: string = "usr-trainer"
): { allocatedCount: number; assignment: Assignment } {
  const assignment = db.getAssignment(assignmentId);
  if (!assignment) {
    throw new Error("Assignment not found");
  }

  const now = new Date().toISOString();
  let allocatedCount = 0;

  for (const empId of employeeIds) {
    const existing = db.listAssignmentAllocations(assignmentId, empId);
    if (existing.length === 0) {
      db.addAssignmentAllocation({
        id: `asg-alloc-${Date.now()}-${allocatedCount}`,
        assignmentId,
        employeeId: empId,
        cohortId,
        allocatedAt: now,
        allocatedBy,
        status: "ASSIGNED",
      });
      allocatedCount++;

      // Dispatch learner notification
      const emp = db.getEmployee(empId);
      const recipientUserId = emp?.userId || empId;
      db.addNotification({
        id: `notif-${Date.now()}-${allocatedCount}`,
        userId: recipientUserId,
        type: "ASSIGNMENT_ALLOCATED",
        title: `New Assignment: ${assignment.title}`,
        body: `You have been allocated a practical assignment "${assignment.title}". Deadline: ${new Date(
          assignment.deadline
        ).toLocaleDateString()}.`,
        read: false,
        createdAt: now,
      });
    }
  }

  db.addAssignmentActivityLog({
    id: `asg-log-${Date.now()}`,
    assignmentId,
    action: "ASSIGNMENT_ALLOCATED",
    details: `Allocated to ${allocatedCount} officer(s).`,
    actorId: allocatedBy,
    actorName: "Trainer",
    timestamp: now,
  });

  return { allocatedCount, assignment };
}

/**
 * Handles learner submission of practical work with file attachments and versioning.
 */
export function submitAssignmentWork(input: SubmitAssignmentInput): AssignmentSubmission {
  const assignment = db.getAssignment(input.assignmentId);
  if (!assignment) {
    throw new Error("Assignment not found");
  }
  if (assignment.status === "ARCHIVED" || assignment.status === "DRAFT") {
    throw new Error("Assignment is not currently accepting submissions");
  }

  const existingSubmissions = db.listAssignmentSubmissions(
    input.assignmentId,
    input.employeeId
  );

  const version = existingSubmissions.length + 1;
  if (version > assignment.maxAttempts) {
    throw new Error(
      `Maximum submission attempts (${assignment.maxAttempts}) reached for this assignment`
    );
  }

  // Check deadline & late rules
  const now = new Date();
  const deadline = new Date(assignment.deadline);
  let isLate = false;
  let daysLate = 0;

  if (now > deadline) {
    isLate = true;
    daysLate = Math.max(1, Math.ceil((now.getTime() - deadline.getTime()) / (1000 * 3600 * 24)));
    if (!assignment.lateSubmissionAllowed) {
      throw new Error("The submission deadline has passed and late submissions are not permitted");
    }
  }

  const submissionId = `sub-${Date.now()}`;
  const submissionFiles = (input.files || []).map((f, idx) => ({
    id: `sf-${Date.now()}-${idx}`,
    submissionId,
    fileName: f.fileName,
    fileSize: f.fileSize,
    mimeType: f.mimeType,
    fileData: f.fileData,
  }));

  const submission: AssignmentSubmission = {
    id: submissionId,
    assignmentId: input.assignmentId,
    employeeId: input.employeeId,
    version,
    comments: input.comments,
    submittedAt: now.toISOString(),
    isLate,
    daysLate,
    status: "SUBMITTED",
    files: submissionFiles,
  };

  db.addAssignmentSubmission(submission);
  db.updateAssignmentAllocationStatus(input.assignmentId, input.employeeId, "SUBMITTED");

  const emp = db.getEmployee(input.employeeId);
  const empName = emp?.name || input.employeeId;

  // Log activity
  db.addAssignmentActivityLog({
    id: `asg-log-${Date.now()}`,
    assignmentId: input.assignmentId,
    action: "SUBMISSION_RECEIVED",
    details: `Submission (v${version}) received from ${empName} (${submissionFiles.length} file(s)).`,
    actorId: emp?.userId || input.employeeId,
    actorName: empName,
    timestamp: now.toISOString(),
  });

  // Notify trainer
  db.addNotification({
    id: `notif-${Date.now()}`,
    userId: assignment.trainerId,
    type: "ASSIGNMENT_SUBMISSION",
    title: `Submission Received: ${assignment.title}`,
    body: `${empName} has submitted version ${version} of "${assignment.title}".`,
    read: false,
    createdAt: now.toISOString(),
  });

  return submission;
}

/**
 * Evaluates a learner's submission with rubric scoring, qualitative feedback,
 * and DIRECTLY UPDATES the learner's official competency score upon finalization.
 */
export function evaluateAssignmentSubmission(
  input: EvaluateSubmissionInput
): AssignmentSubmission {
  const submission = db.getAssignmentSubmission(input.submissionId);
  if (!submission) {
    throw new Error("Submission not found");
  }

  const assignment = db.getAssignment(submission.assignmentId);
  if (!assignment) {
    throw new Error("Assignment not found");
  }

  const now = new Date().toISOString();

  // If requesting resubmission
  if (input.requestResubmission) {
    const updated = db.updateAssignmentSubmission(submission.id, {
      status: "NEEDS_RESUBMISSION",
      feedback: input.feedback,
      evaluatedAt: now,
      evaluatedBy: input.trainerId,
      evaluatorName: input.trainerName || "Trainer",
      evaluationStatus: "DRAFT",
    });

    db.updateAssignmentAllocationStatus(
      submission.assignmentId,
      submission.employeeId,
      "IN_PROGRESS"
    );

    const emp = db.getEmployee(submission.employeeId);
    if (emp?.userId) {
      db.addNotification({
        id: `notif-${Date.now()}`,
        userId: emp.userId,
        type: "RESUBMISSION_REQUESTED",
        title: `Resubmission Requested: ${assignment.title}`,
        body: `Your trainer has requested a resubmission for "${assignment.title}". Feedback: ${input.feedback}`,
        read: false,
        createdAt: now,
      });
    }

    return updated!;
  }

  // Calculate raw score from rubrics
  let rawScore = 0;
  for (const criterion of assignment.rubric) {
    const marks = input.rubricScores[criterion.id] ?? 0;
    rawScore += Math.min(criterion.maxMarks, Math.max(0, marks));
  }

  // Late penalty calculation
  let penaltyApplied = 0;
  if (submission.isLate && assignment.latePenaltyPercent > 0) {
    const totalPenaltyPercent = Math.min(100, assignment.latePenaltyPercent * submission.daysLate);
    penaltyApplied = Math.round((rawScore * totalPenaltyPercent) / 100);
  }

  const finalScore = Math.max(0, rawScore - penaltyApplied);
  const percentage = Math.round((finalScore / assignment.maxMarks) * 100);
  const passed = finalScore >= assignment.passingMarks;

  const isDraft = input.isDraft ?? false;
  const status: AssignmentSubmission["status"] = isDraft ? "UNDER_REVIEW" : "EVALUATED";
  const evaluationStatus = isDraft ? "DRAFT" : "FINAL";

  const updated = db.updateAssignmentSubmission(submission.id, {
    status,
    evaluatedAt: now,
    evaluatedBy: input.trainerId,
    evaluatorName: input.trainerName || "Dr. Rajeshwar Rao",
    rubricScores: input.rubricScores,
    rawScore,
    penaltyApplied,
    finalScore,
    percentage,
    passed,
    feedback: input.feedback,
    strengths: input.strengths || [],
    improvements: input.improvements || [],
    evaluationStatus,
  });

  // ─── CRITICAL COMPETENCY ENGINE INTEGRATION ─────────────────────────────
  if (!isDraft) {
    db.updateAssignmentAllocationStatus(
      submission.assignmentId,
      submission.employeeId,
      "EVALUATED"
    );

    const existingCompetencies = db.listEmployeeCompetencies(submission.employeeId);
    const existingComp = existingCompetencies.find(
      (c) => c.competencyId === assignment.competencyId
    );

    // Practical evaluation provides direct evidence
    // Blend with previous score (60% weight to practical evaluation, 40% to existing)
    const prevScore = existingComp?.score ?? 0;
    const newCompetencyScore =
      prevScore > 0 ? Math.round(prevScore * 0.4 + percentage * 0.6) : percentage;

    const competencyRecord: EmployeeCompetency = {
      employeeId: submission.employeeId,
      competencyId: assignment.competencyId,
      score: Math.min(100, Math.max(0, newCompetencyScore)),
      targetLevel: existingComp?.targetLevel ?? 75,
      confidence: 0.92, // High confidence for verified trainer practical rubric evaluation
      lastAssessedAt: now,
      evidenceSource: "trainer_evaluation",
      previousScore: prevScore,
    };

    db.upsertEmployeeCompetency(competencyRecord);

    // Check and complete any related training interventions
    const interventions = db.listInterventions(submission.employeeId);
    const matchingIntervention = interventions.find(
      (i) => i.competencyId === assignment.competencyId && i.status !== "COMPLETED"
    );
    if (matchingIntervention) {
      db.updateIntervention(matchingIntervention.id, {
        status: "COMPLETED",
        finalScore: percentage,
      });
    }

    const emp = db.getEmployee(submission.employeeId);
    const comp = db.getCompetency(assignment.competencyId);
    const compName = comp?.name || "Official Competency";

    // Dispatched learner notification
    const recipientUserId = emp?.userId || submission.employeeId;
    db.addNotification({
      id: `notif-${Date.now()}`,
      userId: recipientUserId,
      type: "ASSIGNMENT_EVALUATED",
      title: `Assignment Evaluated: ${assignment.title}`,
      body: `You scored ${finalScore}/${assignment.maxMarks} (${percentage}%). Result: ${
        passed ? "PASSED" : "NEEDS IMPROVEMENT"
      }. Your competency rating in ${compName} has been updated to ${newCompetencyScore}%.`,
      read: false,
      createdAt: now,
    });

    // Log activity
    db.addAssignmentActivityLog({
      id: `asg-log-${Date.now()}`,
      assignmentId: assignment.id,
      action: "EVALUATION_FINALIZED",
      details: `Evaluated ${emp?.name || submission.employeeId}'s submission: ${finalScore}/${
        assignment.maxMarks
      } (${passed ? "PASSED" : "FAILED"}). Competency '${assignment.competencyId}' updated.`,
      actorId: input.trainerId,
      actorName: input.trainerName || "Trainer",
      timestamp: now,
    });
  }

  return updated!;
}

/**
 * Returns all assignments allocated to a specific learner with status, submissions, and feedback.
 */
export function getLearnerAssignments(employeeId: string) {
  const allocations = db.listAssignmentAllocations(undefined, employeeId);
  const now = new Date();

  return allocations
    .map((al) => {
      const assignment = db.getAssignment(al.assignmentId);
      if (!assignment || assignment.status === "DRAFT" || assignment.status === "ARCHIVED") {
        return null;
      }

      const comp = db.getCompetency(assignment.competencyId);
      const course = assignment.courseId ? db.getCourse(assignment.courseId) : undefined;
      const submissions = db.listAssignmentSubmissions(assignment.id, employeeId);
      const latestSubmission = submissions[0];

      const deadline = new Date(assignment.deadline);
      const isPastDeadline = now > deadline;
      const hoursRemaining = Math.max(
        0,
        Math.round((deadline.getTime() - now.getTime()) / (1000 * 3600))
      );

      return {
        allocationId: al.id,
        assignment,
        competencyName: comp?.name ?? assignment.competencyId,
        courseTitle: course?.title,
        status: al.status,
        allocatedAt: al.allocatedAt,
        submissionsCount: submissions.length,
        maxAttempts: assignment.maxAttempts,
        canSubmit:
          (submissions.length < assignment.maxAttempts ||
            latestSubmission?.status === "NEEDS_RESUBMISSION") &&
          (!isPastDeadline || assignment.lateSubmissionAllowed),
        isPastDeadline,
        hoursRemaining,
        latestSubmission,
      };
    })
    .filter(Boolean);
}
