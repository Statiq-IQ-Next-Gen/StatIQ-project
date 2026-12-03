import { and, eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import {
  assessmentAttempts,
  assessments,
  competencies,
  careerGoals,
  courses,
  employeeCompetencies,
  employees,
  enrollments,
  jobRoles,
  learningProgress,
  learnerProfiles,
  roleCompetencies,
} from "@/db/schema";

const APPLICATION_TO_RESEARCH: Record<string, string> = {
  "c-survey": "STAT001", "c-sampling": "STAT002", "c-na": "STAT003",
  "c-price": "STAT004", "c-labour": "STAT005", "c-quality": "STAT006",
  "c-python": "TECH001", "c-r": "TECH002", "c-sql": "TECH003",
  "c-viz": "TECH004", "c-aiml": "TECH005", "c-api": "TECH006",
  "c-cyber": "DIG001", "c-privacy": "DIG002", "c-dgov": "DIG003",
  "c-comm": "BEH001", "c-lead": "BEH002", "c-coord": "BEH003",
};

const NAME_TO_RESEARCH: Record<string, string> = {
  "survey design": "STAT001", sampling: "STAT002", "national accounts": "STAT003",
  "price statistics": "STAT004", "labour statistics": "STAT005", "data quality": "STAT006",
  python: "TECH001", r: "TECH002", sql: "TECH003", "data visualization": "TECH004",
  "machine learning": "TECH005", apis: "TECH006", cybersecurity: "DIG001",
  "data privacy": "DIG002", "digital public infrastructure": "DIG003",
  communication: "BEH001", leadership: "BEH002", "project management": "BEH003",
  "decision making": "BEH004",
};

// Importance values come from the checked-in research competency metadata.
// Required proficiency levels and defaultTargetLevel are not importance scores.
const RESEARCH_IMPORTANCE: Record<string, number> = {
  STAT001: 5, STAT002: 5, STAT003: 4, STAT004: 4, STAT005: 4, STAT006: 5,
  TECH001: 5, TECH002: 4, TECH003: 5, TECH004: 4, TECH005: 3, TECH006: 3,
  DIG001: 4, DIG002: 5, DIG003: 4, BEH001: 4, BEH002: 3, BEH003: 4, BEH004: 4,
};

const normalized = (value: string | null | undefined) => (value ?? "").trim().toLocaleLowerCase("en");
const numeric = (value: unknown, fallback = 0) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

export function calculateResearchGapPriority(input: {
  currentScore: number | null;
  requiredScore: number;
  roleWeight: number;
  importance: number | null;
}) {
  if (input.currentScore === null || input.importance === null) return { gap: null, priorityScore: null, priority: null };
  const gap = Math.max(0, input.requiredScore - input.currentScore);
  const priorityScore = gap * input.roleWeight * input.importance;
  const priority = priorityScore >= 80 ? 3 : priorityScore >= 40 ? 2 : priorityScore > 0 ? 1 : 0;
  return { gap, priorityScore, priority };
}

export async function loadMySqlRecommendationData(userId: string) {
  const database = getDb();
  const [employee] = await database.select({
    id: employees.id,
    userId: employees.userId,
    organizationId: employees.organizationId,
    jobRoleId: employees.jobRoleId,
    name: employees.fullName,
    designation: employees.designation,
    careerGoal: employees.careerGoal,
  }).from(employees).where(and(eq(employees.userId, userId), eq(employees.isSynthetic, false))).limit(1);

  if (!employee) return null;

  const [profile] = await database.select({ id: learnerProfiles.id, profileCompleted: learnerProfiles.profileCompleted })
    .from(learnerProfiles).where(eq(learnerProfiles.userId, userId)).limit(1);
  const [careerGoal] = profile
    ? await database.select({ targetRole: careerGoals.targetRole }).from(careerGoals)
      .where(eq(careerGoals.learnerProfileId, profile.id)).limit(1)
    : [];

  const organizationRoles = await database.select({
    id: jobRoles.id,
    title: jobRoles.title,
  }).from(jobRoles).where(eq(jobRoles.organizationId, employee.organizationId));
  const savedTarget = careerGoal?.targetRole?.trim() || employee.careerGoal?.trim() || "";
  const targetById = savedTarget ? organizationRoles.find((role) => role.id === savedTarget) : undefined;
  const legacyTitleMatches = savedTarget && !targetById
    ? organizationRoles.filter((role) => normalized(role.title) === normalized(savedTarget))
    : [];
  const targetRole = targetById
    ?? (legacyTitleMatches.length === 1 ? legacyTitleMatches[0] : undefined)
    ?? (!savedTarget ? organizationRoles.find((role) => role.id === employee.jobRoleId) : undefined);
  const currentRole = organizationRoles.find((role) => role.id === employee.jobRoleId) ?? null;
  if (!targetRole) return { employee, currentRole, targetRole: null, roles: organizationRoles, roleRequirementsConfigured: false, competencies: [], history: [], assessmentHistory: [], catalog: [] };

  const [competencyRows, employeeScores, requirements, enrollmentRows, attempts, catalog] = await Promise.all([
    database.select({ id: competencies.id, name: competencies.name })
      .from(competencies),
    database.select({ competencyId: employeeCompetencies.competencyId, score: employeeCompetencies.currentScore,
      targetLevel: employeeCompetencies.targetLevel, confidence: employeeCompetencies.confidenceScore,
      lastAssessedAt: employeeCompetencies.lastAssessedAt })
      .from(employeeCompetencies).where(eq(employeeCompetencies.employeeId, employee.id)),
    database.select({ competencyId: roleCompetencies.competencyId, requiredLevel: roleCompetencies.requiredLevel,
      weight: roleCompetencies.weight })
      .from(roleCompetencies).where(eq(roleCompetencies.jobRoleId, targetRole.id)),
    database.select({ courseId: enrollments.courseId, status: enrollments.status, enrolledAt: enrollments.enrolledAt,
      completedAt: enrollments.completedAt, progressPercent: learningProgress.completionPercent,
      learningHours: learningProgress.learningHours })
      .from(enrollments).leftJoin(learningProgress, eq(learningProgress.enrollmentId, enrollments.id))
      .where(eq(enrollments.employeeId, employee.id)),
    database.select({ assessmentId: assessmentAttempts.assessmentId, title: assessments.title,
      status: assessmentAttempts.status, scorePercent: assessmentAttempts.scorePercent,
      startedAt: assessmentAttempts.startedAt, submittedAt: assessmentAttempts.submittedAt })
      .from(assessmentAttempts).innerJoin(assessments, eq(assessments.id, assessmentAttempts.assessmentId))
      .where(eq(assessmentAttempts.employeeId, employee.id)),
    database.select({ id: courses.id, title: courses.title, externalId: courses.externalId,
      sourceExternalId: courses.sourceExternalId, isAvailable: courses.isAvailable })
      .from(courses).where(and(eq(courses.isAvailable, true))),
  ]);

  const scoresById = new Map(employeeScores.map((row) => [row.competencyId, row]));
  const requirementsById = new Map(requirements.map((row) => [row.competencyId, row]));
  const liveCompetencies = competencyRows.flatMap((competency) => {
    const requirement = requirementsById.get(competency.id);
    if (!requirement) return [];
    const current = scoresById.get(competency.id);
    const assessed = Boolean(current?.lastAssessedAt);
    const currentScore = assessed && current ? numeric(current.score, 0) : null;
    const requiredScore = requirement.requiredLevel;
    const researchCompetencyId = APPLICATION_TO_RESEARCH[competency.id] ?? NAME_TO_RESEARCH[normalized(competency.name)];
    const importance = researchCompetencyId ? RESEARCH_IMPORTANCE[researchCompetencyId] ?? null : null;
    const { gap, priorityScore, priority } = calculateResearchGapPriority({
      currentScore,
      requiredScore,
      roleWeight: numeric(requirement.weight, 1),
      importance,
    });
    return [{
      competencyId: competency.id,
      competency: competency.name,
      currentScore,
      requiredScore,
      gap,
      assessed,
      roleWeight: numeric(requirement.weight, 1),
      importance,
      priorityScore,
      priority,
      confidence: numeric(current?.confidence, 0),
      lastAssessedAt: current?.lastAssessedAt?.toISOString() ?? null,
      targetLevel: current?.targetLevel ?? requirement.requiredLevel,
      inTargetRole: true,
      researchCompetencyId: researchCompetencyId ?? null,
    }];
  });
  const assessedRoleWeight = liveCompetencies
    .filter((item) => item.assessed)
    .reduce((sum, item) => sum + item.roleWeight, 0);
  const roleReadiness = liveCompetencies.length > 0 && liveCompetencies.every((item) => item.assessed) && assessedRoleWeight > 0
    ? liveCompetencies.reduce((sum, item) => sum + Math.min((item.currentScore ?? 0) / Math.max(item.requiredScore, 1), 1) * item.roleWeight, 0) / assessedRoleWeight * 100
    : null;

  return {
    employee,
    profileCompleted: profile?.profileCompleted ?? false,
    currentRole,
    targetRole,
    roles: organizationRoles,
    roleRequirementsConfigured: requirements.length > 0,
    roleReadiness,
    competencies: liveCompetencies,
    history: enrollmentRows.map((row) => ({
      course_id: row.courseId,
      status: row.status,
      progress_percent: row.progressPercent ?? 0,
      learning_hours: row.learningHours ?? "0",
      enrolled_at: row.enrolledAt.toISOString(),
      completed_at: row.completedAt?.toISOString() ?? null,
    })),
    assessmentHistory: attempts.map((row) => ({
      assessment_id: row.assessmentId,
      title: row.title,
      status: row.status,
      score_percent: row.scorePercent,
      started_at: row.startedAt.toISOString(),
      submitted_at: row.submittedAt?.toISOString() ?? null,
    })),
    catalog,
  };
}

export function mapRecommendationsToAvailableCourses(recommendations: unknown, catalog: Array<{
  id: string; title: string; externalId: string | null; sourceExternalId: string | null; isAvailable: boolean;
}>, history: Array<{ course_id: string; status: string; progress_percent: number }>) {
  if (!recommendations || typeof recommendations !== "object") return recommendations;
  const payload = recommendations as { recommendations?: unknown };
  if (!Array.isArray(payload.recommendations)) return recommendations;
  const byExternalId = new Map<string, (typeof catalog)[number]>();
  const byTitle = new Map(catalog.map((course) => [normalized(course.title), course]));
  for (const course of catalog) {
    for (const key of [course.id, course.externalId, course.sourceExternalId]) {
      if (key) byExternalId.set(key.toLocaleLowerCase("en"), course);
    }
  }
  const completed = new Set(history.filter((item) => item.status.toLowerCase() === "completed" || item.progress_percent >= 100).map((item) => item.course_id));
  const filtered = payload.recommendations.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const recommendation = item as Record<string, unknown>;
    const externalCourseId = String(recommendation.course_id ?? "");
    const course = byExternalId.get(externalCourseId.toLocaleLowerCase("en"))
      ?? byTitle.get(normalized(String(recommendation.course_title ?? recommendation.title ?? "")));
    if (!course || !course.isAvailable || completed.has(course.id)) return [];
    return [{ ...recommendation, course_id: course.id, course_title: course.title, research_course_id: externalCourseId }];
  });
  return { ...payload, count: filtered.length, recommendations: filtered };
}
