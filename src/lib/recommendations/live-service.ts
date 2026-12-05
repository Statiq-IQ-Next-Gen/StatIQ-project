import { getNextgenEngineUrl } from "@/lib/nextgen-url";
import { loadMySqlRecommendationData, mapRecommendationsToAvailableCourses } from "@/lib/recommendations/mysql-live-data";

const finiteNumber = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);

function isLiveGapRow(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== "object") return false;
  const row = value as Record<string, unknown>;
  return typeof row.competency_id === "string"
    && typeof row.name === "string"
    && typeof row.assessed === "boolean"
    && finiteNumber(row.required_score)
    && (row.current_score === null || finiteNumber(row.current_score))
    && (row.gap === null || finiteNumber(row.gap))
    && (row.priority_score === null || finiteNumber(row.priority_score))
    && (row.priority_level === null || ["High", "Medium", "Low", "No Gap"].includes(String(row.priority_level)))
    && Array.isArray(row.assessment_evidence);
}

export type LiveRecommendationResult =
  | { ok: true; status: 200; data: Record<string, unknown> }
  | { ok: false; status: number; error: string };

export type LiveSkillGapAnalysis = {
  learner: { id: string; name: string; designation: string | null };
  currentRole: { id: string; title: string } | null;
  targetRole: { id: string; title: string };
  roles: Array<{ id: string; title: string }>;
  gaps: Array<{
    competencyId: string;
    researchCompetencyId: string | null;
    name: string;
    domain: string;
    currentScore: number | null;
    targetScore: number;
    gap: number | null;
    assessed: boolean;
    priority: number | null;
    priorityScore: number | null;
    importance: number | null;
    assessmentEvidence: unknown[];
  }>;
  roleReadiness: number | null;
  assessmentCoverage: { assessed: number; unassessed: number; total: number; percentage: number };
  source: string;
};

export type LiveSkillGapResult =
  | { ok: true; status: 200; data: LiveSkillGapAnalysis }
  | { ok: false; status: number; error: string; roles?: Array<{ id: string; title: string }>; currentRole?: { id: string; title: string } | null; targetRole?: { id: string; title: string } | null };

/** Sends authenticated MySQL-derived competency evidence through the original Python gap formula. */
export async function getLiveSkillGapsForLearner(
  userId: string,
  preloadedData?: Awaited<ReturnType<typeof loadMySqlRecommendationData>>,
): Promise<LiveSkillGapResult> {
  let data: Awaited<ReturnType<typeof loadMySqlRecommendationData>>;
  try {
    data = preloadedData === undefined ? await loadMySqlRecommendationData(userId) : preloadedData;
  } catch {
    console.error("Failed to read MySQL learner skill-gap data");
    return { ok: false, status: 503, error: "Learner data is temporarily unavailable" };
  }
  if (!data) return { ok: false, status: 404, error: "Learner profile is not linked to an employee record" };
  if (!data.targetRole) return {
    ok: false, status: 409, error: "Choose a configured target role before viewing skill gaps",
    currentRole: data.currentRole, roles: data.roles, targetRole: null,
  };
  if (!data.roleRequirementsConfigured) return {
    ok: false, status: 409, error: "This target role has no competency requirements configured",
    currentRole: data.currentRole, roles: data.roles, targetRole: data.targetRole,
  };

  const token = process.env.NEXTGEN_ENGINE_TOKEN;
  if (!token) return { ok: false, status: 503, error: "Skill-gap service is not configured" };
  try {
    const response = await fetch(`${getNextgenEngineUrl()}/api/v1/live-skill-gaps`, {
      method: "POST",
      headers: { Accept: "application/json", "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
      body: JSON.stringify({
        learner_id: data.employee.id,
        target_role_id: data.targetRole.id,
        target_role: data.targetRole.title,
        competencies: data.competencies.map((item) => ({
          competency_id: item.competencyId,
          research_competency_id: item.researchCompetencyId,
          name: item.competency,
          domain: "Role competency",
          current_score: item.currentScore,
          required_score: item.requiredScore,
          role_weight: item.roleWeight,
          importance: item.importance,
          assessment_evidence: item.lastAssessedAt ? [{ last_assessed_at: item.lastAssessedAt }] : [],
        })),
      }),
    });
    if (!response.ok) {
      console.error("NextGen live skill-gap request failed", { status: response.status });
      return { ok: false, status: response.status === 422 ? 422 : 502, error: "Skill-gap calculation is temporarily unavailable", currentRole: data.currentRole, roles: data.roles, targetRole: data.targetRole };
    }
    const calculated = await response.json() as {
      learner_id?: unknown;
      target_role_id?: unknown;
      status?: unknown;
      gaps: Array<Record<string, unknown>>;
      positive_gaps?: unknown;
      strengths?: unknown;
      unassessed_competencies?: unknown;
      role_readiness: number | null;
      assessment_coverage: LiveSkillGapAnalysis["assessmentCoverage"];
      source: string;
    };
    const coverage = calculated.assessment_coverage;
    const coverageValid = coverage && Number.isInteger(coverage.assessed) && coverage.assessed >= 0
      && Number.isInteger(coverage.unassessed) && coverage.unassessed >= 0
      && Number.isInteger(coverage.total) && coverage.total === coverage.assessed + coverage.unassessed
      && finiteNumber(coverage.percentage) && coverage.percentage >= 0 && coverage.percentage <= 100;
    if (calculated.learner_id !== data.employee.id || calculated.target_role_id !== data.targetRole.id
      || calculated.status !== (coverage?.assessed ? "calculated" : "awaiting_assessment")
      || !Array.isArray(calculated.gaps) || !calculated.gaps.every(isLiveGapRow)
      || !Array.isArray(calculated.positive_gaps) || !calculated.positive_gaps.every(isLiveGapRow)
      || !Array.isArray(calculated.strengths) || !calculated.strengths.every(isLiveGapRow)
      || !Array.isArray(calculated.unassessed_competencies) || !calculated.unassessed_competencies.every(isLiveGapRow)
      || !coverageValid || (calculated.role_readiness !== null && (!finiteNumber(calculated.role_readiness)
        || calculated.role_readiness < 0 || calculated.role_readiness > 100)) || typeof calculated.source !== "string") {
      console.error("NextGen live skill-gap response contract was invalid");
      return { ok: false, status: 502, error: "Skill-gap calculation returned an invalid response", currentRole: data.currentRole, roles: data.roles, targetRole: data.targetRole };
    }
    const gaps = calculated.gaps.map((row) => ({
      competencyId: String(row.competency_id),
      researchCompetencyId: row.research_competency_id == null ? null : String(row.research_competency_id),
      name: String(row.name),
      domain: String(row.domain ?? "Role competency"),
      currentScore: typeof row.current_score === "number" ? row.current_score : null,
      targetScore: Number(row.required_score),
      gap: typeof row.gap === "number" ? row.gap : null,
      assessed: row.assessed === true,
      priority: row.priority_level === "High" ? 3 : row.priority_level === "Medium" ? 2 : row.priority_level === "Low" ? 1 : row.priority_level === "No Gap" ? 0 : null,
      priorityScore: typeof row.priority_score === "number" ? row.priority_score : null,
      importance: typeof row.importance === "number" ? row.importance : null,
      assessmentEvidence: Array.isArray(row.assessment_evidence) ? row.assessment_evidence : [],
    }));
    return {
      ok: true,
      status: 200,
      data: {
        learner: { id: data.employee.id, name: data.employee.name, designation: data.employee.designation },
        currentRole: data.currentRole,
        targetRole: data.targetRole,
        roles: data.roles,
        gaps,
        roleReadiness: typeof calculated.role_readiness === "number" ? calculated.role_readiness : null,
        assessmentCoverage: calculated.assessment_coverage,
        source: calculated.source,
      },
    };
  } catch {
    console.error("NextGen live skill-gap request failed");
    return { ok: false, status: 502, error: "Skill-gap service is temporarily unavailable", currentRole: data.currentRole, roles: data.roles, targetRole: data.targetRole };
  }
}

export async function getLiveRecommendationsForLearner(
  userId: string,
  requestedLimit = 5,
  preloadedData?: Awaited<ReturnType<typeof loadMySqlRecommendationData>>,
): Promise<LiveRecommendationResult> {
  let data: Awaited<ReturnType<typeof loadMySqlRecommendationData>>;
  try {
    data = preloadedData === undefined ? await loadMySqlRecommendationData(userId) : preloadedData;
  } catch {
    console.error("Failed to read MySQL learner recommendation data");
    return { ok: false, status: 503, error: "Learner data is temporarily unavailable" };
  }
  if (!data) return { ok: false, status: 404, error: "Learner profile is not linked to an employee record" };
  if (!data.targetRole) return { ok: false, status: 409, error: "Choose a configured target role before requesting recommendations" };
  if (!data.roleRequirementsConfigured) return { ok: false, status: 409, error: "This target role has no competency requirements configured" };
  const assessed = data.competencies.filter((item) => item.assessed && item.currentScore !== null);
  if (assessed.length === 0) return { ok: false, status: 409, error: "Complete a competency assessment to establish a baseline before requesting personalized recommendations" };
  const token = process.env.NEXTGEN_ENGINE_TOKEN;
  if (!token) return { ok: false, status: 503, error: "Recommendation service is not configured" };
  const limit = Number.isFinite(requestedLimit) ? Math.max(1, Math.min(Math.floor(requestedLimit), 20)) : 5;

  const submittedCompetencyIds = new Set(data.competencies.map((item) => item.competencyId));
  const submittedCourses = data.catalog
    .map((course) => ({
      id: course.id,
      title: course.title,
      difficulty: course.difficulty ?? "UNKNOWN",
      durationHours: course.durationHours ?? null,
      prerequisites: Array.isArray(course.prerequisites) ? course.prerequisites : [],
      competencyMappings: course.competencyMappings.filter((mapping) => submittedCompetencyIds.has(mapping.competencyId)),
    }))
    .filter((course) => course.competencyMappings.length > 0);

  try {
    const response = await fetch(`${getNextgenEngineUrl()}/api/v1/live-recommendations`, {
      method: "POST",
      headers: { Accept: "application/json", "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      cache: "no-store",
      signal: AbortSignal.timeout(20_000),
      body: JSON.stringify({
        learner_id: data.employee.id,
        target_role_id: data.targetRole.id,
        competencies: data.competencies.map((item) => ({
          competencyId: item.competencyId,
          competency: item.competency,
          currentScore: item.currentScore,
          requiredScore: item.requiredScore,
          roleWeight: item.roleWeight,
          importance: item.importance,
          researchCompetencyId: item.researchCompetencyId,
          assessed: item.assessed,
        })),
        courses: submittedCourses,
        learning_history: data.history,
        limit,
      }),
    });
    if (!response.ok) {
      console.error("NextGen recommendation request failed", { status: response.status });
      return { ok: false, status: 502, error: "Recommendation service is temporarily unavailable" };
    }
    const engineResult = await response.json() as { learner_id?: unknown; target_role_id?: unknown; status?: unknown; count?: unknown; recommendations?: unknown };
    if (engineResult.learner_id !== data.employee.id || engineResult.target_role_id !== data.targetRole.id
      || engineResult.status !== "calculated" || !Array.isArray(engineResult.recommendations)
      || !Number.isInteger(engineResult.count) || engineResult.count !== engineResult.recommendations.length
      || !engineResult.recommendations.every((item) => {
        if (!item || typeof item !== "object") return false;
        const result = item as Record<string, unknown>;
        return typeof result.course_id === "string" && typeof result.course_title === "string"
          && typeof result.application_competency_id === "string" && finiteNumber(result.current_score)
          && finiteNumber(result.required_score) && finiteNumber(result.gap_score)
          && finiteNumber(result.final_score) && Number.isInteger(result.rank)
          && typeof result.recommendation_reason === "string";
      })) {
      console.error("NextGen recommendation response contract was invalid");
      return { ok: false, status: 502, error: "Recommendation service returned an invalid response" };
    }
    const recommendations = mapRecommendationsToAvailableCourses(engineResult, data.catalog, data.history);
    if (!recommendations || typeof recommendations !== "object" || !Array.isArray((recommendations as { recommendations?: unknown }).recommendations)) {
      console.error("NextGen recommendations did not match the available course catalogue");
      return { ok: false, status: 502, error: "Recommendation results did not match available courses" };
    }
    return {
      ok: true,
      status: 200,
      data: {
        success: true,
        learner: { id: data.employee.id, name: data.employee.name, designation: data.employee.designation, targetRoleId: data.targetRole.id, targetRole: data.targetRole.title },
        recommendations,
        metadata: {
          source: "MySQL learner competency and history + StatIQ AI research methodology",
          liveCompetencyCount: assessed.length,
          learningHistoryCount: data.history.length,
          assessmentHistoryCount: data.assessmentHistory.length,
          generatedAt: new Date().toISOString(),
        },
      },
    };
  } catch {
    console.error("NextGen live recommendation request failed");
    return { ok: false, status: 502, error: "Recommendation service is temporarily unavailable" };
  }
}
