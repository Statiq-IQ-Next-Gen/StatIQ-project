import { NextResponse } from "next/server";
import { hasDb } from "@/db/client";
import { getSession } from "@/lib/auth/session";
import { getNextgenEngineUrl } from "@/lib/nextgen-url";
import { loadMySqlRecommendationData, mapRecommendationsToAvailableCourses } from "@/lib/recommendations/mysql-live-data";

export async function GET() {
  try {
    const session = await getSession();
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (session.role !== "LEARNER") return NextResponse.json({ error: "Learner account required" }, { status: 403 });
    if (!hasDb()) return NextResponse.json({ error: "Learner data is unavailable" }, { status: 503 });

    const data = await loadMySqlRecommendationData(session.id);
    if (!data) return NextResponse.json({ error: "Learner profile is not linked to an employee record" }, { status: 404 });
    if (!data.targetRole) return NextResponse.json({ error: "Choose a configured target role before viewing skill gaps" }, { status: 409 });

    let recommendationList: Array<Record<string, unknown>> = [];
    const token = process.env.NEXTGEN_ENGINE_TOKEN;
    if (token) {
      try {
        const response = await fetch(`${getNextgenEngineUrl()}/api/v1/live-recommendations`, {
          method: "POST",
          headers: { Accept: "application/json", "Content-Type": "application/json", Authorization: `Bearer ${token}` },
          cache: "no-store",
          signal: AbortSignal.timeout(15_000),
          body: JSON.stringify({
            learner_id: data.employee.id,
            role: data.targetRole.id,
            competencies: data.competencies,
            learning_history: data.history,
            assessment_history: data.assessmentHistory,
            limit: 10,
          }),
        });
        if (response.ok) {
          const engineResult = await response.json();
          const mapped = mapRecommendationsToAvailableCourses(engineResult, data.catalog, data.history) as { recommendations?: Array<Record<string, unknown>> };
          recommendationList = mapped.recommendations ?? [];
        }
      } catch {
        // Verified SQL gaps remain useful when the private research service is unavailable.
      }
    }

    const gaps = data.competencies.map((competency) => {
      const match = recommendationList.find((recommendation) =>
        recommendation.application_competency_id === competency.competencyId
        || recommendation.research_competency_id === competency.researchCompetencyId,
      );
      const gap = Math.max(0, competency.requiredScore - competency.currentScore);
      return {
        competencyId: competency.competencyId,
        name: competency.competency,
        domain: "Role competency",
        currentScore: Math.round(competency.currentScore),
        targetScore: Math.round(competency.requiredScore),
        gap: Math.round(gap),
        priority: gap > 30 ? 3 : gap > 10 ? 2 : gap > 0 ? 1 : 0,
        priorityScore: competency.priorityScore,
        recommendation: match ? {
          courseId: match.course_id,
          courseTitle: match.course_title,
          researchCourseId: match.research_course_id,
          finalScore: match.final_score,
          reason: match.recommendation_reason ?? match.reason,
        } : null,
      };
    });

    const topGaps = gaps.filter((gap) => gap.gap > 0).sort((a, b) => b.gap - a.gap).slice(0, 3).map((gap) => gap.name);
    const explanation = topGaps.length
      ? `To advance toward ${data.targetRole.title}, prioritize addressing these competency gaps: ${topGaps.join(", ")}.`
      : `Your MySQL competency scores currently meet the configured requirements for ${data.targetRole.title}.`;

    return NextResponse.json({
      success: true,
      learner: { id: data.employee.id, name: data.employee.name, designation: data.employee.designation, targetRoleId: data.targetRole.id },
      gaps,
      explanation,
      metadata: { source: "MySQL learner profile and competency records", assessmentHistoryCount: data.assessmentHistory.length },
    });
  } catch {
    console.error("NextGen skill gap API failed");
    return NextResponse.json({ error: "Could not load learner skill gaps" }, { status: 500 });
  }
}
