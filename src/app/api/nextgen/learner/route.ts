import { NextResponse } from "next/server";
import { hasDb } from "@/db/client";
import { getSession } from "@/lib/auth/session";
import { loadMySqlRecommendationData } from "@/lib/recommendations/mysql-live-data";
import { getLiveSkillGapsForLearner } from "@/lib/recommendations/live-service";

export async function GET() {
  try {
    const session = await getSession();

    if (!session) {
      return NextResponse.json(
        {
          error: "Unauthorized",
          message: "You must be logged in.",
        },
        { status: 401 }
      );
    }
    if (session.role !== "LEARNER") {
      return NextResponse.json(
        {
          error: "Learner account required",
        },
        { status: 403 }
      );
    }
    if (!hasDb()) return NextResponse.json({ error: "Learner data is unavailable" }, { status: 503 });
    const data = await loadMySqlRecommendationData(session.id);
    if (!data) return NextResponse.json({ error: "Learner profile is not linked to an employee record" }, { status: 404 });
    const analysis = await getLiveSkillGapsForLearner(session.id);
    if (!analysis.ok) return NextResponse.json({ error: analysis.error }, { status: analysis.status });
    const competencies = analysis.data.gaps;
    const gaps = analysis.data.gaps.filter((item) => item.assessed && item.gap !== null && item.gap > 0);

    return NextResponse.json({
      success: true,
      learner: {
        id: data.employee.id,
        userId: data.employee.userId,
        name: data.employee.name,
        designation: data.employee.designation,
        careerGoal: data.employee.careerGoal,
      },
      organization: {
        currentRole: analysis.data.currentRole,
        targetRole: analysis.data.targetRole,
      },
      competencies,
      gaps: {
        count: gaps.length,
        items: gaps,
      },
      metadata: {
        competencyCount: competencies.length,
        assessedCompetencyCount: analysis.data.assessmentCoverage.assessed,
        targetRoleCompetencyCount: analysis.data.assessmentCoverage.total,
        assessmentCoverage: analysis.data.assessmentCoverage,
        roleReadiness: analysis.data.roleReadiness,
        generatedAt: new Date().toISOString(),
        source: analysis.data.source,
      },
    });
  } catch (error) {
    console.error("Next Gen learner bridge error:", error);

    return NextResponse.json(
      {
        error: "Internal server error",
        message: "Failed to load learner intelligence.",
      },
      { status: 500 }
    );
  }
}
