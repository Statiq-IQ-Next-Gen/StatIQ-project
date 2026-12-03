import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/recommendations/mysql-live-data", () => ({
  loadMySqlRecommendationData: vi.fn(),
  mapRecommendationsToAvailableCourses: vi.fn(),
}));

import { loadMySqlRecommendationData } from "@/lib/recommendations/mysql-live-data";
import { getLiveRecommendationsForLearner, getLiveSkillGapsForLearner } from "@/lib/recommendations/live-service";
import { mapRecommendationsToAvailableCourses } from "@/lib/recommendations/mysql-live-data";

const learnerData = {
  employee: { id: "employee-1", name: "Test Learner", designation: null },
  currentRole: { id: "role-current", title: "Learner" },
  targetRole: { id: "role-target", title: "Data Analyst" },
  roles: [{ id: "role-target", title: "Data Analyst" }],
  roleRequirementsConfigured: true,
  competencies: [{
    competencyId: "app-survey", researchCompetencyId: "STAT001", competency: "Survey Design",
    currentScore: 45, requiredScore: 80, gap: 35, assessed: true, roleWeight: 1,
    importance: 5, priorityScore: 175, priority: 3, confidence: 0.9,
    lastAssessedAt: "2026-01-01T00:00:00.000Z", targetLevel: 80, inTargetRole: true,
  }],
  history: [], assessmentHistory: [], catalog: [],
};

describe("live skill-gap integration", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("sends authenticated MySQL evidence to NextGen and maps its original calculation", async () => {
    vi.mocked(loadMySqlRecommendationData).mockResolvedValue(learnerData as never);
    vi.stubEnv("NEXTGEN_ENGINE_URL", "http://statiq-nextgen.railway.internal:8000");
    vi.stubEnv("RAILWAY_ENVIRONMENT", "production");
    vi.stubEnv("NEXTGEN_ENGINE_TOKEN", "test-token");
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      learner_id: "employee-1", target_role_id: "role-target", status: "calculated",
      gaps: [{
        competency_id: "app-survey", research_competency_id: "STAT001", name: "Survey Design",
        domain: "Role competency", current_score: 45, required_score: 80, gap: 35,
        role_weight: 1, importance: 5, priority_score: 175, priority_level: "High",
        assessed: true, assessment_evidence: [{ last_assessed_at: "2026-01-01T00:00:00.000Z" }],
      }],
      positive_gaps: [], strengths: [], unassessed_competencies: [],
      role_readiness: 56.25,
      assessment_coverage: { assessed: 1, unassessed: 0, total: 1, percentage: 100 },
      source: "original research methodology",
    }), { status: 200, headers: { "Content-Type": "application/json" } }));
    vi.stubGlobal("fetch", fetchMock);

    const result = await getLiveSkillGapsForLearner("user-1");
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.gaps[0]).toMatchObject({ gap: 35, priorityScore: 175, priority: 3, assessed: true });
    expect(result.data.roleReadiness).toBe(56.25);
    const [url, request] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("http://statiq-nextgen.railway.internal:8000/api/v1/live-skill-gaps");
    expect((request.headers as Record<string, string>).Authorization).toBe("Bearer test-token");
    expect(JSON.parse(String(request.body)).competencies[0]).toMatchObject({
      competency_id: "app-survey", research_competency_id: "STAT001", current_score: 45, required_score: 80,
    });
  });

  it("sends actual application course IDs and competency mappings to live ranking", async () => {
    const courseId = "c0e3d368-9de3-4ac5-bd7c-02e35a8ff00e";
    const course = { id: courseId, title: "Survey Design", externalId: null, sourceExternalId: null,
      isAvailable: true, difficulty: "BEGINNER", competencyMappings: [{ competencyId: "app-survey", coverageWeight: 1 }] };
    vi.mocked(loadMySqlRecommendationData).mockResolvedValue({ ...learnerData, catalog: [course] } as never);
    vi.mocked(mapRecommendationsToAvailableCourses).mockReturnValue({ recommendations: [{ course_id: courseId }] } as never);
    vi.stubEnv("NEXTGEN_ENGINE_URL", "http://statiq-nextgen.railway.internal:8000");
    vi.stubEnv("RAILWAY_ENVIRONMENT", "production");
    vi.stubEnv("NEXTGEN_ENGINE_TOKEN", "test-token");
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ learner_id: "employee-1", target_role_id: "role-target",
      status: "calculated", count: 1, recommendations: [{ course_id: courseId, course_title: "Survey Design",
        application_competency_id: "app-survey", current_score: 45, required_score: 80, gap_score: 35,
        final_score: 89, rank: 1, recommendation_reason: "matches the gap" }] }), {
      status: 200, headers: { "Content-Type": "application/json" },
    }));
    vi.stubGlobal("fetch", fetchMock);

    const result = await getLiveRecommendationsForLearner("user-1");
    expect(result.ok).toBe(true);
    const [url, request] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("http://statiq-nextgen.railway.internal:8000/api/v1/live-recommendations");
    expect((request.headers as Record<string, string>).Authorization).toBe("Bearer test-token");
    const body = JSON.parse(String(request.body));
    expect(body.courses).toEqual([expect.objectContaining({ id: courseId, competencyMappings: course.competencyMappings })]);
    expect(body.competencies).toEqual([expect.objectContaining({ competencyId: "app-survey", currentScore: 45 })]);
    expect(body.learning_history).toEqual([]);
  });

  it("filters multi-competency course mappings to only target-role competencies submitted to NextGen", async () => {
    const courseId = "c-multi-role";
    const multiCourse = {
      id: courseId,
      title: "Applied Analytics",
      externalId: null,
      sourceExternalId: null,
      isAvailable: true,
      difficulty: "INTERMEDIATE",
      durationHours: 14,
      prerequisites: [],
      competencyMappings: [
        { competencyId: "app-survey", coverageWeight: 0.7 },
        { competencyId: "comp-outside-role", coverageWeight: 0.5 },
      ],
    };
    vi.mocked(loadMySqlRecommendationData).mockResolvedValue({ ...learnerData, catalog: [multiCourse] } as never);
    vi.mocked(mapRecommendationsToAvailableCourses).mockReturnValue({ recommendations: [{ course_id: courseId }] } as never);
    vi.stubEnv("NEXTGEN_ENGINE_URL", "http://statiq-nextgen.railway.internal:8000");
    vi.stubEnv("NEXTGEN_ENGINE_TOKEN", "test-token");
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      learner_id: "employee-1",
      target_role_id: "role-target",
      status: "calculated",
      count: 1,
      recommendations: [{
        course_id: courseId,
        course_title: "Applied Analytics",
        application_competency_id: "app-survey",
        current_score: 45,
        required_score: 80,
        gap_score: 35,
        final_score: 84,
        rank: 1,
        recommendation_reason: "matches the gap",
      }],
    }), { status: 200, headers: { "Content-Type": "application/json" } }));
    vi.stubGlobal("fetch", fetchMock);

    const result = await getLiveRecommendationsForLearner("user-1");
    expect(result.ok).toBe(true);
    const [, request] = fetchMock.mock.calls[0] as [string, RequestInit];
    const body = JSON.parse(String(request.body));
    expect(body.courses[0].competencyMappings).toEqual([{ competencyId: "app-survey", coverageWeight: 0.7 }]);
  });
});
