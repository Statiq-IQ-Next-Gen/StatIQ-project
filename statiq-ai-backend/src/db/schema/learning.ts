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
  unique,
} from "drizzle-orm/mysql-core";
import { relations } from "drizzle-orm";
import { employees } from "./org";
import { competencies } from "./competency";

export const courses = mysqlTable("courses", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  title: varchar("title", { length: 500 }).notNull(),
  description: text("description"),
  provider: varchar("provider", { length: 32 }).notNull().default("INTERNAL"),
  externalId: varchar("external_id", { length: 255 }),
  durationHours: decimal("duration_hours", { precision: 6, scale: 2 }),
  difficulty: varchar("difficulty", { length: 20 }).default("BEGINNER"),
  language: varchar("language", { length: 20 }).default("en"),
  prerequisites: json("prerequisites"),
  sourceUrl: text("source_url"),
  deliveryMode: varchar("delivery_mode", { length: 30 }).default("SELF_PACED"),
  qualityScore: decimal("quality_score", { precision: 4, scale: 3 }).default("0.700"),
  learningBucket: varchar("learning_bucket", { length: 20 }).default("DIGITAL_70"),
  isAvailable: boolean("is_available").notNull().default(true),
  source: varchar("source", { length: 100 }),
  sourceExternalId: varchar("source_external_id", { length: 255 }),
  retrievedAt: timestamp("retrieved_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (t) => [
  index("courses_provider_idx").on(t.provider),
  unique("courses_provider_external_unique").on(t.provider, t.externalId),
]);

export const courseCompetencies = mysqlTable("course_competencies", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  courseId: varchar("course_id", { length: 36 }).notNull(),
  competencyId: varchar("competency_id", { length: 36 }).notNull(),
  coverageWeight: decimal("coverage_weight", { precision: 4, scale: 3 }).notNull().default("1.000"),
}, (t) => [
  unique("course_competency_unique").on(t.courseId, t.competencyId),
  index("course_competencies_course_idx").on(t.courseId),
  index("course_competencies_competency_idx").on(t.competencyId),
]);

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
  createdByTrainerId: varchar("created_by_trainer_id", { length: 36 }),
  approvedByAdminId: varchar("approved_by_admin_id", { length: 36 }),
  approvalNotes: text("approval_notes"),
  decidedAt: timestamp("decided_at"),
  retrievedAt: timestamp("retrieved_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (t) => [
  index("training_programmes_source_idx").on(t.source),
  unique("training_programmes_source_external_unique").on(t.source, t.externalId),
]);

export const programmeCompetencies = mysqlTable("programme_competencies", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  programmeId: varchar("programme_id", { length: 36 }).notNull(),
  competencyId: varchar("competency_id", { length: 36 }).notNull(),
  coverageWeight: decimal("coverage_weight", { precision: 4, scale: 3 }).notNull().default("1.000"),
}, (t) => [
  unique("programme_competency_unique").on(t.programmeId, t.competencyId),
]);

export const enrollments = mysqlTable("enrollments", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  employeeId: varchar("employee_id", { length: 36 }).notNull(),
  courseId: varchar("course_id", { length: 36 }).notNull(),
  status: varchar("status", { length: 20 }).notNull().default("ENROLLED"),
  enrolledAt: timestamp("enrolled_at").defaultNow().notNull(),
  completedAt: timestamp("completed_at"),
  source: varchar("source", { length: 100 }),
}, (t) => [
  unique("enrollment_unique").on(t.employeeId, t.courseId),
  index("enrollments_employee_idx").on(t.employeeId),
]);

export const learningProgress = mysqlTable("learning_progress", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  enrollmentId: varchar("enrollment_id", { length: 36 }).notNull(),
  completionPercent: int("completion_percent").notNull().default(0),
  learningHours: decimal("learning_hours", { precision: 6, scale: 2 }).default("0"),
  lastAccessedAt: timestamp("last_accessed_at"),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (t) => [
  unique("learning_progress_enrollment_unique").on(t.enrollmentId),
]);

export const recommendations = mysqlTable("recommendations", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  employeeId: varchar("employee_id", { length: 36 }).notNull(),
  courseId: varchar("course_id", { length: 36 }),
  programmeId: varchar("programme_id", { length: 36 }),
  competencyId: varchar("competency_id", { length: 36 }).notNull(),
  score: decimal("score", { precision: 6, scale: 4 }).notNull(),
  scoreBreakdown: json("score_breakdown"),
  explanation: text("explanation").notNull(),
  algorithmVersion: varchar("algorithm_version", { length: 20 }).notNull().default("v1"),
  generatedAt: timestamp("generated_at").defaultNow().notNull(),
  isDismissed: boolean("is_dismissed").notNull().default(false),
}, (t) => [
  index("recommendations_employee_idx").on(t.employeeId),
  index("recommendations_score_idx").on(t.score),
]);

export const trainingInterventions = mysqlTable("training_interventions", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  trainerId: varchar("trainer_id", { length: 36 }).notNull(),
  employeeId: varchar("employee_id", { length: 36 }).notNull(),
  competencyId: varchar("competency_id", { length: 36 }).notNull(),
  courseId: varchar("course_id", { length: 36 }),
  assessmentId: varchar("assessment_id", { length: 36 }),
  status: varchar("status", { length: 30 }).default("ASSIGNED").notNull(),
  deadline: timestamp("deadline"),
  instructions: text("instructions"),
  initialScore: int("initial_score"),
  targetScore: int("target_score"),
  finalScore: int("final_score"),
  assignedAt: timestamp("assigned_at").defaultNow().notNull(),
  completedAt: timestamp("completed_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (t) => [
  index("interventions_emp_idx").on(t.employeeId),
  index("interventions_trainer_idx").on(t.trainerId),
  index("interventions_status_idx").on(t.status),
]);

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
}, (t) => [
  index("schedules_trainer_idx").on(t.trainerId),
  index("schedules_start_idx").on(t.startDate),
  index("schedules_type_idx").on(t.eventType),
]);

// ─── Relations ────────────────────────────────────────────────────────────────

export const coursesRelations = relations(courses, ({ many }) => ({
  competencies: many(courseCompetencies),
  enrollments: many(enrollments),
}));

export const enrollmentsRelations = relations(enrollments, ({ one, many }) => ({
  employee: one(employees, { fields: [enrollments.employeeId], references: [employees.id] }),
  course: one(courses, { fields: [enrollments.courseId], references: [courses.id] }),
  progress: many(learningProgress),
}));
