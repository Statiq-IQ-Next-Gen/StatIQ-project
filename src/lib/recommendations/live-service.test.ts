import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/recommendations/mysql-live-data", () => ({
  loadMySqlRecommendationData: vi.fn(),
  mapRecommendationsToAvailableCourses: vi.fn(),
}));

import { loadMySqlRecommendationData } from "@/lib/recommendations/mysql-live-data";
import { getLiveSkillGapsForLearner } from "@/lib/recommendations/live-service";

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
      gaps: [{
        competency_id: "app-survey", research_competency_id: "STAT001", name: "Survey Design",
        domain: "Role competency", current_score: 45, required_score: 80, gap: 35,
        role_weight: 1, importance: 5, priority_score: 175, priority_level: "High",
        assessed: true, assessment_evidence: [{ last_assessed_at: "2026-01-01T00:00:00.000Z" }],
      }],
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
});
