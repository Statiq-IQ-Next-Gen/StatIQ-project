export type Role =
  | "SUPER_ADMIN"
  | "ORG_ADMIN"
  | "TRAINER"
  | "CONTENT_MANAGER"
  | "LEARNER";

export type ProficiencyLevel =
  | "Beginner"
  | "Basic"
  | "Intermediate"
  | "Advanced"
  | "Expert";

export type CourseProvider = "internal" | "igot" | "nssta" | "tpac";

export type DeliveryMode = "online" | "blended" | "in-person";

export type EvidenceSource =
  | "assessment"
  | "certification"
  | "course_completion"
  | "trainer_evaluation"
  | "self_assessment"
  | "verified_work";

export type Difficulty = "easy" | "medium" | "hard";

export interface Organization {
  id: string;
  name: string;
  code: string;
  synthetic: true;
}

export interface Department {
  id: string;
  organizationId: string;
  name: string;
  code: string;
}

export interface User {
  id: string;
  email: string;
  password: string;
  role: Role;
  employeeId?: string;
  name: string;
}

export interface Employee {
  id: string;
  userId: string;
  organizationId: string;
  departmentId: string;
  jobRoleId: string;
  targetRoleId: string;
  name: string;
  designation: string;
  education: string;
  experienceYears: number;
  preferredLanguage: string;
  careerGoal: string;
}

export interface JobRole {
  id: string;
  name: string;
  family: string;
  description: string;
  departmentId?: string;
}

export interface CompetencyCategory {
  id: string;
  name: string;
  description: string;
}

export interface Competency {
  id: string;
  categoryId: string;
  name: string;
  description: string;
  measurementMethod: string;
  defaultTargetLevel: number;
  emerging?: boolean;
}

export interface EmployeeCompetency {
  employeeId: string;
  competencyId: string;
  score: number;
  targetLevel: number;
  confidence: number;
  lastAssessedAt: string;
  evidenceSource: EvidenceSource;
  previousScore?: number;
}

export interface RoleCompetency {
  roleId: string;
  competencyId: string;
  requiredScore: number;
  weight: number;
  organizationalPriority: number;
}

export interface Course {
  id: string;
  title: string;
  description: string;
  provider: CourseProvider;
  externalId?: string;
  durationHours: number;
  difficulty: Difficulty;
  language: string;
  deliveryMode: DeliveryMode;
  sourceUrl?: string;
  qualityScore: number;
  availability: "open" | "scheduled" | "closed";
}

export interface CourseCompetency {
  courseId: string;
  competencyId: string;
  coverage: number;
}

export interface TrainingProgramme {
  id: string;
  title: string;
  description: string;
  provider: "nssta" | "tpac";
  topic: string;
  targetDesignation: string;
  durationDays: number;
  deliveryMode: DeliveryMode;
  sourceUrl: string;
  year: number;
}

export interface Enrollment {
  id: string;
  employeeId: string;
  courseId: string;
  status: "enrolled" | "in_progress" | "completed";
  progressPercent: number;
  learningHours: number;
  enrolledAt: string;
  completedAt?: string;
}

export interface Assessment {
  id: string;
  title: string;
  competencyId: string;
  courseId?: string;
  questionCount: number;
  adaptive: boolean;
}

export interface Question {
  id: string;
  assessmentId?: string;
  competencyId: string;
  difficulty: Difficulty;
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  sourceDocumentId?: string;
  status: "draft" | "review" | "published";
}

export interface AssessmentAttempt {
  id: string;
  assessmentId: string;
  employeeId: string;
  score: number;
  scorePercent?: number;
  passed?: boolean;
  timeSpentSeconds?: number;
  startedAt?: string;
  submittedAt?: string;
  createdAt?: string;
}

export interface DocumentRecord {
  id: string;
  title: string;
  courseId?: string;
  mimeType: string;
  status: "uploaded" | "indexed" | "failed";
  excerpt: string;
}

export interface DocumentChunk {
  id: string;
  documentId: string;
  index: number;
  text: string;
  competencyId?: string;
}

export interface Recommendation {
  courseId: string;
  /** Sunbird batchId — required for real enrollment (courseId + batchId together) */
  batchId?: string;
  /** Sunbird courseId (do_* prefix) when from iGOT, same as courseId for internal */
  sunbirdCourseId?: string;
  score: number;
  gapCoverage: number;
  roleRelevance: number;
  explanation: {
    why: string;
    gapIds: string[];
    targetRoleId: string;
    effortHours: number;
  };
}

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  role: Role;
  employeeId?: string;
}

export type InterventionStatus =
  | "PLANNED"
  | "APPROVED"
  | "ACTIVE"
  | "ASSIGNED"
  | "STARTED"
  | "IN_PROGRESS"
  | "LEARNING_IN_PROGRESS"
  | "ASSESSMENT_PENDING"
  | "VERIFICATION_PENDING"
  | "COMPLETED"
  | "NEEDS_REMEDIATION"
  | "CLOSED"
  | "ON_HOLD"
  | "OVERDUE"
  | "CANCELLED";

export type InterventionPriority = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";

export type InterventionCategory =
  | "SKILL_GAP_REMEDIATION"
  | "PRACTICAL_TRAINING"
  | "STATISTICAL_METHODOLOGY"
  | "TECHNICAL_SKILLS"
  | "DATA_QUALITY"
  | "MICRODATA_ANALYSIS"
  | "ASSESSMENT_RECOVERY"
  | "ROLE_READINESS"
  | "PROFESSIONAL_DEVELOPMENT"
  | "CUSTOMIZED_PROGRAMME";

export type InterventionActivityType =
  | "COURSE"
  | "MODULE"
  | "ASSIGNMENT"
  | "ASSESSMENT"
  | "PRACTICAL"
  | "MICRODATA"
  | "TRAINER_SESSION"
  | "EXTERNAL_RESOURCE";

export type InterventionActivityStatus =
  | "NOT_STARTED"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "OVERDUE"
  | "FAILED"
  | "AWAITING_REVIEW";

export type VerificationOutcome =
  | "SUCCESSFULLY_REMEDIATED"
  | "PARTIALLY_IMPROVED"
  | "FURTHER_TRAINING_REQUIRED";

export interface InterventionActivity {
  id: string;
  interventionId: string;
  title: string;
  description?: string;
  type: InterventionActivityType;
  targetId?: string;
  targetTitle?: string;
  instructions?: string;
  orderIndex: number;
  durationMinutes: number;
  deadline?: string;
  dueDate?: string;
  isMandatory: boolean;
  isRequired?: boolean;
  expectedScore?: number;
  passingScore?: number;
  minPassScore?: number;
  weight?: number;
  externalUrl?: string;
  status?: InterventionActivityStatus;
  score?: number;
  completedAt?: string;
}

export interface InterventionActivityProgress {
  id: string;
  interventionId: string;
  activityId: string;
  employeeId: string;
  status: InterventionActivityStatus;
  score?: number;
  scoreAchieved?: number;
  progressPercent?: number;
  completedAt?: string;
  notes?: string;
  evidenceNotes?: string;
  evidenceUrl?: string;
  submissionUrl?: string;
  lastUpdated: string;
}

export interface InterventionStatusHistory {
  id: string;
  interventionId: string;
  previousStatus: InterventionStatus;
  newStatus: InterventionStatus;
  changedBy: string;
  actorName: string;
  timestamp: string;
  reason?: string;
  comments?: string;
}

export interface InterventionVerification {
  id: string;
  interventionId: string;
  employeeId: string;
  trainerId: string;
  trainerName: string;
  baselineScore: number;
  postScore: number;
  competencyGain: number;
  initialGap: number;
  remainingGap: number;
  gapReductionPercent: number;
  outcome: VerificationOutcome;
  evaluatorComments: string;
  evidenceSummary?: string;
  verifiedAt: string;
}

export interface TrainingIntervention {
  id: string;
  title?: string;
  description?: string;
  objective?: string;
  expectedOutcome?: string;
  category?: InterventionCategory;
  priority?: InterventionPriority;
  trainerId: string;
  trainerName?: string;
  employeeId: string;
  learnerName?: string;
  competencyId: string;
  competencyName?: string;
  courseId?: string;
  assessmentId?: string;
  assignmentId?: string;
  cohortId?: string;
  departmentId?: string;
  status: InterventionStatus;
  startDate?: string;
  deadline?: string;
  targetCompletionDate?: string;
  instructions?: string;
  initialScore?: number;
  baselineScore?: number;
  requiredScore?: number;
  initialGap?: number;
  targetScore?: number;
  finalScore?: number;
  remainingGap?: number;
  competencyGain?: number;
  gapReductionPercent?: number;
  progressPercent?: number;
  activitiesCount?: number;
  completedActivitiesCount?: number;
  verificationOutcome?: VerificationOutcome;
  verificationNotes?: string;
  verifiedAt?: string;
  verifiedBy?: string;
  assignedAt: string;
  completedAt?: string;
  closedAt?: string;
  createdAt?: string;
  updatedAt?: string;
}

export type ScheduleEventType =
  | "WORKSHOP"
  | "WEBINAR"
  | "COURSE_DEADLINE"
  | "ASSESSMENT_WINDOW"
  | "CERTIFICATION_EXAM"
  | "COURSE_MODULE";

export interface TrainingSchedule {
  id: string;
  title: string;
  description?: string;
  eventType: ScheduleEventType;
  startDate: string;
  endDate: string;
  courseId?: string;
  assessmentId?: string;
  targetDepartment?: string;
  trainerId?: string;
  venue?: string;
  status: "SCHEDULED" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED";
  maxParticipants?: number;
  cohortId?: string;
  createdAt?: string;
}

export interface TrainerAnnouncement {
  id: string;
  trainerId: string;
  title: string;
  content: string;
  targetType: "ALL" | "DEPARTMENT" | "INDIVIDUAL";
  targetDepartment?: string;
  targetEmployeeId?: string;
  priority: "NORMAL" | "HIGH" | "URGENT";
  createdAt: string;
}

export type CohortStatus =
  | "DRAFT"
  | "SCHEDULED"
  | "ENROLLMENT_OPEN"
  | "ACTIVE"
  | "COMPLETED"
  | "ARCHIVED"
  | "CANCELLED";

export type TrainingMode =
  | "OFFLINE"
  | "ONLINE"
  | "HYBRID"
  | "CLASSROOM"
  | "WORKSHOP"
  | "PRACTICAL_LAB"
  | "IN_PERSON"
  | "VIRTUAL"
  | "FIELD_PRACTICUM";
export type TrainingLevel = "FOUNDATIONAL" | "INTERMEDIATE" | "ADVANCED" | "EXECUTIVE";

export interface Cohort {
  id: string;
  name: string;
  code: string;
  description?: string;
  trainingProgramme?: string;
  category?: string;
  departmentId?: string;
  targetRoleId?: string;
  level: TrainingLevel;
  mode: TrainingMode;
  venue: string;
  capacity: number;
  startDate: string;
  endDate: string;
  enrollmentDeadline?: string;
  durationWeeks: number;
  primaryTrainerId: string;
  supportingTrainerIds?: string[];
  attendanceThreshold: number;
  minPassScore: number;
  status: CohortStatus;
  metadata?: Record<string, any>;
  createdAt: string;
  updatedAt: string;
}

export interface CohortMember {
  id: string;
  cohortId: string;
  employeeId: string;
  enrolledAt: string;
  enrolledBy: string;
  status: "ACTIVE" | "COMPLETED" | "WITHDRAWN" | "SUSPENDED";
  completionPercent: number;
  readinessScore: number;
  attendancePercent: number;
  completedAt?: string;
}

export interface CohortCourse {
  id: string;
  cohortId: string;
  courseId: string;
  isMandatory: boolean;
  deadline?: string;
  assignedAt: string;
  assignedBy: string;
}

export interface CohortAssessment {
  id: string;
  cohortId: string;
  assessmentId: string;
  windowStart?: string;
  windowEnd?: string;
  attemptLimit: number;
  assignedAt: string;
  assignedBy: string;
}

export interface CohortAttendance {
  id: string;
  cohortId: string;
  scheduleId?: string;
  sessionId?: string;
  sessionTitle: string;
  sessionDate: string;
  employeeId: string;
  status: "PRESENT" | "ABSENT" | "LATE" | "EXCUSED" | "HALF_DAY" | "NOT_MARKED";
  recordedBy: string;
  recordedAt: string;
}

// ─── Attendance Management System (Prompt 5) ────────────────────────────────

export type AttendanceStatus =
  | "PRESENT"
  | "ABSENT"
  | "LATE"
  | "EXCUSED"
  | "HALF_DAY"
  | "NOT_MARKED";

export type AttendanceDateFilter =
  | "TODAY"
  | "THIS_WEEK"
  | "THIS_MONTH"
  | "LAST_30_DAYS"
  | "CURRENT_QUARTER"
  | "CUSTOM"
  | "ALL";

export type SessionRegisterStatus =
  | "DRAFT"
  | "SUBMITTED"
  | "FINALIZED"
  | "CANCELLED";

export type CorrectionStatus =
  | "PENDING_REVIEW"
  | "APPROVED"
  | "REJECTED";

export type AttendanceRiskCategory =
  | "EXCELLENT"
  | "GOOD"
  | "NEEDS_ATTENTION"
  | "CRITICAL";

export interface TrainingSession {
  id: string;
  title: string;
  description?: string;
  cohortId: string;
  cohortName?: string;
  courseId?: string;
  courseTitle?: string;
  trainerId: string;
  trainerName?: string;
  sessionDate: string;
  startTime: string;
  endTime: string;
  venue: string;
  trainingMode: TrainingMode;
  maxParticipants?: number;
  registeredCount?: number;
  presentCount?: number;
  absentCount?: number;
  lateCount?: number;
  excusedCount?: number;
  halfDayCount?: number;
  attendanceRate?: number;
  registerStatus: SessionRegisterStatus;
  scheduleId?: string;
  submittedAt?: string;
  submittedBy?: string;
  createdAt: string;
  updatedAt: string;
}

export interface SessionAttendanceRecord {
  id: string;
  sessionId: string;
  cohortId: string;
  employeeId: string;
  learnerName?: string;
  learnerDesignation?: string;
  departmentId?: string;
  departmentName?: string;
  status: AttendanceStatus;
  checkInTime?: string;
  checkOutTime?: string;
  trainerRemarks?: string;
  markedBy: string;
  markedByName?: string;
  isFinalized: boolean;
  recordedAt: string;
  updatedAt: string;
}

export interface AttendanceCorrectionRequest {
  id: string;
  sessionId: string;
  sessionTitle?: string;
  sessionDate?: string;
  cohortId?: string;
  cohortName?: string;
  employeeId: string;
  learnerName?: string;
  learnerDesignation?: string;
  existingStatus: AttendanceStatus;
  currentStatus?: AttendanceStatus;
  requestedStatus: AttendanceStatus;
  reason: string;
  supportingRemarks?: string;
  requestedBy: string;
  requestedByName: string;
  requestedByRole: Role;
  requestDate: string;
  status: CorrectionStatus;
  reviewedBy?: string;
  reviewedByName?: string;
  reviewedAt?: string;
  reviewerNotes?: string;
}

export interface AttendanceStatusHistory {
  id: string;
  attendanceId: string;
  sessionId: string;
  employeeId: string;
  previousStatus: AttendanceStatus;
  newStatus: AttendanceStatus;
  changedBy: string;
  actorName: string;
  timestamp: string;
  reason?: string;
}

export interface AttendancePolicy {
  id: string;
  name: string;
  presentCredit: number;
  absentCredit: number;
  lateCredit: number;
  halfDayCredit: number;
  excusedCountsInDenominator: boolean;
  excellentThreshold: number;
  goodThreshold: number;
  needsAttentionThreshold: number;
  criticalThreshold: number;
  minimumThresholdPercent?: number;
  warningThresholdPercent?: number;
  isDefault: boolean;
}

export interface AttendanceRiskAlert {
  employeeId: string;
  learnerName: string;
  learnerDesignation: string;
  departmentName: string;
  cohortId: string;
  cohortName: string;
  totalEligibleSessions: number;
  attendedSessions: number;
  absentCount: number;
  lateCount: number;
  excusedCount: number;
  attendanceRate: number;
  riskCategory: AttendanceRiskCategory;
  consecutiveAbsences: number;
  lastAttendedSessionDate?: string;
  hasActiveIntervention?: boolean;
  suggestedAction: string;
}

export interface CohortActivityLog {
  id: string;
  cohortId: string;
  action: string;
  details: string;
  actorId: string;
  actorName: string;
  timestamp: string;
}

// ─── Assignments & Practical Evaluations ────────────────────────────────────

export type AssignmentType =
  | "PRACTICAL_EXERCISE"
  | "STATISTICAL_ANALYSIS"
  | "PYTHON_TASK"
  | "R_TASK"
  | "SQL_EXERCISE"
  | "DATA_VISUALIZATION"
  | "CASE_STUDY"
  | "RESEARCH_ASSIGNMENT"
  | "DOCUMENT_BASED"
  | "FIELD_SURVEY";

export type AssignmentStatus =
  | "DRAFT"
  | "PUBLISHED"
  | "ACTIVE"
  | "COMPLETED"
  | "ARCHIVED";

export type AssignmentSubmissionStatus =
  | "SUBMITTED"
  | "UNDER_REVIEW"
  | "EVALUATED"
  | "NEEDS_RESUBMISSION";

export interface RubricCriterion {
  id: string;
  name: string;
  description: string;
  maxMarks: number;
  weight?: number;
}

export interface AssignmentResource {
  id: string;
  assignmentId: string;
  title: string;
  fileName: string;
  fileSize: number;
  mimeType: string;
  fileUrl?: string;
}

export interface AssignmentAllocation {
  id: string;
  assignmentId: string;
  employeeId: string;
  cohortId?: string;
  allocatedAt: string;
  allocatedBy: string;
  status: "ASSIGNED" | "IN_PROGRESS" | "SUBMITTED" | "EVALUATED" | "OVERDUE";
}

export interface SubmissionFile {
  id: string;
  submissionId: string;
  fileName: string;
  fileSize: number;
  mimeType: string;
  fileData?: string;
}

export interface AssignmentSubmission {
  id: string;
  assignmentId: string;
  employeeId: string;
  version: number;
  comments: string;
  submittedAt: string;
  isLate: boolean;
  daysLate: number;
  status: AssignmentSubmissionStatus;
  files: SubmissionFile[];
  evaluatedAt?: string;
  evaluatedBy?: string;
  evaluatorName?: string;
  rubricScores?: Record<string, number>;
  rawScore?: number;
  penaltyApplied?: number;
  finalScore?: number;
  percentage?: number;
  passed?: boolean;
  feedback?: string;
  strengths?: string[];
  improvements?: string[];
  evaluationStatus?: "DRAFT" | "FINAL";
}

export interface Assignment {
  id: string;
  title: string;
  code: string;
  description: string;
  instructions: string;
  type: AssignmentType;
  courseId?: string;
  competencyId: string;
  difficulty: Difficulty;
  estimatedMinutes: number;
  maxMarks: number;
  passingMarks: number;
  startDate: string;
  deadline: string;
  lateSubmissionAllowed: boolean;
  latePenaltyPercent: number;
  maxAttempts: number;
  resubmissionAllowed: boolean;
  status: AssignmentStatus;
  trainerId: string;
  cohortId?: string;
  rubric: RubricCriterion[];
  resources: AssignmentResource[];
  createdAt: string;
  updatedAt: string;
}

export interface AssignmentActivityLog {
  id: string;
  assignmentId: string;
  action: string;
  details: string;
  actorId: string;
  actorName: string;
  timestamp: string;
}

// ─── Certification & Compliance Management (Prompt 6) ──────────────────────

export type CertificateType =
  | "COURSE_COMPLETION"
  | "PROGRAMME_COMPLETION"
  | "COHORT_COMPLETION"
  | "SPECIAL_ACHIEVEMENT";

export type CertificateStatus =
  | "DRAFT"
  | "ELIGIBILITY_VERIFIED"
  | "PENDING_APPROVAL"
  | "APPROVED"
  | "ISSUED"
  | "REJECTED"
  | "REQUIRES_CORRECTION"
  | "REVOKED"
  | "EXPIRED";

export type EligibilityStatus =
  | "ELIGIBLE"
  | "NOT_ELIGIBLE"
  | "PENDING_VERIFICATION";

export type ComplianceCategory =
  | "COMPLIANT"
  | "NEEDS_ATTENTION"
  | "CRITICAL_NON_COMPLIANCE";

export interface Certificate {
  id: string;
  certificateNumber: string;
  verificationReference: string;
  type: CertificateType;
  title: string;
  employeeId: string;
  learnerName: string;
  learnerDesignation?: string;
  departmentId?: string;
  departmentName?: string;
  courseId?: string;
  courseTitle?: string;
  programmeId?: string;
  programmeTitle?: string;
  cohortId?: string;
  cohortName?: string;
  trainingDuration?: string;
  completionDate: string;
  issuingOrganization: string;
  trainerId: string;
  trainerName: string;
  approverId?: string;
  approverName?: string;
  issueDate?: string;
  expiryDate?: string;
  status: CertificateStatus;
  statusReason?: string;
  templateId: string;
  metadata?: Record<string, any>;
  createdAt: string;
  updatedAt: string;
}

export interface CertificateTemplate {
  id: string;
  name: string;
  type: CertificateType;
  layout: "STANDARD" | "EXECUTIVE" | "HONOURS";
  primaryColor: string;
  secondaryColor: string;
  signatureTitle: string;
  isDefault: boolean;
  createdAt: string;
}

export interface CertificateEligibilityRule {
  id: string;
  name: string;
  programmeId?: string;
  courseId?: string;
  cohortId?: string;
  minAttendancePercent: number;
  minAssessmentScore: number;
  requireAllAssignmentsCompleted: boolean;
  minPracticalScore?: number;
  requireInterventionResolved: boolean;
  requireTrainerApproval: boolean;
  validityMonths?: number;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface EligibilityVerificationResult {
  employeeId: string;
  employeeName: string;
  learnerName?: string;
  courseId?: string;
  courseTitle?: string;
  cohortId?: string;
  cohortName?: string;
  status: EligibilityStatus;
  courseCompleted?: boolean;
  attendancePercent: number;
  requiredAttendancePercent?: number;
  attendancePassed: boolean;
  assessmentScore: number;
  highestAssessmentScore?: number;
  requiredAssessmentScore?: number;
  assessmentPassed: boolean;
  assignmentsCompleted: number;
  assignmentsTotal: number;
  assignmentsPassed: boolean;
  competencyScore: number;
  competencyPassed: boolean;
  interventionsResolved: boolean;
  missingRequirements: string[];
  canOverride: boolean;
  verifiedAt: string;
}

export interface CertificateApprovalLog {
  id: string;
  certificateId: string;
  previousStatus: CertificateStatus;
  newStatus: CertificateStatus;
  changedBy: string;
  actorName: string;
  actorRole: Role;
  reason?: string;
  timestamp: string;
}

export interface CertificateVerificationLog {
  id: string;
  verificationReference: string;
  certificateId?: string;
  ipAddress?: string;
  userAgent?: string;
  result: "VALID" | "EXPIRED" | "REVOKED" | "NOT_FOUND";
  verifiedAt: string;
}

export interface CertificateVerificationResult {
  status: "VALID" | "EXPIRED" | "REVOKED" | "NOT_FOUND";
  message: string;
  certificate?: Certificate;
  verifiedAt: string;
}

export interface ComplianceRecord {
  id?: string;
  employeeId: string;
  employeeName: string;
  learnerName?: string;
  designation?: string;
  learnerDesignation?: string;
  departmentName?: string;
  cohortName?: string;
  mandatoryCoursesCompleted: number;
  mandatoryCoursesTotal: number;
  courseCompletionRate?: number;
  attendanceRate: number;
  assessmentAverage: number;
  activeCertificatesCount: number;
  expiringCount: number;
  complianceStatus: ComplianceCategory;
  status?: ComplianceCategory;
  criticalGaps: string[];
}



