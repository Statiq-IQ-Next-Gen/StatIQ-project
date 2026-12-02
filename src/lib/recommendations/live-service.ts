import { getNextgenEngineUrl } from "@/lib/nextgen-url";
import { loadMySqlRecommendationData, mapRecommendationsToAvailableCourses } from "@/lib/recommendations/mysql-live-data";

export type LiveRecommendationResult =
  | { ok: true; status: 200; data: Record<string, unknown> }
  | { ok: false; status: number; error: string };

export async function getLiveRecommendationsForLearner(userId: string, requestedLimit = 5): Promise<LiveRecommendationResult> {
  let data: Awaited<ReturnType<typeof loadMySqlRecommendationData>>;
  try {
    data = await loadMySqlRecommendationData(userId);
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
  const byApplicationCourseId = new Map(data.catalog.map((course) => [course.id, course]));
  const researchHistory = data.history.map((item) => {
    const course = byApplicationCourseId.get(item.course_id);
    return {
      ...item,
      course_id: course?.sourceExternalId ?? course?.externalId ?? item.course_id,
    };
  });

  try {
    const response = await fetch(`${getNextgenEngineUrl()}/api/v1/live-recommendations`, {
      method: "POST",
      headers: { Accept: "application/json", "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      cache: "no-store",
      signal: AbortSignal.timeout(20_000),
      body: JSON.stringify({
        learner_id: data.employee.id,
        role: data.targetRole.id,
        competencies: assessed,
        learning_history: researchHistory,
        assessment_history: data.assessmentHistory,
        limit,
      }),
    });
    if (!response.ok) {
      console.error("NextGen recommendation request failed", { status: response.status });
      return { ok: false, status: 502, error: "Recommendation service is temporarily unavailable" };
    }
    const engineResult = await response.json();
    const recommendations = mapRecommendationsToAvailableCourses(engineResult, data.catalog, data.history);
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
