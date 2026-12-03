import { and, desc, eq, inArray } from "drizzle-orm";
import { getDb, hasDb } from "@/db/client";
import {
  assessmentAttempts,
  assessmentQuestions,
  assessments,
  competencies,
  employeeCompetencies,
  jobRoles,
  questions,
  roleCompetencies,
} from "@/db/schema";
import { validateProductionQuestion, type ValidatedQuestion } from "@/lib/assessment/question-bank";

export interface CompetencyCoverageItem {
  competencyId: string;
  competencyName: string;
  requiredLevel: number;
  questionCount: number;
}

export interface UncoveredCompetencyItem {
  competencyId: string;
  competencyName: string;
  requiredLevel: number;
  reason: "NO_APPROVED_QUESTIONS";
}

export interface PreparedRoleBaseline {
  assessmentId: string | null;
  assessmentKind: "BASELINE_ROLE" | "SUPPLEMENTARY_ROLE" | "NONE";
  title: string;
  targetRoleId: string;
  targetRoleTitle: string;
  version: number;
  questionCount: number;
  timeLimitMinutes: number;
  reused: boolean;
  allCompetenciesAlreadyAssessed: boolean;
  coveredCompetencies: CompetencyCoverageItem[];
  uncoveredCompetencies: UncoveredCompetencyItem[];
}

const DIFFICULTY_ORDER: Record<string, number> = {
  BEGINNER: 0,
  EASY: 0,
  INTERMEDIATE: 1,
  MEDIUM: 1,
  ADVANCED: 2,
  HARD: 2,
};

/** Select a balanced, duplicate-free question set across all target competencies. */
export function selectBalancedQuestionsForCompetencies(
  candidates: ValidatedQuestion[],
  targetCompetencyIds: string[],
  maxPerCompetency = 3,
  maxTotal = 18,
): ValidatedQuestion[] {
  const seen = new Set<string>();
  const byCompetency = new Map<string, ValidatedQuestion[]>();

  for (const q of candidates) {
    if (seen.has(q.id)) continue;
    seen.add(q.id);
    const list = byCompetency.get(q.competencyId) ?? [];
    list.push(q);
    byCompetency.set(q.competencyId, list);
  }

  for (const list of byCompetency.values()) {
    list.sort((a, b) => {
      const diffA = DIFFICULTY_ORDER[a.difficulty.toUpperCase()] ?? 1;
      const diffB = DIFFICULTY_ORDER[b.difficulty.toUpperCase()] ?? 1;
      if (diffA !== diffB) return diffA - diffB;
      return a.id.localeCompare(b.id);
    });
  }

  const selected: ValidatedQuestion[] = [];
  const chosenIds = new Set<string>();
  const perCompetencyCap = Math.max(
    1,
    Math.min(maxPerCompetency, Math.floor(maxTotal / Math.max(1, targetCompetencyIds.length)) || 1),
  );

  for (let round = 0; round < perCompetencyCap; round += 1) {
    for (const competencyId of targetCompetencyIds) {
      if (selected.length >= maxTotal) break;
      const pool = byCompetency.get(competencyId) ?? [];
      const pick = pool[round];
      if (pick && !chosenIds.has(pick.id)) {
        selected.push(pick);
        chosenIds.add(pick.id);
      }
    }
  }

  return selected;
}

/** Creates or reuses an unsubmitted role-specific baseline assessment tied to the learner and target role. */
export async function prepareRoleBaselineAssessmentForLearner(input: {
  employeeId: string;
  organizationId: string;
  targetRoleId: string;
  forceNew?: boolean;
}): Promise<PreparedRoleBaseline> {
  if (!hasDb()) {
    throw new Error("MySQL database is required to prepare a live baseline assessment.");
  }

  const database = getDb();
  const [role] = await database
    .select({ id: jobRoles.id, title: jobRoles.title })
    .from(jobRoles)
    .where(and(eq(jobRoles.id, input.targetRoleId), eq(jobRoles.organizationId, input.organizationId)))
    .limit(1);

  if (!role) {
    throw new Error("Target role was not found in your organization.");
  }

  const requirements = await database
    .select({
      competencyId: roleCompetencies.competencyId,
      competencyName: competencies.name,
      requiredLevel: roleCompetencies.requiredLevel,
    })
    .from(roleCompetencies)
    .innerJoin(competencies, eq(competencies.id, roleCompetencies.competencyId))
    .where(eq(roleCompetencies.jobRoleId, role.id));

  if (requirements.length === 0) {
    return {
      assessmentId: null,
      assessmentKind: "NONE",
      title: `${role.title} — Baseline Assessment`,
      targetRoleId: role.id,
      targetRoleTitle: role.title,
      version: 0,
      questionCount: 0,
      timeLimitMinutes: 20,
      reused: false,
      allCompetenciesAlreadyAssessed: false,
      coveredCompetencies: [],
      uncoveredCompetencies: [],
    };
  }

  const existingScores = await database
    .select({
      competencyId: employeeCompetencies.competencyId,
      lastAssessedAt: employeeCompetencies.lastAssessedAt,
    })
    .from(employeeCompetencies)
    .where(eq(employeeCompetencies.employeeId, input.employeeId));

  const assessedIds = new Set(existingScores.filter((row) => Boolean(row.lastAssessedAt)).map((row) => row.competencyId));
  const unassessedRequirements = requirements.filter((req) => !assessedIds.has(req.competencyId));
  const allAssessed = unassessedRequirements.length === 0;

  if (allAssessed && !input.forceNew) {
    const existingAssessments = await database
      .select()
      .from(assessments)
      .where(and(eq(assessments.assignedEmployeeId, input.employeeId), eq(assessments.targetRoleId, role.id)))
      .orderBy(desc(assessments.version), desc(assessments.createdAt))
      .limit(1);

    const latest = existingAssessments[0];
    if (latest) {
      const latestCoverage = (latest.competencyCoverage as {
        coveredCompetencies?: CompetencyCoverageItem[];
        uncoveredCompetencies?: UncoveredCompetencyItem[];
      } | null) ?? {};
      const qCount = await database
        .select({ id: assessmentQuestions.id })
        .from(assessmentQuestions)
        .where(eq(assessmentQuestions.assessmentId, latest.id));

      return {
        assessmentId: latest.id,
        assessmentKind: (latest.assessmentKind as "BASELINE_ROLE" | "SUPPLEMENTARY_ROLE") || "BASELINE_ROLE",
        title: latest.title,
        targetRoleId: role.id,
        targetRoleTitle: role.title,
        version: latest.version,
        questionCount: qCount.length,
        timeLimitMinutes: latest.timeLimitMinutes ?? 20,
        reused: true,
        allCompetenciesAlreadyAssessed: true,
        coveredCompetencies: latestCoverage.coveredCompetencies ?? [],
        uncoveredCompetencies: latestCoverage.uncoveredCompetencies ?? [],
      };
    }
  }

  const targetRequirements = !allAssessed && unassessedRequirements.length < requirements.length && !input.forceNew
    ? unassessedRequirements
    : requirements;
  const assessmentKind: "BASELINE_ROLE" | "SUPPLEMENTARY_ROLE" =
    !allAssessed && unassessedRequirements.length < requirements.length && !input.forceNew
      ? "SUPPLEMENTARY_ROLE"
      : "BASELINE_ROLE";

  const targetCompIds = targetRequirements.map((r) => r.competencyId);
  const rawQuestions = await database
    .select()
    .from(questions)
    .where(and(inArray(questions.competencyId, targetCompIds), eq(questions.reviewStatus, "APPROVED")));

  const validQuestions = rawQuestions.flatMap((row) => {
    const validated = validateProductionQuestion(row);
    return validated ? [validated] : [];
  });

  const selected = selectBalancedQuestionsForCompetencies(validQuestions, targetCompIds, 3, 18);
  const selectedByComp = new Map<string, number>();
  for (const q of selected) {
    selectedByComp.set(q.competencyId, (selectedByComp.get(q.competencyId) ?? 0) + 1);
  }

  const coveredCompetencies: CompetencyCoverageItem[] = [];
  const uncoveredCompetencies: UncoveredCompetencyItem[] = [];
  for (const req of targetRequirements) {
    const count = selectedByComp.get(req.competencyId) ?? 0;
    if (count > 0) {
      coveredCompetencies.push({
        competencyId: req.competencyId,
        competencyName: req.competencyName,
        requiredLevel: req.requiredLevel,
        questionCount: count,
      });
    } else {
      uncoveredCompetencies.push({
        competencyId: req.competencyId,
        competencyName: req.competencyName,
        requiredLevel: req.requiredLevel,
        reason: "NO_APPROVED_QUESTIONS",
      });
    }
  }

  if (selected.length === 0) {
    return {
      assessmentId: null,
      assessmentKind: "NONE",
      title: `${role.title} — Baseline Assessment`,
      targetRoleId: role.id,
      targetRoleTitle: role.title,
      version: 0,
      questionCount: 0,
      timeLimitMinutes: 20,
      reused: false,
      allCompetenciesAlreadyAssessed: allAssessed,
      coveredCompetencies: [],
      uncoveredCompetencies,
    };
  }

  // Check if an unsubmitted personalized assessment already exists with the same kind & target role
  const existingForRole = await database
    .select()
    .from(assessments)
    .where(and(eq(assessments.assignedEmployeeId, input.employeeId), eq(assessments.targetRoleId, role.id)))
    .orderBy(desc(assessments.version), desc(assessments.createdAt));

  if (!input.forceNew && existingForRole.length > 0) {
    const latest = existingForRole[0];
    const [submittedAttempt] = await database
      .select({ id: assessmentAttempts.id })
      .from(assessmentAttempts)
      .where(and(
        eq(assessmentAttempts.assessmentId, latest.id),
        eq(assessmentAttempts.employeeId, input.employeeId),
        eq(assessmentAttempts.status, "SUBMITTED"),
      ))
      .limit(1);

    const existingQs = await database
      .select({ questionId: assessmentQuestions.questionId })
      .from(assessmentQuestions)
      .where(eq(assessmentQuestions.assessmentId, latest.id));

    const sameSet =
      existingQs.length === selected.length &&
      new Set(existingQs.map((x) => x.questionId)).size === selected.length &&
      selected.every((q) => existingQs.some((x) => x.questionId === q.id));

    if (!submittedAttempt && latest.assessmentKind === assessmentKind && sameSet) {
      return {
        assessmentId: latest.id,
        assessmentKind,
        title: latest.title,
        targetRoleId: role.id,
        targetRoleTitle: role.title,
        version: latest.version,
        questionCount: selected.length,
        timeLimitMinutes: latest.timeLimitMinutes ?? 20,
        reused: true,
        allCompetenciesAlreadyAssessed: allAssessed,
        coveredCompetencies,
        uncoveredCompetencies,
      };
    }
  }

  const nextVersion = (existingForRole[0]?.version ?? 0) + 1;
  const newAssessmentId = crypto.randomUUID();
  const title =
    assessmentKind === "SUPPLEMENTARY_ROLE"
      ? `${role.title} — Supplementary Baseline Assessment`
      : `${role.title} — Role Baseline Assessment`;
  const description =
    assessmentKind === "SUPPLEMENTARY_ROLE"
      ? `Covers newly required or unassessed competencies for ${role.title} (${coveredCompetencies.map((c) => c.competencyName).join(", ")}).`
      : `Dynamic role-specific baseline assessment covering required competencies for ${role.title} (${coveredCompetencies.map((c) => c.competencyName).join(", ")}).`;
  const timeLimitMinutes = Math.max(15, Math.min(45, selected.length * 2));

  await database.transaction(async (tx) => {
    await tx.insert(assessments).values({
      id: newAssessmentId,
      title,
      description,
      competencyId: null,
      assessmentKind,
      targetRoleId: role.id,
      assignedEmployeeId: input.employeeId,
      version: nextVersion,
      competencyCoverage: {
        roleId: role.id,
        roleTitle: role.title,
        coveredCompetencies,
        uncoveredCompetencies,
        selectedQuestionIds: selected.map((q) => q.id),
      },
      isAdaptive: false,
      timeLimitMinutes,
      passingScore: 60,
    });

    for (let i = 0; i < selected.length; i += 1) {
      await tx.insert(assessmentQuestions).values({
        id: crypto.randomUUID(),
        assessmentId: newAssessmentId,
        questionId: selected[i].id,
        orderIndex: i,
      });
    }
  });

  return {
    assessmentId: newAssessmentId,
    assessmentKind,
    title,
    targetRoleId: role.id,
    targetRoleTitle: role.title,
    version: nextVersion,
    questionCount: selected.length,
    timeLimitMinutes,
    reused: false,
    allCompetenciesAlreadyAssessed: allAssessed,
    coveredCompetencies,
    uncoveredCompetencies,
  };
}
