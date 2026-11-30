import {
  mysqlTable,
  varchar,
  text,
  timestamp,
  boolean,
  json,
  index,
  unique,
} from "drizzle-orm/mysql-core";
import { relations } from "drizzle-orm";

export const organizations = mysqlTable("organizations", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  name: varchar("name", { length: 255 }).notNull(),
  code: varchar("code", { length: 50 }).notNull(),
  parentOrgId: varchar("parent_org_id", { length: 36 }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (t) => ({
  config0: unique("organizations_code_unique").on(t.code),
}));

export const departments = mysqlTable("departments", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  organizationId: varchar("organization_id", { length: 36 }).notNull(),
  name: varchar("name", { length: 255 }).notNull(),
  code: varchar("code", { length: 50 }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (t) => ({
  config0: index("departments_org_idx").on(t.organizationId),
}));

export const jobRoles = mysqlTable("job_roles", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  organizationId: varchar("organization_id", { length: 36 }).notNull(),
  title: varchar("title", { length: 255 }).notNull(),
  description: text("description"),
  level: varchar("level", { length: 50 }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (t) => ({
  config0: index("job_roles_org_idx").on(t.organizationId),
}));

export const users = mysqlTable("users", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  email: varchar("email", { length: 255 }).notNull(),
  passwordHash: text("password_hash").notNull(),
  role: varchar("role", { length: 32 }).notNull().default("LEARNER"),
  organizationId: varchar("organization_id", { length: 36 }),
  isActive: boolean("is_active").notNull().default(true),
  username: varchar("username", { length: 64 }),
  status: varchar("status", { length: 32 }).notNull().default("ACTIVE"),
  emailVerified: boolean("email_verified").notNull().default(false),
  mfaEnabled: boolean("mfa_enabled").notNull().default(false),
  avatarUrl: text("avatar_url"),
  metadata: json("metadata"),
  preferredLanguage: varchar("preferred_language", { length: 16 }).default("en"),
  lastLoginAt: timestamp("last_login_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (t) => ({
  config0: index("users_org_idx").on(t.organizationId),
  config1: index("users_role_idx").on(t.role),
  config2: unique("users_email_unique").on(t.email),
  config3: unique("users_username_unique").on(t.username),
}));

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
  isSynthetic: boolean("is_synthetic").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (t) => ({
  config0: index("employees_org_idx").on(t.organizationId),
  config1: index("employees_dept_idx").on(t.departmentId),
  config2: index("employees_role_idx").on(t.jobRoleId),
  config3: unique("employees_user_id_unique").on(t.userId),
}));

export const activities = mysqlTable("activities", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  jobRoleId: varchar("job_role_id", { length: 36 }).notNull(),
  name: varchar("name", { length: 255 }).notNull(),
  description: text("description"),
}, (t) => ({
  config0: index("activities_role_idx").on(t.jobRoleId),
}));

export const sessions = mysqlTable("sessions", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  userId: varchar("user_id", { length: 36 }).notNull(),
  token: text("token").notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  lastUsedAt: timestamp("last_used_at").defaultNow().notNull(),
  ipAddress: varchar("ip_address", { length: 45 }),
  userAgent: text("user_agent"),
}, (t) => ({
  config0: index("sessions_user_idx").on(t.userId),
}));

// ─── Relations ────────────────────────────────────────────────────────────────

export const organizationsRelations = relations(organizations, ({ many }) => ({
  departments: many(departments),
  jobRoles: many(jobRoles),
  employees: many(employees),
}));

export const employeesRelations = relations(employees, ({ one }) => ({
  user: one(users, { fields: [employees.userId], references: [users.id] }),
  organization: one(organizations, { fields: [employees.organizationId], references: [organizations.id] }),
  department: one(departments, { fields: [employees.departmentId], references: [departments.id] }),
  jobRole: one(jobRoles, { fields: [employees.jobRoleId], references: [jobRoles.id] }),
}));

export const activitiesRelations = relations(activities, ({ one }) => ({
  jobRole: one(jobRoles, { fields: [activities.jobRoleId], references: [jobRoles.id] }),
}));

export const sessionsRelations = relations(sessions, ({ one }) => ({
  user: one(users, { fields: [sessions.userId], references: [users.id] }),
}));

export const usersRelations = relations(users, ({ many }) => ({
  sessions: many(sessions),
}));
