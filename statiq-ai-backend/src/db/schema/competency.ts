import {
  mysqlTable,
  varchar,
  text,
  timestamp,
  int,
  decimal,
  json,
  index,
  unique,
} from "drizzle-orm/mysql-core";
import { relations } from "drizzle-orm";
import { employees, jobRoles, activities } from "./org";

export const competencyCategories = mysqlTable("competency_categories", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  name: varchar("name", { length: 255 }).notNull(),
  domain: varchar("domain", { length: 50 }).notNull(),
  description: text("description"),
});

export const competencies = mysqlTable("competencies", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  categoryId: varchar("category_id", { length: 36 }).notNull(),
  name: varchar("name", { length: 255 }).notNull(),
  domain: varchar("domain", { length: 50 }).notNull(),
  askType: varchar("ask_type", { length: 20 }).notNull().default("KNOWLEDGE"),
  description: text("description"),
  measurementMethod: varchar("measurement_method", { length: 255 }),
  defaultTargetLevel: int("default_target_level").notNull().default(70),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (t) => ({
  config0: unique("competencies_name_unique").on(t.name),
  config1: index("competencies_category_idx").on(t.categoryId),
  config2: index("competencies_domain_idx").on(t.domain),
}));

export const activityCompetencies = mysqlTable("activity_competencies", {
  activityId: varchar("activity_id", { length: 36 }).notNull(),
  competencyId: varchar("competency_id", { length: 36 }).notNull(),
  requiredLevel: int("required_level").notNull(),
}, (t) => ({
  config0: unique("activity_competency_pk").on(t.activityId, t.competencyId),
  config1: index("activity_competencies_activity_idx").on(t.activityId),
}));

export const roleCompetencies = mysqlTable("role_competencies", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  jobRoleId: varchar("job_role_id", { length: 36 }).notNull(),
  competencyId: varchar("competency_id", { length: 36 }).notNull(),
  requiredLevel: int("required_level").notNull(),
  weight: decimal("weight", { precision: 4, scale: 3 }).notNull().default("1.000"),
  isCritical: int("is_critical").notNull().default(0),
}, (t) => ({
  config0: unique("role_competency_unique").on(t.jobRoleId, t.competencyId),
  config1: index("role_competencies_role_idx").on(t.jobRoleId),
}));

export const employeeCompetencies = mysqlTable("employee_competencies", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  employeeId: varchar("employee_id", { length: 36 }).notNull(),
  competencyId: varchar("competency_id", { length: 36 }).notNull(),
  currentScore: int("current_score").notNull().default(0),
  targetLevel: int("target_level"),
  confidenceScore: decimal("confidence_score", { precision: 4, scale: 3 }).default("0.500"),
  trend: varchar("trend", { length: 20 }).default("STABLE"),
  lastAssessedAt: timestamp("last_assessed_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (t) => ({
  config0: unique("employee_competency_unique").on(t.employeeId, t.competencyId),
  config1: index("employee_competencies_employee_idx").on(t.employeeId),
  config2: index("employee_competencies_competency_idx").on(t.competencyId),
}));

export const competencyScoreHistory = mysqlTable("competency_score_history", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  employeeCompetencyId: varchar("employee_competency_id", { length: 36 }).notNull(),
  oldScore: int("old_score").notNull(),
  newScore: int("new_score").notNull(),
  evidenceType: varchar("evidence_type", { length: 50 }).notNull(),
  evidenceRefId: varchar("evidence_ref_id", { length: 36 }),
  assessmentWeight: decimal("assessment_weight", { precision: 4, scale: 3 }),
  algorithmVersion: varchar("algorithm_version", { length: 20 }).notNull().default("v1"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (t) => ({
  config0: index("score_history_ec_idx").on(t.employeeCompetencyId),
}));

// ─── Relations ────────────────────────────────────────────────────────────────

export const competenciesRelations = relations(competencies, ({ one, many }) => ({
  category: one(competencyCategories, { fields: [competencies.categoryId], references: [competencyCategories.id] }),
  roleCompetencies: many(roleCompetencies),
  employeeCompetencies: many(employeeCompetencies),
  activityCompetencies: many(activityCompetencies),
}));

export const activityCompetenciesRelations = relations(activityCompetencies, ({ one }) => ({
  activity: one(activities, { fields: [activityCompetencies.activityId], references: [activities.id] }),
  competency: one(competencies, { fields: [activityCompetencies.competencyId], references: [competencies.id] }),
}));

export const employeeCompetenciesRelations = relations(employeeCompetencies, ({ one, many }) => ({
  employee: one(employees, { fields: [employeeCompetencies.employeeId], references: [employees.id] }),
  competency: one(competencies, { fields: [employeeCompetencies.competencyId], references: [competencies.id] }),
  history: many(competencyScoreHistory),
}));
