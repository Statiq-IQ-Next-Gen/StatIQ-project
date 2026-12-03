import {
  mysqlTable,
  varchar,
  text,
  timestamp,
  int,
  decimal,
  boolean,
  json,
  index,
} from "drizzle-orm/mysql-core";
import { relations } from "drizzle-orm";
import { employees } from "./org";
import { competencies } from "./competency";
import { documents, documentChunks } from "./rag";

export const assessments = mysqlTable("assessments", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  title: varchar("title", { length: 500 }).notNull(),
  description: text("description"),
  competencyId: varchar("competency_id", { length: 36 }),
  assessmentKind: varchar("assessment_kind", { length: 30 }).notNull().default("COMPETENCY"),
  targetRoleId: varchar("target_role_id", { length: 36 }),
  assignedEmployeeId: varchar("assigned_employee_id", { length: 36 }),
  version: int("version").notNull().default(1),
  competencyCoverage: json("competency_coverage"),
  isAdaptive: boolean("is_adaptive").notNull().default(false),
  timeLimitMinutes: int("time_limit_minutes"),
  passingScore: int("passing_score").default(60),
  createdByEmployeeId: varchar("created_by_employee_id", { length: 36 }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (t) => ({
  config0: index("assessments_competency_idx").on(t.competencyId),
  config1: index("assessments_target_role_idx").on(t.targetRoleId),
  config2: index("assessments_assigned_emp_idx").on(t.assignedEmployeeId),
}));

export const questions = mysqlTable("questions", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  questionType: varchar("question_type", { length: 20 }).notNull().default("MCQ"),
  prompt: text("prompt").notNull(),
  options: json("options").notNull(),
  correctOptionId: varchar("correct_option_id", { length: 10 }).notNull(),
  explanation: text("explanation").notNull(),
  difficulty: varchar("difficulty", { length: 20 }).notNull().default("INTERMEDIATE"),
  competencyId: varchar("competency_id", { length: 36 }).notNull(),
  maxMarks: int("max_marks").notNull().default(1),
  secondaryCompetencies: json("secondary_competencies"),
  source: varchar("source", { length: 20 }).notNull().default("MANUAL"),
  sourceDocumentId: varchar("source_document_id", { length: 36 }),
  sourceChunkId: varchar("source_chunk_id", { length: 36 }),
  qualityScore: decimal("quality_score", { precision: 4, scale: 3 }),
  reviewStatus: varchar("review_status", { length: 20 }).notNull().default("PENDING_REVIEW"),
  reviewedByEmployeeId: varchar("reviewed_by_employee_id", { length: 36 }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (t) => ({
  config0: index("questions_competency_idx").on(t.competencyId),
  config1: index("questions_review_idx").on(t.reviewStatus),
}));

export const assessmentQuestions = mysqlTable("assessment_questions", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  assessmentId: varchar("assessment_id", { length: 36 }).notNull(),
  questionId: varchar("question_id", { length: 36 }).notNull(),
  orderIndex: int("order_index").notNull().default(0),
}, (t) => ({
  config0: index("assessment_questions_assessment_idx").on(t.assessmentId),
}));

export const assessmentAttempts = mysqlTable("assessment_attempts", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  assessmentId: varchar("assessment_id", { length: 36 }).notNull(),
  employeeId: varchar("employee_id", { length: 36 }).notNull(),
  status: varchar("status", { length: 20 }).notNull().default("IN_PROGRESS"),
  scorePercent: int("score_percent"),
  startedAt: timestamp("started_at").defaultNow().notNull(),
  submittedAt: timestamp("submitted_at"),
  expiresAt: timestamp("expires_at"),
  violationCount: int("violation_count").default(0).notNull(),
  submissionReason: varchar("submission_reason", { length: 50 }).default("NORMAL"),
  currentAnswers: json("current_answers"),
  questionSequence: json("question_sequence"),
  competencyScores: json("competency_scores"),
}, (t) => ({
  config0: index("attempts_employee_idx").on(t.employeeId),
  config1: index("attempts_assessment_idx").on(t.assessmentId),
}));

export const assessmentIntegrityEvents = mysqlTable("assessment_integrity_events", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  attemptId: varchar("attempt_id", { length: 36 }).notNull(),
  assessmentId: varchar("assessment_id", { length: 36 }).notNull(),
  employeeId: varchar("employee_id", { length: 36 }).notNull(),
  eventType: varchar("event_type", { length: 50 }).notNull(),
  violationCount: int("violation_count").default(0).notNull(),
  metadata: json("metadata"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (t) => ({
  config0: index("integrity_events_attempt_idx").on(t.attemptId),
  config1: index("integrity_events_employee_idx").on(t.employeeId),
  config2: index("integrity_events_assessment_idx").on(t.assessmentId),
}));

export const assessmentAnswers = mysqlTable("assessment_answers", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  attemptId: varchar("attempt_id", { length: 36 }).notNull(),
  questionId: varchar("question_id", { length: 36 }).notNull(),
  selectedOptionId: varchar("selected_option_id", { length: 10 }),
  isCorrect: boolean("is_correct"),
  answeredAt: timestamp("answered_at").defaultNow().notNull(),
  timeTakenSeconds: int("time_taken_seconds"),
}, (t) => ({
  config0: index("answers_attempt_idx").on(t.attemptId),
}));

// ─── Relations ────────────────────────────────────────────────────────────────

export const assessmentsRelations = relations(assessments, ({ many }) => ({
  questions: many(assessmentQuestions),
  attempts: many(assessmentAttempts),
}));

export const assessmentAttemptsRelations = relations(assessmentAttempts, ({ one, many }) => ({
  assessment: one(assessments, { fields: [assessmentAttempts.assessmentId], references: [assessments.id] }),
  employee: one(employees, { fields: [assessmentAttempts.employeeId], references: [employees.id] }),
  answers: many(assessmentAnswers),
}));
