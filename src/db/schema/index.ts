import {
  mysqlTable,
  varchar,
  text,
  index,
  timestamp,
  unique,
  int,
  decimal,
  json,
  boolean,
  primaryKey,
} from "drizzle-orm/mysql-core";
import { sql } from "drizzle-orm";

// ─────────────────────────────────────────────────────────────────────────────
// NOTE: PostgreSQL enums are replaced with varchar columns.
//       Valid values are enforced at the application layer.
//       Enum value constants are exported for use in application code.
// ─────────────────────────────────────────────────────────────────────────────

export const ASK_TYPES = ["ATTITUDE", "SKILL", "KNOWLEDGE"] as const;
export const ATTEMPT_STATUSES = ["IN_PROGRESS", "SUBMITTED", "EXPIRED"] as const;
export const COMPETENCY_DOMAINS = ["STATISTICAL", "TECHNICAL", "DIGITAL_GOVERNANCE", "BEHAVIOURAL_MANAGERIAL"] as const;
export const COURSE_PROVIDERS = ["INTERNAL", "IGOT", "NSSTA", "TPAC", "EXTERNAL"] as const;
export const DELIVERY_MODES = ["SELF_PACED", "INSTRUCTOR_LED", "BLENDED", "IN_PERSON"] as const;
export const DIFFICULTIES = ["BEGINNER", "INTERMEDIATE", "ADVANCED"] as const;
export const DOCUMENT_STATUSES = ["UPLOADED", "PROCESSING", "INDEXED", "FAILED"] as const;
export const ENROLLMENT_STATUSES = ["ENROLLED", "IN_PROGRESS", "COMPLETED", "DROPPED"] as const;
export const EVIDENCE_TYPES = ["ASSESSMENT", "CERTIFICATION", "COURSE_COMPLETION", "TRAINER_EVALUATION", "SELF_ASSESSMENT", "VERIFIED_WORK_EVIDENCE"] as const;
export const LEARNING_BUCKETS = ["DIGITAL_70", "ON_JOB_20", "CLASSROOM_10"] as const;
export const PROGRAMME_STATUSES = ["DRAFT", "PENDING_APPROVAL", "APPROVED", "REJECTED", "SCHEDULED"] as const;
export const QUESTION_SOURCES = ["AI_GENERATED", "MANUAL"] as const;
export const QUESTION_TYPES = ["MCQ", "TRUE_FALSE", "SCENARIO"] as const;
export const REVIEW_STATUSES = ["PENDING_REVIEW", "APPROVED", "REJECTED"] as const;
export const USER_ROLES = ["SUPER_ADMIN", "ORG_ADMIN", "TRAINER", "LEARNER", "CONTENT_MANAGER"] as const;
export const SYNC_STATUSES = ["PENDING", "RUNNING", "SUCCESS", "PARTIAL", "FAILED"] as const;

// ─── Organizations ────────────────────────────────────────────────────────────

export const organizations = mysqlTable("organizations", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  name: varchar("name", { length: 255 }).notNull(),
  code: varchar("code", { length: 50 }).notNull(),
  parentOrgId: varchar("parent_org_id", { length: 36 }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => [
  unique("organizations_code_unique").on(table.code),
]);

// ─── Users ────────────────────────────────────────────────────────────────────

export const users = mysqlTable("users", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  email: varchar("email", { length: 255 }).notNull(),
  passwordHash: text("password_hash").notNull(),
  role: varchar("role", { length: 32 }).default("LEARNER").notNull(),
  organizationId: varchar("organization_id", { length: 36 }),
  isActive: boolean("is_active").default(true).notNull(),
  username: varchar("username", { length: 64 }),
  status: varchar("status", { length: 32 }).default("ACTIVE").notNull(),
  emailVerified: boolean("email_verified").default(false).notNull(),
  mfaEnabled: boolean("mfa_enabled").default(false).notNull(),
  avatarUrl: text("avatar_url"),
  metadata: json("metadata"),
  preferredLanguage: varchar("preferred_language", { length: 16 }).default("en"),
  lastLoginAt: timestamp("last_login_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => [
  index("users_org_idx").on(table.organizationId),
  index("users_role_idx").on(table.role),
  unique("users_email_unique").on(table.email),
  unique("users_username_unique").on(table.username),
]);

// ─── Sessions ────────────────────────────────────────────────────────────────

export const sessions = mysqlTable("sessions", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  userId: varchar("user_id", { length: 36 }).notNull(),
  token: text("token").notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  lastUsedAt: timestamp("last_used_at").defaultNow().notNull(),
  ipAddress: varchar("ip_address", { length: 45 }),
  userAgent: text("user_agent"),
}, (table) => [
  index("sessions_user_idx").on(table.userId),
]);

// ─── Departments ──────────────────────────────────────────────────────────────

export const departments = mysqlTable("departments", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  organizationId: varchar("organization_id", { length: 36 }).notNull(),
  name: varchar("name", { length: 255 }).notNull(),
  code: varchar("code", { length: 50 }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => [
  index("departments_org_idx").on(table.organizationId),
]);

// ─── Job Roles ────────────────────────────────────────────────────────────────

export const jobRoles = mysqlTable("job_roles", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  organizationId: varchar("organization_id", { length: 36 }).notNull(),
  title: varchar("title", { length: 255 }).notNull(),
  description: text("description"),
  level: varchar("level", { length: 50 }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => [
  index("job_roles_org_idx").on(table.organizationId),
]);

// ─── Employees ────────────────────────────────────────────────────────────────

export const employees = mysqlTable("employees", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  userId: varchar("user_id", { length: 36 }).notNull(),
  organizationId: varchar("organization_id", { length: 36 }).notNull(),
  departmentId: varchar("department_id", { length: 36 }),
  jobRoleId: varchar("job_role_id", { length: 36 }),
  fullName: varchar("full_name", { length: 255 }).notNull(),
  designation: varchar("designation", { length: 255 }),
  currentAssignment: text("current_assignment"),
  education: json("education"),
  workExperienceYears: varchar("work_experience_years", { length: 20 }),
  previousTrainings: json("previous_trainings"),
  careerGoal: text("career_goal"),
  preferredLanguage: varchar("preferred_language", { length: 20 }).default("en"),
  isSynthetic: boolean("is_synthetic").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => [
  index("employees_dept_idx").on(table.departmentId),
  index("employees_org_idx").on(table.organizationId),
  index("employees_role_idx").on(table.jobRoleId),
  unique("employees_user_id_unique").on(table.userId),
]);

// ─── Activities ───────────────────────────────────────────────────────────────

export const activities = mysqlTable("activities", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  jobRoleId: varchar("job_role_id", { length: 36 }).notNull(),
  name: varchar("name", { length: 255 }).notNull(),
  description: text("description"),
}, (table) => [
  index("activities_role_idx").on(table.jobRoleId),
]);

// ─── Competency Categories ────────────────────────────────────────────────────

export const competencyCategories = mysqlTable("competency_categories", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  name: varchar("name", { length: 255 }).notNull(),
  domain: varchar("domain", { length: 50 }).notNull(),
  description: text("description"),
});

// ─── Competencies ─────────────────────────────────────────────────────────────

export const competencies = mysqlTable("competencies", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  categoryId: varchar("category_id", { length: 36 }).notNull(),
  name: varchar("name", { length: 255 }).notNull(),
  domain: varchar("domain", { length: 50 }).notNull(),
  description: text("description"),
  measurementMethod: varchar("measurement_method", { length: 255 }),
  defaultTargetLevel: int("default_target_level").default(70).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  askType: varchar("ask_type", { length: 20 }).default("KNOWLEDGE").notNull(),
}, (table) => [
  index("competencies_category_idx").on(table.categoryId),
  index("competencies_domain_idx").on(table.domain),
  unique("competencies_name_unique").on(table.name),
]);

// ─── Role Competencies ────────────────────────────────────────────────────────

export const roleCompetencies = mysqlTable("role_competencies", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  jobRoleId: varchar("job_role_id", { length: 36 }).notNull(),
  competencyId: varchar("competency_id", { length: 36 }).notNull(),
  requiredLevel: int("required_level").notNull(),
  weight: decimal("weight", { precision: 4, scale: 3 }).default("1.000").notNull(),
  isCritical: int("is_critical").default(0).notNull(),
}, (table) => [
  index("role_competencies_role_idx").on(table.jobRoleId),
  unique("role_competency_unique").on(table.jobRoleId, table.competencyId),
]);

// ─── Activity Competencies ────────────────────────────────────────────────────

export const activityCompetencies = mysqlTable("activity_competencies", {
  activityId: varchar("activity_id", { length: 36 }).notNull(),
  competencyId: varchar("competency_id", { length: 36 }).notNull(),
  requiredLevel: int("required_level").notNull(),
}, (table) => [
  index("activity_competencies_activity_idx").on(table.activityId),
  unique("activity_competency_pk").on(table.activityId, table.competencyId),
]);

// ─── Employee Competencies ────────────────────────────────────────────────────

export const employeeCompetencies = mysqlTable("employee_competencies", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  employeeId: varchar("employee_id", { length: 36 }).notNull(),
  competencyId: varchar("competency_id", { length: 36 }).notNull(),
  currentScore: int("current_score").default(0).notNull(),
  targetLevel: int("target_level"),
  confidenceScore: decimal("confidence_score", { precision: 4, scale: 3 }).default("0.500"),
  trend: varchar("trend", { length: 20 }).default("STABLE"),
  lastAssessedAt: timestamp("last_assessed_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => [
  index("employee_competencies_competency_idx").on(table.competencyId),
  index("employee_competencies_employee_idx").on(table.employeeId),
  unique("employee_competency_unique").on(table.employeeId, table.competencyId),
]);

// ─── Competency Score History ─────────────────────────────────────────────────

export const competencyScoreHistory = mysqlTable("competency_score_history", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  employeeCompetencyId: varchar("employee_competency_id", { length: 36 }).notNull(),
  oldScore: int("old_score").notNull(),
  newScore: int("new_score").notNull(),
  evidenceType: varchar("evidence_type", { length: 50 }).notNull(),
  evidenceRefId: varchar("evidence_ref_id", { length: 36 }),
  assessmentWeight: decimal("assessment_weight", { precision: 4, scale: 3 }),
  algorithmVersion: varchar("algorithm_version", { length: 20 }).default("v1").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => [
  index("score_history_ec_idx").on(table.employeeCompetencyId),
]);

// ─── Courses ──────────────────────────────────────────────────────────────────

export const courses = mysqlTable("courses", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  title: varchar("title", { length: 500 }).notNull(),
  description: text("description"),
  provider: varchar("provider", { length: 32 }).default("INTERNAL").notNull(),
  externalId: varchar("external_id", { length: 255 }),
  durationHours: decimal("duration_hours", { precision: 6, scale: 2 }),
  difficulty: varchar("difficulty", { length: 20 }).default("BEGINNER"),
  language: varchar("language", { length: 20 }).default("en"),
  prerequisites: json("prerequisites"),
  sourceUrl: text("source_url"),
  deliveryMode: varchar("delivery_mode", { length: 30 }).default("SELF_PACED"),
  qualityScore: decimal("quality_score", { precision: 4, scale: 3 }).default("0.700"),
  isAvailable: boolean("is_available").default(true).notNull(),
  source: varchar("source", { length: 100 }),
  sourceExternalId: varchar("source_external_id", { length: 255 }),
  retrievedAt: timestamp("retrieved_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
  learningBucket: varchar("learning_bucket", { length: 20 }).default("DIGITAL_70"),
}, (table) => [
  index("courses_provider_idx").on(table.provider),
  unique("courses_provider_external_unique").on(table.provider, table.externalId),
]);

// ─── Course Competencies ──────────────────────────────────────────────────────

export const courseCompetencies = mysqlTable("course_competencies", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  courseId: varchar("course_id", { length: 36 }).notNull(),
  competencyId: varchar("competency_id", { length: 36 }).notNull(),
  coverageWeight: decimal("coverage_weight", { precision: 4, scale: 3 }).default("1.000").notNull(),
}, (table) => [
  index("course_competencies_competency_idx").on(table.competencyId),
  index("course_competencies_course_idx").on(table.courseId),
  unique("course_competency_unique").on(table.courseId, table.competencyId),
]);

// ─── Enrollments ──────────────────────────────────────────────────────────────

export const enrollments = mysqlTable("enrollments", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  employeeId: varchar("employee_id", { length: 36 }).notNull(),
  courseId: varchar("course_id", { length: 36 }).notNull(),
  status: varchar("status", { length: 20 }).default("ENROLLED").notNull(),
  enrolledAt: timestamp("enrolled_at").defaultNow().notNull(),
  completedAt: timestamp("completed_at"),
  source: varchar("source", { length: 100 }),
}, (table) => [
  index("enrollments_employee_idx").on(table.employeeId),
  unique("enrollment_unique").on(table.employeeId, table.courseId),
]);

// ─── Learning Progress ────────────────────────────────────────────────────────

export const learningProgress = mysqlTable("learning_progress", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  enrollmentId: varchar("enrollment_id", { length: 36 }).notNull(),
  completionPercent: int("completion_percent").default(0).notNull(),
  learningHours: decimal("learning_hours", { precision: 6, scale: 2 }).default("0"),
  lastAccessedAt: timestamp("last_accessed_at"),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => [
  unique("learning_progress_enrollment_unique").on(table.enrollmentId),
]);

// ─── Training Programmes ──────────────────────────────────────────────────────

export const trainingProgrammes = mysqlTable("training_programmes", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  source: varchar("source", { length: 20 }).notNull(),
  externalId: varchar("external_id", { length: 255 }),
  title: varchar("title", { length: 500 }).notNull(),
  description: text("description"),
  trainingType: varchar("training_type", { length: 100 }),
  targetDesignation: varchar("target_designation", { length: 255 }),
  targetDepartment: varchar("target_department", { length: 255 }),
  durationDays: int("duration_days"),
  deliveryMode: varchar("delivery_mode", { length: 20 }).default("IN_PERSON"),
  venue: varchar("venue", { length: 255 }),
  startDate: timestamp("start_date"),
  endDate: timestamp("end_date"),
  priority: int("priority").default(3),
  sourceUrl: text("source_url"),
  sourceDocument: text("source_document"),
  status: varchar("status", { length: 30 }).default("DRAFT"),
  retrievedAt: timestamp("retrieved_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
  createdByTrainerId: varchar("created_by_trainer_id", { length: 36 }),
  approvedByAdminId: varchar("approved_by_admin_id", { length: 36 }),
  approvalNotes: text("approval_notes"),
  decidedAt: timestamp("decided_at"),
}, (table) => [
  index("training_programmes_source_idx").on(table.source),
  unique("training_programmes_source_external_unique").on(table.source, table.externalId),
]);

// ─── Programme Competencies ───────────────────────────────────────────────────

export const programmeCompetencies = mysqlTable("programme_competencies", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  programmeId: varchar("programme_id", { length: 36 }).notNull(),
  competencyId: varchar("competency_id", { length: 36 }).notNull(),
  coverageWeight: decimal("coverage_weight", { precision: 4, scale: 3 }).default("1.000").notNull(),
}, (table) => [
  unique("programme_competency_unique").on(table.programmeId, table.competencyId),
]);

// ─── Recommendations ──────────────────────────────────────────────────────────

export const recommendations = mysqlTable("recommendations", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  employeeId: varchar("employee_id", { length: 36 }).notNull(),
  courseId: varchar("course_id", { length: 36 }),
  programmeId: varchar("programme_id", { length: 36 }),
  competencyId: varchar("competency_id", { length: 36 }).notNull(),
  score: decimal("score", { precision: 6, scale: 4 }).notNull(),
  scoreBreakdown: json("score_breakdown"),
  explanation: text("explanation").notNull(),
  algorithmVersion: varchar("algorithm_version", { length: 20 }).default("v1").notNull(),
  generatedAt: timestamp("generated_at").defaultNow().notNull(),
  isDismissed: boolean("is_dismissed").default(false).notNull(),
}, (table) => [
  index("recommendations_employee_idx").on(table.employeeId),
  index("recommendations_score_idx").on(table.score),
]);

// ─── Documents ────────────────────────────────────────────────────────────────

export const documents = mysqlTable("documents", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  organizationId: varchar("organization_id", { length: 36 }).notNull(),
  uploadedByEmployeeId: varchar("uploaded_by_employee_id", { length: 36 }),
  title: varchar("title", { length: 500 }).notNull(),
  fileType: varchar("file_type", { length: 20 }).notNull(),
  fileHash: varchar("file_hash", { length: 64 }).notNull(),
  mimeType: varchar("mime_type", { length: 100 }),
  sizeBytes: int("size_bytes"),
  storageKey: text("storage_key").notNull(),
  accessScope: varchar("access_scope", { length: 30 }).default("ORGANIZATION").notNull(),
  competencyId: varchar("competency_id", { length: 36 }),
  status: varchar("status", { length: 20 }).default("UPLOADED").notNull(),
  processingError: text("processing_error"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => [
  index("documents_org_idx").on(table.organizationId),
  index("documents_status_idx").on(table.status),
]);

// ─── Document Chunks ──────────────────────────────────────────────────────────

export const documentChunks = mysqlTable("document_chunks", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  documentId: varchar("document_id", { length: 36 }).notNull(),
  chunkIndex: int("chunk_index").notNull(),
  content: text("content").notNull(),
  pageNumber: int("page_number"),
  section: varchar("section", { length: 255 }),
  tokenCount: int("token_count"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => [
  index("document_chunks_document_idx").on(table.documentId),
]);

// ─── Document Embeddings ──────────────────────────────────────────────────────
// Note: pgvector is not available in MySQL. Embeddings are stored as JSON.
// Vector similarity search is handled by ChromaDB (separate service).

export const documentEmbeddings = mysqlTable("document_embeddings", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  chunkId: varchar("chunk_id", { length: 36 }).notNull(),
  embedding: json("embedding"),
  embeddingModel: varchar("embedding_model", { length: 100 }).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => [
  index("document_embeddings_chunk_idx").on(table.chunkId),
  unique("document_embeddings_chunk_id_unique").on(table.chunkId),
]);

// ─── Assessments ──────────────────────────────────────────────────────────────

export const assessments = mysqlTable("assessments", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  title: varchar("title", { length: 500 }).notNull(),
  description: text("description"),
  competencyId: varchar("competency_id", { length: 36 }),
  assessmentKind: varchar("assessment_kind", { length: 30 }).default("COMPETENCY").notNull(),
  targetRoleId: varchar("target_role_id", { length: 36 }),
  assignedEmployeeId: varchar("assigned_employee_id", { length: 36 }),
  version: int("version").default(1).notNull(),
  competencyCoverage: json("competency_coverage"),
  isAdaptive: boolean("is_adaptive").default(false).notNull(),
  timeLimitMinutes: int("time_limit_minutes"),
  passingScore: int("passing_score").default(60),
  createdByEmployeeId: varchar("created_by_employee_id", { length: 36 }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => [
  index("assessments_competency_idx").on(table.competencyId),
  index("assessments_target_role_idx").on(table.targetRoleId),
  index("assessments_assigned_emp_idx").on(table.assignedEmployeeId),
]);

// ─── Questions ────────────────────────────────────────────────────────────────

export const questions = mysqlTable("questions", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  questionType: varchar("question_type", { length: 20 }).default("MCQ").notNull(),
  prompt: text("prompt").notNull(),
  options: json("options").notNull(),
  correctOptionId: varchar("correct_option_id", { length: 10 }).notNull(),
  explanation: text("explanation").notNull(),
  difficulty: varchar("difficulty", { length: 20 }).default("INTERMEDIATE").notNull(),
  competencyId: varchar("competency_id", { length: 36 }).notNull(),
  maxMarks: int("max_marks").default(1).notNull(),
  secondaryCompetencies: json("secondary_competencies"),
  source: varchar("source", { length: 20 }).default("MANUAL").notNull(),
  sourceDocumentId: varchar("source_document_id", { length: 36 }),
  sourceChunkId: varchar("source_chunk_id", { length: 36 }),
  qualityScore: decimal("quality_score", { precision: 4, scale: 3 }),
  reviewStatus: varchar("review_status", { length: 20 }).default("PENDING_REVIEW").notNull(),
  reviewedByEmployeeId: varchar("reviewed_by_employee_id", { length: 36 }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => [
  index("questions_competency_idx").on(table.competencyId),
  index("questions_review_idx").on(table.reviewStatus),
]);

// ─── Assessment Questions ─────────────────────────────────────────────────────

export const assessmentQuestions = mysqlTable("assessment_questions", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  assessmentId: varchar("assessment_id", { length: 36 }).notNull(),
  questionId: varchar("question_id", { length: 36 }).notNull(),
  orderIndex: int("order_index").default(0).notNull(),
}, (table) => [
  index("assessment_questions_assessment_idx").on(table.assessmentId),
]);

// ─── Assessment Attempts ──────────────────────────────────────────────────────

export const assessmentAttempts = mysqlTable("assessment_attempts", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  assessmentId: varchar("assessment_id", { length: 36 }).notNull(),
  employeeId: varchar("employee_id", { length: 36 }).notNull(),
  status: varchar("status", { length: 20 }).default("IN_PROGRESS").notNull(),
  scorePercent: int("score_percent"),
  startedAt: timestamp("started_at").defaultNow().notNull(),
  submittedAt: timestamp("submitted_at"),
  expiresAt: timestamp("expires_at"),
  violationCount: int("violation_count").default(0).notNull(),
  submissionReason: varchar("submission_reason", { length: 50 }).default("NORMAL"),
  currentAnswers: json("current_answers"),
  questionSequence: json("question_sequence"),
  competencyScores: json("competency_scores"),
}, (table) => [
  index("attempts_assessment_idx").on(table.assessmentId),
  index("attempts_employee_idx").on(table.employeeId),
]);

// ─── Assessment Integrity Events ──────────────────────────────────────────────

export const assessmentIntegrityEvents = mysqlTable("assessment_integrity_events", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  attemptId: varchar("attempt_id", { length: 36 }).notNull(),
  assessmentId: varchar("assessment_id", { length: 36 }).notNull(),
  employeeId: varchar("employee_id", { length: 36 }).notNull(),
  eventType: varchar("event_type", { length: 50 }).notNull(),
  violationCount: int("violation_count").default(0).notNull(),
  metadata: json("metadata"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => [
  index("integrity_events_attempt_idx").on(table.attemptId),
  index("integrity_events_employee_idx").on(table.employeeId),
  index("integrity_events_assessment_idx").on(table.assessmentId),
]);

// ─── Assessment Answers ───────────────────────────────────────────────────────

export const assessmentAnswers = mysqlTable("assessment_answers", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  attemptId: varchar("attempt_id", { length: 36 }).notNull(),
  questionId: varchar("question_id", { length: 36 }).notNull(),
  selectedOptionId: varchar("selected_option_id", { length: 10 }),
  isCorrect: boolean("is_correct"),
  answeredAt: timestamp("answered_at").defaultNow().notNull(),
  timeTakenSeconds: int("time_taken_seconds"),
}, (table) => [
  index("answers_attempt_idx").on(table.attemptId),
]);

// ─── AI Interactions ──────────────────────────────────────────────────────────

export const aiInteractions = mysqlTable("ai_interactions", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  employeeId: varchar("employee_id", { length: 36 }),
  interactionType: varchar("interaction_type", { length: 50 }).notNull(),
  prompt: text("prompt"),
  retrievedChunkIds: json("retrieved_chunk_ids"),
  response: text("response"),
  model: varchar("model", { length: 100 }),
  latencyMs: int("latency_ms"),
  tokensUsed: int("tokens_used"),
  flaggedForInjection: int("flagged_for_injection").default(0).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => [
  index("ai_interactions_employee_idx").on(table.employeeId),
  index("ai_interactions_type_idx").on(table.interactionType),
]);

// ─── Integration / Sync ───────────────────────────────────────────────────────

export const dataSourceRegistry = mysqlTable("data_source_registry", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  source: varchar("source", { length: 100 }).notNull(),
  officialUrl: text("official_url").notNull(),
  purpose: text("purpose"),
  access: varchar("access", { length: 100 }),
  integrationMode: varchar("integration_mode", { length: 20 }).default("mock").notNull(),
  notes: text("notes"),
  isActive: boolean("is_active").default(true).notNull(),
}, (table) => [
  unique("data_source_registry_source_unique").on(table.source),
]);

export const integrationSyncLogs = mysqlTable("integration_sync_logs", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  source: varchar("source", { length: 100 }).notNull(),
  resource: varchar("resource", { length: 255 }),
  status: varchar("status", { length: 20 }).default("PENDING").notNull(),
  recordsFetched: int("records_fetched").default(0),
  recordsUpserted: int("records_upserted").default(0),
  errorMessage: text("error_message"),
  startedAt: timestamp("started_at").defaultNow().notNull(),
  finishedAt: timestamp("finished_at"),
}, (table) => [
  index("sync_logs_source_idx").on(table.source),
  index("sync_logs_status_idx").on(table.status),
]);

// ─── eSankhyiki / MoSPI Datasets ─────────────────────────────────────────────

export const esankhyikiDatasets = mysqlTable("esankhyiki_datasets", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  externalId: varchar("external_id", { length: 255 }).notNull(),
  title: varchar("title", { length: 500 }).notNull(),
  description: text("description"),
  category: varchar("category", { length: 255 }),
  frequency: varchar("frequency", { length: 100 }),
  unit: varchar("unit", { length: 100 }),
  publisher: varchar("publisher", { length: 255 }).default("MoSPI"),
  sourceUrl: text("source_url"),
  apiAvailable: boolean("api_available").default(false).notNull(),
  lastSyncedAt: timestamp("last_synced_at"),
}, (table) => [
  index("esankhyiki_datasets_category_idx").on(table.category),
  unique("esankhyiki_datasets_external_id_unique").on(table.externalId),
]);

export const esankhyikiIndicators = mysqlTable("esankhyiki_indicators", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  datasetId: varchar("dataset_id", { length: 36 }).notNull(),
  indicatorName: varchar("indicator_name", { length: 255 }).notNull(),
  period: varchar("period", { length: 50 }),
  geography: varchar("geography", { length: 100 }),
  value: decimal("value", { precision: 14, scale: 4 }),
  unit: varchar("unit", { length: 50 }),
  metadata: json("metadata"),
  source: varchar("source", { length: 100 }).default("eSankhyiki"),
  fetchedAt: timestamp("fetched_at").defaultNow().notNull(),
}, (table) => [
  index("esankhyiki_indicators_dataset_idx").on(table.datasetId),
]);

export const mospiDatasets = mysqlTable("mospi_datasets", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  code: varchar("code", { length: 255 }).notNull(),
  name: varchar("name", { length: 500 }).notNull(),
  description: text("description"),
  source: varchar("source", { length: 255 }).default("MoSPI e-Sankhyiki").notNull(),
  lastSyncedAt: timestamp("last_synced_at"),
  status: varchar("status", { length: 50 }).default("ACTIVE"),
}, (table) => [
  unique("mospi_datasets_code_unique").on(table.code),
]);

export const mospiDatasetSyncs = mysqlTable("mospi_dataset_syncs", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  datasetId: varchar("dataset_id", { length: 36 }).notNull(),
  startedAt: timestamp("started_at").defaultNow().notNull(),
  completedAt: timestamp("completed_at"),
  status: varchar("status", { length: 20 }).default("PENDING").notNull(),
  recordsFetched: int("records_fetched").default(0),
  errorMessage: text("error_message"),
}, (table) => [
  index("mospi_syncs_dataset_idx").on(table.datasetId),
]);

export const mospiStatisticalRecords = mysqlTable("mospi_statistical_records", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  datasetId: varchar("dataset_id", { length: 36 }).notNull(),
  indicatorCode: varchar("indicator_code", { length: 255 }),
  indicatorName: varchar("indicator_name", { length: 500 }),
  period: varchar("period", { length: 100 }),
  geography: varchar("geography", { length: 255 }),
  category: varchar("category", { length: 255 }),
  value: decimal("value", { precision: 16, scale: 4 }),
  unit: varchar("unit", { length: 100 }),
  rawData: json("raw_data"),
  source: varchar("source", { length: 255 }).default("MoSPI e-Sankhyiki"),
  fetchedAt: timestamp("fetched_at").defaultNow().notNull(),
}, (table) => [
  index("mospi_records_dataset_idx").on(table.datasetId),
  index("mospi_records_indicator_idx").on(table.indicatorCode),
]);

export const mospiWpiRecords = mysqlTable("mospi_wpi_records", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  year: int("year").notNull(),
  month: int("month").notNull(),
  majorGroup: varchar("major_group", { length: 128 }),
  groupName: varchar("group_name", { length: 128 }),
  subgroup: varchar("subgroup", { length: 128 }),
  item: varchar("item", { length: 128 }),
  value: decimal("value", { precision: 12, scale: 4 }),
  unit: varchar("unit", { length: 50 }),
  source: varchar("source", { length: 100 }).default("MoSPI WPI API").notNull(),
  fetchedAt: timestamp("fetched_at").defaultNow().notNull(),
}, (table) => [
  index("wpi_period_idx").on(table.year, table.month),
  unique("wpi_unique_record").on(table.year, table.month, table.majorGroup, table.groupName, table.subgroup, table.item),
]);

// ─── UnitData ─────────────────────────────────────────────────────────────────

export const unitdataDatasets = mysqlTable("unitdata_datasets", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  externalId: varchar("external_id", { length: 255 }).notNull(),
  name: varchar("name", { length: 500 }).notNull(),
  surveyRound: varchar("survey_round", { length: 100 }),
  description: text("description"),
  sourceUrl: text("source_url"),
  lastSyncedAt: timestamp("last_synced_at"),
  title: varchar("title", { length: 500 }),
  referenceId: varchar("reference_id", { length: 255 }),
  collection: varchar("collection", { length: 255 }),
  year: varchar("year", { length: 64 }),
  source: varchar("source", { length: 100 }).default("MoSPI Microdata Portal"),
  accessStatus: varchar("access_status", { length: 100 }),
  metadata: json("metadata"),
}, (table) => [
  unique("unitdata_datasets_external_id_unique").on(table.externalId),
]);

export const unitdataFiles = mysqlTable("unitdata_files", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  datasetId: varchar("dataset_id", { length: 36 }).notNull(),
  fileName: varchar("file_name", { length: 500 }).notNull(),
  format: varchar("format", { length: 50 }),
  sizeBytes: int("size_bytes"),
  downloadUrl: text("download_url"),
  checksum: varchar("checksum", { length: 64 }),
  sourceFileId: varchar("source_file_id", { length: 500 }),
  accessStatus: varchar("access_status", { length: 100 }),
  metadata: json("metadata"),
  lastSyncedAt: timestamp("last_synced_at"),
}, (table) => [
  index("unitdata_files_dataset_idx").on(table.datasetId),
  unique("unitdata_files_dataset_name_unique").on(table.datasetId, table.fileName),
]);

export const unitdataSearchLogs = mysqlTable("unitdata_search_logs", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  userId: varchar("user_id", { length: 64 }),
  query: varchar("query", { length: 255 }),
  page: int("page").notNull().default(1),
  resultCount: int("result_count").notNull().default(0),
  mode: varchar("mode", { length: 40 }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const unitdataAccessLogs = mysqlTable("unitdata_access_logs", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  userId: varchar("user_id", { length: 64 }),
  role: varchar("role", { length: 40 }),
  action: varchar("action", { length: 80 }).notNull(),
  datasetId: varchar("dataset_id", { length: 255 }),
  fileId: varchar("file_id", { length: 500 }),
  status: varchar("status", { length: 40 }).notNull(),
  category: varchar("category", { length: 40 }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const unitdataDownloadLogs = mysqlTable("unitdata_download_logs", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  userId: varchar("user_id", { length: 64 }),
  datasetId: varchar("dataset_id", { length: 255 }).notNull(),
  fileId: varchar("file_id", { length: 500 }).notNull(),
  fileName: varchar("file_name", { length: 500 }),
  status: varchar("status", { length: 40 }).notNull(),
  category: varchar("category", { length: 40 }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const unitdataActivityLogs = mysqlTable("unitdata_activity_logs", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  userId: varchar("user_id", { length: 64 }),
  role: varchar("role", { length: 40 }),
  action: varchar("action", { length: 80 }).notNull(),
  datasetId: varchar("dataset_id", { length: 255 }),
  fileId: varchar("file_id", { length: 500 }),
  status: varchar("status", { length: 40 }),
  details: json("details"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const unitdataAssignments = mysqlTable("unitdata_assignments", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  trainerUserId: varchar("trainer_user_id", { length: 64 }).notNull(),
  learnerUserId: varchar("learner_user_id", { length: 64 }),
  sourceDatasetId: varchar("source_dataset_id", { length: 255 }).notNull(),
  title: varchar("title", { length: 500 }),
  tasks: json("tasks"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// ─── DataGov.in Records ───────────────────────────────────────────────────────

export const datagovinResources = mysqlTable("datagovin_resources", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  resourceId: varchar("resource_id", { length: 100 }).notNull(),
  title: varchar("title", { length: 500 }).notNull(),
  sector: varchar("sector", { length: 255 }),
  orgName: varchar("org_name", { length: 255 }),
  recordCount: int("record_count"),
  fields: json("fields"),
  lastSyncedAt: timestamp("last_synced_at"),
}, (table) => [
  index("datagovin_resources_sector_idx").on(table.sector),
  unique("datagovin_resources_resource_id_unique").on(table.resourceId),
]);

export const datagovinRecords = mysqlTable("datagovin_records", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  resourceId: varchar("resource_id", { length: 100 }).notNull(),
  payload: json("payload").notNull(),
  fetchedAt: timestamp("fetched_at").defaultNow().notNull(),
}, (table) => [
  index("datagovin_records_resource_idx").on(table.resourceId),
]);

// ─── Datasets (generic) ───────────────────────────────────────────────────────

export const datasets = mysqlTable("datasets", {
  id: varchar("id", { length: 64 }).primaryKey(),
  name: text("name").notNull(),
  source: varchar("source", { length: 64 }).notNull(),
  sourceUrl: text("source_url"),
  category: varchar("category", { length: 128 }),
  description: text("description"),
  frequency: varchar("frequency", { length: 64 }),
  referencePeriod: varchar("reference_period", { length: 128 }),
  lastUpdated: timestamp("last_updated"),
  recordCount: int("record_count"),
  accessType: varchar("access_type", { length: 64 }),
  theme: varchar("theme", { length: 128 }),
  year: varchar("year", { length: 64 }),
  externalId: varchar("external_id", { length: 255 }),
});

export const datasetRecords = mysqlTable("dataset_records", {
  id: varchar("id", { length: 64 }).primaryKey(),
  datasetId: varchar("dataset_id", { length: 64 }).notNull(),
  source: varchar("source", { length: 64 }).notNull(),
  sourceUrl: text("source_url"),
  externalId: varchar("external_id", { length: 255 }),
  retrievedAt: timestamp("retrieved_at"),
  publishedAt: timestamp("published_at"),
  payload: json("payload"),
});

export const dataSyncLogs = mysqlTable("data_sync_logs", {
  id: varchar("id", { length: 64 }).primaryKey(),
  source: varchar("source", { length: 64 }).notNull(),
  startedAt: timestamp("started_at"),
  finishedAt: timestamp("finished_at"),
  recordsFound: int("records_found"),
  recordsInserted: int("records_inserted"),
  recordsUpdated: int("records_updated"),
  recordsFailed: int("records_failed"),
  status: varchar("status", { length: 64 }),
  error: text("error"),
});

// ─── User Profiles & Auth ─────────────────────────────────────────────────────

export const userProfiles = mysqlTable("user_profiles", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  userId: varchar("user_id", { length: 36 }).notNull(),
  firstName: varchar("first_name", { length: 255 }),
  lastName: varchar("last_name", { length: 255 }),
  phoneNumber: varchar("phone_number", { length: 32 }),
  dateOfBirth: timestamp("date_of_birth"),
  addressLine1: varchar("address_line1", { length: 255 }),
  addressLine2: varchar("address_line2", { length: 255 }),
  city: varchar("city", { length: 128 }),
  state: varchar("state", { length: 128 }),
  country: varchar("country", { length: 128 }),
  postalCode: varchar("postal_code", { length: 32 }),
  languagePreference: varchar("language_preference", { length: 16 }),
  timezone: varchar("timezone", { length: 64 }),
  bio: text("bio"),
});

export const roles = mysqlTable("roles", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  name: varchar("name", { length: 64 }).notNull(),
  description: text("description"),
  permissions: json("permissions"),
}, (table) => [
  unique("roles_name_unique").on(table.name),
]);

export const userRoles = mysqlTable("user_roles", {
  userId: varchar("user_id", { length: 36 }).notNull(),
  roleId: varchar("role_id", { length: 36 }).notNull(),
  assignedAt: timestamp("assigned_at").defaultNow().notNull(),
}, (table) => [
  index("user_roles_user_idx").on(table.userId),
  primaryKey({ columns: [table.userId, table.roleId] }),
]);

export const loginAttempts = mysqlTable("login_attempts", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  userId: varchar("user_id", { length: 36 }),
  email: varchar("email", { length: 255 }),
  ipAddress: varchar("ip_address", { length: 45 }),
  userAgent: text("user_agent"),
  success: boolean("success").notNull(),
  failureReason: varchar("failure_reason", { length: 64 }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => [
  index("login_attempts_email_idx").on(table.email),
  index("login_attempts_user_idx").on(table.userId),
]);

export const emailVerifications = mysqlTable("email_verifications", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  userId: varchar("user_id", { length: 36 }).notNull(),
  token: varchar("token", { length: 128 }).notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  verifiedAt: timestamp("verified_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => [
  index("email_verifications_token_idx").on(table.token),
  index("email_verifications_user_idx").on(table.userId),
  unique("email_verifications_token_unique").on(table.token),
]);

export const passwordResetTokens = mysqlTable("password_reset_tokens", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  userId: varchar("user_id", { length: 36 }).notNull(),
  token: varchar("token", { length: 128 }).notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  usedAt: timestamp("used_at"),
  ipAddress: varchar("ip_address", { length: 45 }),
  userAgent: text("user_agent"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => [
  index("password_reset_tokens_token_idx").on(table.token),
  index("password_reset_tokens_user_idx").on(table.userId),
  unique("password_reset_tokens_token_unique").on(table.token),
]);

export const translationCache = mysqlTable("translation_cache", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  sourceTextHash: varchar("source_text_hash", { length: 64 }).notNull(),
  sourceLanguage: varchar("source_language", { length: 16 }).notNull(),
  targetLanguage: varchar("target_language", { length: 16 }).notNull(),
  sourceType: varchar("source_type", { length: 32 }).notNull(),
  translatedText: text("translated_text").notNull(),
  provider: varchar("provider", { length: 32 }).notNull(),
  providerVersion: varchar("provider_version", { length: 64 }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => [
  index("translation_cache_hash_idx").on(table.sourceTextHash),
  unique("translation_cache_unique_idx").on(
    table.sourceTextHash, table.sourceLanguage, table.targetLanguage, table.sourceType, table.providerVersion
  ),
]);

// ─── Learner Profiles ─────────────────────────────────────────────────────────

export const learnerProfiles = mysqlTable("learner_profiles", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  userId: varchar("user_id", { length: 36 }).notNull(),
  fullName: varchar("full_name", { length: 255 }),
  phone: varchar("phone", { length: 50 }),
  employeeId: varchar("employee_id", { length: 100 }),
  organization: varchar("organization", { length: 255 }),
  ministry: varchar("ministry", { length: 255 }),
  department: varchar("department", { length: 255 }),
  division: varchar("division", { length: 255 }),
  designation: varchar("designation", { length: 255 }),
  jobRole: varchar("job_role", { length: 255 }),
  yearsExperience: int("years_experience"),
  state: varchar("state", { length: 100 }),
  highestQualification: varchar("highest_qualification", { length: 255 }),
  specialization: varchar("specialization", { length: 255 }),
  currentResponsibilities: text("current_responsibilities"),
  profileCompleted: boolean("profile_completed").default(false).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => [
  index("learner_profiles_user_idx").on(table.userId),
  unique("learner_profiles_user_id_unique").on(table.userId),
]);

export const learnerSkills = mysqlTable("learner_skills", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  learnerProfileId: varchar("learner_profile_id", { length: 36 }).notNull(),
  skillName: varchar("skill_name", { length: 255 }).notNull(),
  skillCategory: varchar("skill_category", { length: 100 }),
  selfRating: varchar("self_rating", { length: 50 }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => [
  index("learner_skills_profile_idx").on(table.learnerProfileId),
]);

export const careerGoals = mysqlTable("career_goals", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  learnerProfileId: varchar("learner_profile_id", { length: 36 }).notNull(),
  targetRole: varchar("target_role", { length: 255 }),
  goalDescription: text("goal_description"),
  priority: varchar("priority", { length: 50 }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => [
  unique("career_goals_learner_profile_id_unique").on(table.learnerProfileId),
]);

export const learningPreferences = mysqlTable("learning_preferences", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  learnerProfileId: varchar("learner_profile_id", { length: 36 }).notNull(),
  language: varchar("language", { length: 50 }),
  contentType: varchar("content_type", { length: 100 }),
  difficulty: varchar("difficulty", { length: 50 }),
  weeklyHours: int("weekly_hours"),
  learningFormat: varchar("learning_format", { length: 100 }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => [
  unique("learning_preferences_learner_profile_id_unique").on(table.learnerProfileId),
]);

// ─── Tutor ────────────────────────────────────────────────────────────────────

export const tutorConversations = mysqlTable("tutor_conversations", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  userId: varchar("user_id", { length: 36 }).notNull(),
  title: varchar("title", { length: 255 }).notNull().default("New Conversation"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => [
  index("tutor_conversations_user_idx").on(table.userId),
]);

export const tutorMessages = mysqlTable("tutor_messages", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  conversationId: varchar("conversation_id", { length: 36 }).notNull(),
  role: varchar("role", { length: 20 }).notNull(),
  content: text("content").notNull(),
  metadata: json("metadata"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => [
  index("tutor_messages_conv_idx").on(table.conversationId),
]);

// ─── Training Interventions & Remediation Management ─────────────────────────

export const INTERVENTION_STATUSES = [
  "PLANNED",
  "APPROVED",
  "ACTIVE",
  "ASSIGNED",
  "STARTED",
  "IN_PROGRESS",
  "LEARNING_IN_PROGRESS",
  "ASSESSMENT_PENDING",
  "VERIFICATION_PENDING",
  "COMPLETED",
  "NEEDS_REMEDIATION",
  "CLOSED",
  "ON_HOLD",
  "OVERDUE",
  "CANCELLED",
] as const;

export const INTERVENTION_CATEGORIES = [
  "SKILL_GAP_REMEDIATION",
  "PRACTICAL_TRAINING",
  "STATISTICAL_METHODOLOGY",
  "TECHNICAL_SKILLS",
  "DATA_QUALITY",
  "MICRODATA_ANALYSIS",
  "ASSESSMENT_RECOVERY",
  "ROLE_READINESS",
  "PROFESSIONAL_DEVELOPMENT",
  "CUSTOMIZED_PROGRAMME",
] as const;

export const INTERVENTION_PRIORITIES = ["LOW", "MEDIUM", "HIGH", "CRITICAL"] as const;

export const INTERVENTION_ACTIVITY_TYPES = [
  "COURSE",
  "MODULE",
  "ASSIGNMENT",
  "ASSESSMENT",
  "PRACTICAL",
  "MICRODATA",
  "TRAINER_SESSION",
  "EXTERNAL_RESOURCE",
] as const;

export const INTERVENTION_ACTIVITY_STATUSES = [
  "NOT_STARTED",
  "IN_PROGRESS",
  "COMPLETED",
  "OVERDUE",
  "FAILED",
  "AWAITING_REVIEW",
] as const;

export const VERIFICATION_OUTCOMES = [
  "SUCCESSFULLY_REMEDIATED",
  "PARTIALLY_IMPROVED",
  "FURTHER_TRAINING_REQUIRED",
] as const;

export const trainingInterventions = mysqlTable("training_interventions", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  title: varchar("title", { length: 255 }),
  description: text("description"),
  objective: text("objective"),
  expectedOutcome: text("expected_outcome"),
  category: varchar("category", { length: 50 }).default("SKILL_GAP_REMEDIATION"),
  priority: varchar("priority", { length: 20 }).default("MEDIUM").notNull(),
  trainerId: varchar("trainer_id", { length: 36 }).notNull(),
  trainerName: varchar("trainer_name", { length: 100 }),
  employeeId: varchar("employee_id", { length: 36 }).notNull(),
  competencyId: varchar("competency_id", { length: 36 }).notNull(),
  courseId: varchar("course_id", { length: 36 }),
  assessmentId: varchar("assessment_id", { length: 36 }),
  assignmentId: varchar("assignment_id", { length: 36 }),
  cohortId: varchar("cohort_id", { length: 36 }),
  departmentId: varchar("department_id", { length: 36 }),
  status: varchar("status", { length: 30 }).default("ASSIGNED").notNull(),
  startDate: timestamp("start_date"),
  deadline: timestamp("deadline"),
  targetCompletionDate: timestamp("target_completion_date"),
  instructions: text("instructions"),
  initialScore: int("initial_score"),
  requiredScore: int("required_score"),
  initialGap: int("initial_gap"),
  targetScore: int("target_score"),
  finalScore: int("final_score"),
  remainingGap: int("remaining_gap"),
  competencyGain: int("competency_gain"),
  gapReductionPercent: int("gap_reduction_percent"),
  verificationOutcome: varchar("verification_outcome", { length: 50 }),
  verificationNotes: text("verification_notes"),
  verifiedAt: timestamp("verified_at"),
  verifiedBy: varchar("verified_by", { length: 36 }),
  assignedAt: timestamp("assigned_at").defaultNow().notNull(),
  completedAt: timestamp("completed_at"),
  closedAt: timestamp("closed_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => [
  index("interventions_emp_idx").on(table.employeeId),
  index("interventions_trainer_idx").on(table.trainerId),
  index("interventions_status_idx").on(table.status),
  index("interventions_comp_idx").on(table.competencyId),
  index("interventions_priority_idx").on(table.priority),
]);

export const interventionActivities = mysqlTable("intervention_activities", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  interventionId: varchar("intervention_id", { length: 36 }).notNull(),
  title: varchar("title", { length: 255 }).notNull(),
  type: varchar("type", { length: 50 }).notNull(),
  targetId: varchar("target_id", { length: 36 }),
  targetTitle: varchar("target_title", { length: 255 }),
  instructions: text("instructions"),
  orderIndex: int("order_index").default(0).notNull(),
  durationMinutes: int("duration_minutes").default(60).notNull(),
  deadline: timestamp("deadline"),
  isMandatory: boolean("is_mandatory").default(true).notNull(),
  expectedScore: int("expected_score"),
  passingScore: int("passing_score"),
  externalUrl: text("external_url"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => [
  index("intervention_activities_itv_idx").on(table.interventionId),
  index("intervention_activities_type_idx").on(table.type),
]);

export const interventionActivityProgress = mysqlTable("intervention_activity_progress", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  interventionId: varchar("intervention_id", { length: 36 }).notNull(),
  activityId: varchar("activity_id", { length: 36 }).notNull(),
  employeeId: varchar("employee_id", { length: 36 }).notNull(),
  status: varchar("status", { length: 30 }).default("NOT_STARTED").notNull(),
  score: decimal("score", { precision: 5, scale: 2 }),
  completedAt: timestamp("completed_at"),
  notes: text("notes"),
  evidenceUrl: text("evidence_url"),
  lastUpdated: timestamp("last_updated").defaultNow().notNull(),
}, (table) => [
  unique("itv_activity_progress_unique").on(table.activityId, table.employeeId),
  index("itv_progress_itv_idx").on(table.interventionId),
  index("itv_progress_emp_idx").on(table.employeeId),
]);

export const interventionStatusHistory = mysqlTable("intervention_status_history", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  interventionId: varchar("intervention_id", { length: 36 }).notNull(),
  previousStatus: varchar("previous_status", { length: 50 }).notNull(),
  newStatus: varchar("new_status", { length: 50 }).notNull(),
  changedBy: varchar("changed_by", { length: 36 }).notNull(),
  actorName: varchar("actor_name", { length: 100 }).notNull(),
  timestamp: timestamp("timestamp").defaultNow().notNull(),
  reason: varchar("reason", { length: 255 }),
  comments: text("comments"),
}, (table) => [
  index("itv_status_history_itv_idx").on(table.interventionId),
]);

export const interventionVerifications = mysqlTable("intervention_verifications", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  interventionId: varchar("intervention_id", { length: 36 }).notNull(),
  employeeId: varchar("employee_id", { length: 36 }).notNull(),
  trainerId: varchar("trainer_id", { length: 36 }).notNull(),
  trainerName: varchar("trainer_name", { length: 100 }).notNull(),
  baselineScore: decimal("baseline_score", { precision: 5, scale: 2 }).notNull(),
  postScore: decimal("post_score", { precision: 5, scale: 2 }).notNull(),
  competencyGain: decimal("competency_gain", { precision: 5, scale: 2 }).notNull(),
  initialGap: decimal("initial_gap", { precision: 5, scale: 2 }).notNull(),
  remainingGap: decimal("remaining_gap", { precision: 5, scale: 2 }).notNull(),
  gapReductionPercent: decimal("gap_reduction_percent", { precision: 5, scale: 2 }).notNull(),
  outcome: varchar("outcome", { length: 50 }).notNull(),
  evaluatorComments: text("evaluator_comments").notNull(),
  evidenceSummary: text("evidence_summary"),
  verifiedAt: timestamp("verified_at").defaultNow().notNull(),
}, (table) => [
  index("itv_verifications_itv_idx").on(table.interventionId),
  index("itv_verifications_emp_idx").on(table.employeeId),
]);


// ─── Training Schedules & Calendar Events ─────────────────────────────────────

export const trainingSchedules = mysqlTable("training_schedules", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  title: varchar("title", { length: 255 }).notNull(),
  description: text("description"),
  eventType: varchar("event_type", { length: 50 }).default("WORKSHOP").notNull(),
  startDate: timestamp("start_date").notNull(),
  endDate: timestamp("end_date").notNull(),
  courseId: varchar("course_id", { length: 36 }),
  assessmentId: varchar("assessment_id", { length: 36 }),
  targetDepartment: varchar("target_department", { length: 100 }),
  trainerId: varchar("trainer_id", { length: 36 }),
  venue: varchar("venue", { length: 255 }).default("NSSTA Campus / Virtual"),
  status: varchar("status", { length: 30 }).default("SCHEDULED").notNull(),
  maxParticipants: int("max_participants").default(30),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => [
  index("schedules_trainer_idx").on(table.trainerId),
  index("schedules_start_idx").on(table.startDate),
  index("schedules_type_idx").on(table.eventType),
]);

// ─── Trainer Announcements ────────────────────────────────────────────────────

export const trainerAnnouncements = mysqlTable("trainer_announcements", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  trainerId: varchar("trainer_id", { length: 36 }).notNull(),
  title: varchar("title", { length: 255 }).notNull(),
  content: text("content").notNull(),
  targetType: varchar("target_type", { length: 30 }).default("ALL").notNull(),
  targetDepartment: varchar("target_department", { length: 100 }),
  targetEmployeeId: varchar("target_employee_id", { length: 36 }),
  priority: varchar("priority", { length: 20 }).default("NORMAL").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => [
  index("announcements_trainer_idx").on(table.trainerId),
  index("announcements_target_idx").on(table.targetType),
]);

// ─── Notifications ────────────────────────────────────────────────────────────

export const notifications = mysqlTable("notifications", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  userId: varchar("user_id", { length: 36 }).notNull(),
  type: varchar("type", { length: 50 }).default("INFO").notNull(),
  title: varchar("title", { length: 255 }).notNull(),
  body: text("body").notNull(),
  isRead: boolean("is_read").default(false).notNull(),
  metadata: json("metadata"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => [
  index("notifications_user_idx").on(table.userId),
  index("notifications_read_idx").on(table.isRead),
]);

// ─── Cohorts & Batches ────────────────────────────────────────────────────────

export const cohorts = mysqlTable("cohorts", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  name: varchar("name", { length: 255 }).notNull(),
  code: varchar("code", { length: 64 }).notNull(),
  description: text("description"),
  trainingProgramme: varchar("training_programme", { length: 255 }),
  category: varchar("category", { length: 100 }),
  departmentId: varchar("department_id", { length: 36 }),
  targetRoleId: varchar("target_role_id", { length: 36 }),
  level: varchar("level", { length: 50 }).default("FOUNDATIONAL").notNull(),
  mode: varchar("mode", { length: 50 }).default("HYBRID").notNull(),
  venue: varchar("venue", { length: 255 }).default("NSSTA Campus / Virtual").notNull(),
  capacity: int("capacity").default(30).notNull(),
  startDate: timestamp("start_date").notNull(),
  endDate: timestamp("end_date").notNull(),
  enrollmentDeadline: timestamp("enrollment_deadline"),
  durationWeeks: int("duration_weeks").default(4).notNull(),
  primaryTrainerId: varchar("primary_trainer_id", { length: 36 }).notNull(),
  supportingTrainerIds: json("supporting_trainer_ids"),
  attendanceThreshold: int("attendance_threshold").default(75).notNull(),
  minPassScore: int("min_pass_score").default(70).notNull(),
  status: varchar("status", { length: 50 }).default("DRAFT").notNull(),
  metadata: json("metadata"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => [
  unique("cohorts_code_unique").on(table.code),
  index("cohorts_status_idx").on(table.status),
  index("cohorts_dept_idx").on(table.departmentId),
  index("cohorts_trainer_idx").on(table.primaryTrainerId),
]);

export const cohortMembers = mysqlTable("cohort_members", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  cohortId: varchar("cohort_id", { length: 36 }).notNull(),
  employeeId: varchar("employee_id", { length: 36 }).notNull(),
  enrolledAt: timestamp("enrolled_at").defaultNow().notNull(),
  enrolledBy: varchar("enrolled_by", { length: 36 }).notNull(),
  status: varchar("status", { length: 30 }).default("ACTIVE").notNull(),
  completionPercent: int("completion_percent").default(0).notNull(),
  readinessScore: decimal("readiness_score", { precision: 5, scale: 2 }).default("0").notNull(),
  attendancePercent: int("attendance_percent").default(0).notNull(),
  completedAt: timestamp("completed_at"),
}, (table) => [
  unique("cohort_member_unique").on(table.cohortId, table.employeeId),
  index("cohort_members_cohort_idx").on(table.cohortId),
  index("cohort_members_emp_idx").on(table.employeeId),
]);

export const cohortCourses = mysqlTable("cohort_courses", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  cohortId: varchar("cohort_id", { length: 36 }).notNull(),
  courseId: varchar("course_id", { length: 36 }).notNull(),
  isMandatory: boolean("is_mandatory").default(true).notNull(),
  deadline: timestamp("deadline"),
  assignedAt: timestamp("assigned_at").defaultNow().notNull(),
  assignedBy: varchar("assigned_by", { length: 36 }).notNull(),
}, (table) => [
  unique("cohort_course_unique").on(table.cohortId, table.courseId),
  index("cohort_courses_cohort_idx").on(table.cohortId),
]);

export const cohortAssessments = mysqlTable("cohort_assessments", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  cohortId: varchar("cohort_id", { length: 36 }).notNull(),
  assessmentId: varchar("assessment_id", { length: 36 }).notNull(),
  windowStart: timestamp("window_start"),
  windowEnd: timestamp("window_end"),
  attemptLimit: int("attempt_limit").default(2).notNull(),
  assignedAt: timestamp("assigned_at").defaultNow().notNull(),
  assignedBy: varchar("assigned_by", { length: 36 }).notNull(),
}, (table) => [
  unique("cohort_assessment_unique").on(table.cohortId, table.assessmentId),
  index("cohort_assessments_cohort_idx").on(table.cohortId),
]);

export const cohortAttendance = mysqlTable("cohort_attendance", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  cohortId: varchar("cohort_id", { length: 36 }).notNull(),
  scheduleId: varchar("schedule_id", { length: 36 }),
  sessionTitle: varchar("session_title", { length: 255 }).notNull(),
  sessionDate: timestamp("session_date").notNull(),
  employeeId: varchar("employee_id", { length: 36 }).notNull(),
  status: varchar("status", { length: 20 }).default("PRESENT").notNull(),
  recordedBy: varchar("recorded_by", { length: 36 }).notNull(),
  recordedAt: timestamp("recorded_at").defaultNow().notNull(),
}, (table) => [
  index("cohort_attendance_cohort_idx").on(table.cohortId),
  index("cohort_attendance_emp_idx").on(table.employeeId),
]);

export const cohortActivityLogs = mysqlTable("cohort_activity_logs", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  cohortId: varchar("cohort_id", { length: 36 }).notNull(),
  action: varchar("action", { length: 100 }).notNull(),
  details: text("details").notNull(),
  actorId: varchar("actor_id", { length: 36 }).notNull(),
  actorName: varchar("actor_name", { length: 100 }).notNull(),
  timestamp: timestamp("timestamp").defaultNow().notNull(),
}, (table) => [
  index("cohort_activity_cohort_idx").on(table.cohortId),
]);

// ─── Assignments & Practical Evaluations ────────────────────────────────────

export const ASSIGNMENT_TYPES = [
  "PRACTICAL_EXERCISE",
  "STATISTICAL_ANALYSIS",
  "PYTHON_TASK",
  "R_TASK",
  "SQL_EXERCISE",
  "DATA_VISUALIZATION",
  "CASE_STUDY",
  "RESEARCH_ASSIGNMENT",
  "DOCUMENT_BASED",
  "FIELD_SURVEY",
] as const;

export const ASSIGNMENT_STATUSES = [
  "DRAFT",
  "PUBLISHED",
  "ACTIVE",
  "COMPLETED",
  "ARCHIVED",
] as const;

export const ASSIGNMENT_SUBMISSION_STATUSES = [
  "SUBMITTED",
  "UNDER_REVIEW",
  "EVALUATED",
  "NEEDS_RESUBMISSION",
] as const;

export const assignments = mysqlTable("assignments", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  title: varchar("title", { length: 255 }).notNull(),
  code: varchar("code", { length: 64 }).notNull(),
  description: text("description"),
  instructions: text("instructions").notNull(),
  type: varchar("type", { length: 50 }).notNull(),
  courseId: varchar("course_id", { length: 36 }),
  competencyId: varchar("competency_id", { length: 36 }).notNull(),
  difficulty: varchar("difficulty", { length: 20 }).default("medium").notNull(),
  estimatedMinutes: int("estimated_minutes").default(60).notNull(),
  maxMarks: int("max_marks").default(100).notNull(),
  passingMarks: int("passing_marks").default(50).notNull(),
  startDate: timestamp("start_date").notNull(),
  deadline: timestamp("deadline").notNull(),
  lateSubmissionAllowed: boolean("late_submission_allowed").default(true).notNull(),
  latePenaltyPercent: int("late_penalty_percent").default(5).notNull(),
  maxAttempts: int("max_attempts").default(2).notNull(),
  resubmissionAllowed: boolean("resubmission_allowed").default(true).notNull(),
  status: varchar("status", { length: 30 }).default("DRAFT").notNull(),
  trainerId: varchar("trainer_id", { length: 36 }).notNull(),
  cohortId: varchar("cohort_id", { length: 36 }),
  rubric: json("rubric"),
  resources: json("resources"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => [
  unique("assignments_code_unique").on(table.code),
  index("assignments_status_idx").on(table.status),
  index("assignments_competency_idx").on(table.competencyId),
  index("assignments_trainer_idx").on(table.trainerId),
  index("assignments_cohort_idx").on(table.cohortId),
]);

export const assignmentAllocations = mysqlTable("assignment_allocations", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  assignmentId: varchar("assignment_id", { length: 36 }).notNull(),
  employeeId: varchar("employee_id", { length: 36 }).notNull(),
  cohortId: varchar("cohort_id", { length: 36 }),
  allocatedAt: timestamp("allocated_at").defaultNow().notNull(),
  allocatedBy: varchar("allocated_by", { length: 36 }).notNull(),
  status: varchar("status", { length: 30 }).default("ASSIGNED").notNull(),
}, (table) => [
  unique("assignment_allocation_unique").on(table.assignmentId, table.employeeId),
  index("assignment_allocations_assignment_idx").on(table.assignmentId),
  index("assignment_allocations_employee_idx").on(table.employeeId),
]);

export const assignmentSubmissions = mysqlTable("assignment_submissions", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  assignmentId: varchar("assignment_id", { length: 36 }).notNull(),
  employeeId: varchar("employee_id", { length: 36 }).notNull(),
  version: int("version").default(1).notNull(),
  comments: text("comments"),
  submittedAt: timestamp("submitted_at").defaultNow().notNull(),
  isLate: boolean("is_late").default(false).notNull(),
  daysLate: int("days_late").default(0).notNull(),
  status: varchar("status", { length: 30 }).default("SUBMITTED").notNull(),
  files: json("files"),
  evaluatedAt: timestamp("evaluated_at"),
  evaluatedBy: varchar("evaluated_by", { length: 36 }),
  evaluatorName: varchar("evaluator_name", { length: 100 }),
  rubricScores: json("rubric_scores"),
  rawScore: decimal("raw_score", { precision: 5, scale: 2 }),
  penaltyApplied: decimal("penalty_applied", { precision: 5, scale: 2 }),
  finalScore: decimal("final_score", { precision: 5, scale: 2 }),
  percentage: decimal("percentage", { precision: 5, scale: 2 }),
  passed: boolean("passed"),
  feedback: text("feedback"),
  strengths: json("strengths"),
  improvements: json("improvements"),
  evaluationStatus: varchar("evaluation_status", { length: 20 }).default("DRAFT"),
}, (table) => [
  index("assignment_submissions_assignment_idx").on(table.assignmentId),
  index("assignment_submissions_employee_idx").on(table.employeeId),
  index("assignment_submissions_status_idx").on(table.status),
]);

export const assignmentActivityLogs = mysqlTable("assignment_activity_logs", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  assignmentId: varchar("assignment_id", { length: 36 }).notNull(),
  action: varchar("action", { length: 100 }).notNull(),
  details: text("details").notNull(),
  actorId: varchar("actor_id", { length: 36 }).notNull(),
  actorName: varchar("actor_name", { length: 100 }).notNull(),
  timestamp: timestamp("timestamp").defaultNow().notNull(),
}, (table) => [
  index("assignment_activity_assignment_idx").on(table.assignmentId),
]);

// ─── Attendance Management System (Prompt 5) ────────────────────────────────

export const trainingSessions = mysqlTable("training_sessions", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  title: varchar("title", { length: 255 }).notNull(),
  description: text("description"),
  cohortId: varchar("cohort_id", { length: 36 }).notNull(),
  courseId: varchar("course_id", { length: 36 }),
  trainerId: varchar("trainer_id", { length: 36 }).notNull(),
  sessionDate: timestamp("session_date").notNull(),
  startTime: varchar("start_time", { length: 20 }).default("09:30").notNull(),
  endTime: varchar("end_time", { length: 20 }).default("12:30").notNull(),
  venue: varchar("venue", { length: 255 }).default("NSSTA Greater Noida / Hall A").notNull(),
  trainingMode: varchar("training_mode", { length: 50 }).default("CLASSROOM").notNull(),
  maxParticipants: int("max_participants").default(40),
  registerStatus: varchar("register_status", { length: 30 }).default("DRAFT").notNull(),
  scheduleId: varchar("schedule_id", { length: 36 }),
  submittedAt: timestamp("submitted_at"),
  submittedBy: varchar("submitted_by", { length: 36 }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => [
  index("training_sessions_cohort_idx").on(table.cohortId),
  index("training_sessions_date_idx").on(table.sessionDate),
  index("training_sessions_trainer_idx").on(table.trainerId),
  index("training_sessions_status_idx").on(table.registerStatus),
]);

export const sessionAttendance = mysqlTable("session_attendance", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  sessionId: varchar("session_id", { length: 36 }).notNull(),
  cohortId: varchar("cohort_id", { length: 36 }).notNull(),
  employeeId: varchar("employee_id", { length: 36 }).notNull(),
  status: varchar("status", { length: 30 }).default("NOT_MARKED").notNull(),
  checkInTime: timestamp("check_in_time"),
  checkOutTime: timestamp("check_out_time"),
  trainerRemarks: text("trainer_remarks"),
  markedBy: varchar("marked_by", { length: 36 }).notNull(),
  isFinalized: boolean("is_finalized").default(false).notNull(),
  recordedAt: timestamp("recorded_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => [
  index("session_att_session_idx").on(table.sessionId),
  index("session_att_cohort_idx").on(table.cohortId),
  index("session_att_emp_idx").on(table.employeeId),
  index("session_att_status_idx").on(table.status),
  unique("session_att_session_emp_uniq").on(table.sessionId, table.employeeId),
]);

export const attendanceCorrectionRequests = mysqlTable("attendance_correction_requests", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  sessionId: varchar("session_id", { length: 36 }).notNull(),
  employeeId: varchar("employee_id", { length: 36 }).notNull(),
  existingStatus: varchar("existing_status", { length: 30 }).notNull(),
  requestedStatus: varchar("requested_status", { length: 30 }).notNull(),
  reason: text("reason").notNull(),
  supportingRemarks: text("supporting_remarks"),
  requestedBy: varchar("requested_by", { length: 36 }).notNull(),
  requestedByName: varchar("requested_by_name", { length: 100 }).notNull(),
  requestedByRole: varchar("requested_by_role", { length: 30 }).default("LEARNER").notNull(),
  requestDate: timestamp("request_date").defaultNow().notNull(),
  status: varchar("status", { length: 30 }).default("PENDING_REVIEW").notNull(),
  reviewedBy: varchar("reviewed_by", { length: 36 }),
  reviewedByName: varchar("reviewed_by_name", { length: 100 }),
  reviewedAt: timestamp("reviewed_at"),
  reviewerNotes: text("reviewer_notes"),
}, (table) => [
  index("att_corr_session_idx").on(table.sessionId),
  index("att_corr_employee_idx").on(table.employeeId),
  index("att_corr_status_idx").on(table.status),
]);

export const attendanceStatusHistory = mysqlTable("attendance_status_history", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  attendanceId: varchar("attendance_id", { length: 36 }).notNull(),
  sessionId: varchar("session_id", { length: 36 }).notNull(),
  employeeId: varchar("employee_id", { length: 36 }).notNull(),
  previousStatus: varchar("previous_status", { length: 30 }).notNull(),
  newStatus: varchar("new_status", { length: 30 }).notNull(),
  changedBy: varchar("changed_by", { length: 36 }).notNull(),
  actorName: varchar("actor_name", { length: 100 }).notNull(),
  timestamp: timestamp("timestamp").defaultNow().notNull(),
  reason: text("reason"),
}, (table) => [
  index("att_hist_attendance_idx").on(table.attendanceId),
  index("att_hist_session_idx").on(table.sessionId),
  index("att_hist_employee_idx").on(table.employeeId),
]);

export const attendancePolicies = mysqlTable("attendance_policies", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  name: varchar("name", { length: 100 }).notNull(),
  presentCredit: decimal("present_credit", { precision: 3, scale: 2 }).default("1.00").notNull(),
  absentCredit: decimal("absent_credit", { precision: 3, scale: 2 }).default("0.00").notNull(),
  lateCredit: decimal("late_credit", { precision: 3, scale: 2 }).default("1.00").notNull(),
  halfDayCredit: decimal("half_day_credit", { precision: 3, scale: 2 }).default("0.50").notNull(),
  excusedCountsInDenominator: boolean("excused_counts_in_denominator").default(false).notNull(),
  excellentThreshold: int("excellent_threshold").default(90).notNull(),
  goodThreshold: int("good_threshold").default(75).notNull(),
  needsAttentionThreshold: int("needs_attention_threshold").default(60).notNull(),
  criticalThreshold: int("critical_threshold").default(60).notNull(),
  isDefault: boolean("is_default").default(true).notNull(),
});

// ─── Certification & Compliance Management (Prompt 6) ──────────────────────

export const CERTIFICATE_TYPES = [
  "COURSE_COMPLETION",
  "PROGRAMME_COMPLETION",
  "COHORT_COMPLETION",
  "SPECIAL_ACHIEVEMENT",
] as const;

export const CERTIFICATE_STATUSES = [
  "DRAFT",
  "ELIGIBILITY_VERIFIED",
  "PENDING_APPROVAL",
  "APPROVED",
  "ISSUED",
  "REJECTED",
  "REQUIRES_CORRECTION",
  "REVOKED",
  "EXPIRED",
] as const;

export const certificates = mysqlTable(
  "certificates",
  {
    id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
    certificateNumber: varchar("certificate_number", { length: 50 }).notNull(),
    verificationReference: varchar("verification_reference", { length: 64 }).notNull(),
    type: varchar("type", { length: 50 }).notNull(),
    title: varchar("title", { length: 255 }).notNull(),
    employeeId: varchar("employee_id", { length: 36 }).notNull(),
    learnerName: varchar("learner_name", { length: 150 }).notNull(),
    learnerDesignation: varchar("learner_designation", { length: 150 }),
    departmentId: varchar("department_id", { length: 36 }),
    departmentName: varchar("department_name", { length: 150 }),
    courseId: varchar("course_id", { length: 36 }),
    courseTitle: varchar("course_title", { length: 255 }),
    programmeId: varchar("programme_id", { length: 36 }),
    programmeTitle: varchar("programme_title", { length: 255 }),
    cohortId: varchar("cohort_id", { length: 36 }),
    cohortName: varchar("cohort_name", { length: 150 }),
    trainingDuration: varchar("training_duration", { length: 50 }),
    completionDate: varchar("completion_date", { length: 50 }).notNull(),
    issuingOrganization: varchar("issuing_organization", { length: 200 })
      .default("Ministry of Statistics and Programme Implementation (MoSPI) / NSSTA")
      .notNull(),
    trainerId: varchar("trainer_id", { length: 36 }).notNull(),
    trainerName: varchar("trainer_name", { length: 150 }).notNull(),
    approverId: varchar("approver_id", { length: 36 }),
    approverName: varchar("approver_name", { length: 150 }),
    issueDate: timestamp("issue_date"),
    expiryDate: timestamp("expiry_date"),
    status: varchar("status", { length: 50 }).default("DRAFT").notNull(),
    statusReason: text("status_reason"),
    templateId: varchar("template_id", { length: 50 }).default("tmpl-mospi-standard").notNull(),
    metadata: json("metadata"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [
    index("cert_employee_idx").on(table.employeeId),
    index("cert_cohort_idx").on(table.cohortId),
    index("cert_course_idx").on(table.courseId),
    index("cert_status_idx").on(table.status),
    unique("cert_num_uniq").on(table.certificateNumber),
    unique("cert_verif_ref_uniq").on(table.verificationReference),
  ]
);

export const certificateTemplates = mysqlTable("certificate_templates", {
  id: varchar("id", { length: 50 }).primaryKey(),
  name: varchar("name", { length: 100 }).notNull(),
  type: varchar("type", { length: 50 }).notNull(),
  layout: varchar("layout", { length: 50 }).default("STANDARD").notNull(),
  primaryColor: varchar("primary_color", { length: 20 }).default("#006A4E").notNull(),
  secondaryColor: varchar("secondary_color", { length: 20 }).default("#D4AF37").notNull(),
  signatureTitle: varchar("signature_title", { length: 100 }).default("Director General, NSSTA").notNull(),
  isDefault: boolean("is_default").default(false).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const certificateEligibilityRules = mysqlTable("certificate_eligibility_rules", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  name: varchar("name", { length: 100 }).notNull(),
  programmeId: varchar("programme_id", { length: 36 }),
  courseId: varchar("course_id", { length: 36 }),
  cohortId: varchar("cohort_id", { length: 36 }),
  minAttendancePercent: int("min_attendance_percent").default(75).notNull(),
  minAssessmentScore: int("min_assessment_score").default(70).notNull(),
  requireAllAssignmentsCompleted: boolean("require_all_assignments_completed").default(true).notNull(),
  minPracticalScore: int("min_practical_score").default(60),
  requireInterventionResolved: boolean("require_intervention_resolved").default(true).notNull(),
  requireTrainerApproval: boolean("require_trainer_approval").default(true).notNull(),
  validityMonths: int("validity_months").default(24),
  isDefault: boolean("is_default").default(false).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const certificateApprovalHistory = mysqlTable(
  "certificate_approval_history",
  {
    id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
    certificateId: varchar("certificate_id", { length: 36 }).notNull(),
    previousStatus: varchar("previous_status", { length: 50 }).notNull(),
    newStatus: varchar("new_status", { length: 50 }).notNull(),
    changedBy: varchar("changed_by", { length: 36 }).notNull(),
    actorName: varchar("actor_name", { length: 150 }).notNull(),
    actorRole: varchar("actor_role", { length: 50 }).notNull(),
    reason: text("reason"),
    timestamp: timestamp("timestamp").defaultNow().notNull(),
  },
  (table) => [
    index("cert_appr_cert_idx").on(table.certificateId),
    index("cert_appr_actor_idx").on(table.changedBy),
  ]
);

export const certificateVerificationLogs = mysqlTable(
  "certificate_verification_logs",
  {
    id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
    verificationReference: varchar("verification_reference", { length: 64 }).notNull(),
    certificateId: varchar("certificate_id", { length: 36 }),
    ipAddress: varchar("ip_address", { length: 50 }),
    userAgent: varchar("user_agent", { length: 255 }),
    result: varchar("result", { length: 50 }).notNull(),
    verifiedAt: timestamp("verified_at").defaultNow().notNull(),
  },
  (table) => [
    index("cert_verif_ref_idx").on(table.verificationReference),
    index("cert_verif_cert_idx").on(table.certificateId),
  ]
);



