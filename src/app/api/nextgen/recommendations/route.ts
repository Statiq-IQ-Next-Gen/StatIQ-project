import { NextResponse } from "next/server";
import { hasDb } from "@/db/client";
import { getSession } from "@/lib/auth/session";
import { getNextgenEngineUrl } from "@/lib/nextgen-url";
import { loadMySqlRecommendationData, mapRecommendationsToAvailableCourses } from "@/lib/recommendations/mysql-live-data";

export async function GET(request: Request) {
  try {
    const session = await getSession();
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (session.role !== "LEARNER") return NextResponse.json({ error: "Learner account required" }, { status: 403 });
    if (!hasDb()) return NextResponse.json({ error: "Recommendation data is unavailable" }, { status: 503 });

    const data = await loadMySqlRecommendationData(session.id);
    if (!data) return NextResponse.json({ error: "Learner profile is not linked to an employee record" }, { status: 404 });
    if (!data.targetRole) return NextResponse.json({ error: "Choose a configured target role before requesting recommendations" }, { status: 409 });

    const url = new URL(request.url);
    const requestedLimit = Number(url.searchParams.get("limit") ?? 5);
    const limit = Number.isFinite(requestedLimit) ? Math.max(1, Math.min(Math.floor(requestedLimit), 20)) : 5;
    const token = process.env.NEXTGEN_ENGINE_TOKEN;
    if (!token) return NextResponse.json({ error: "Recommendation service is not configured" }, { status: 503 });

    const response = await fetch(`${getNextgenEngineUrl()}/api/v1/live-recommendations`, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
      body: JSON.stringify({
        learner_id: data.employee.id,
        role: data.targetRole.id,
        competencies: data.competencies,
        learning_history: data.history,
        assessment_history: data.assessmentHistory,
        limit,
      }),
    });

    if (!response.ok) {
      console.error("NextGen recommendation request failed", { status: response.status });
      return NextResponse.json({ error: "Recommendation service is temporarily unavailable" }, { status: 502 });
    }

    const engineResult = await response.json();
    const recommendations = mapRecommendationsToAvailableCourses(engineResult, data.catalog, data.history);
    return NextResponse.json({
      success: true,
      learner: {
        id: data.employee.id,
        name: data.employee.name,
        designation: data.employee.designation,
        targetRoleId: data.targetRole.id,
        targetRole: data.targetRole.title,
      },
      recommendations,
      metadata: {
        source: "MySQL learner competency and history + StatIQ AI research methodology",
        liveCompetencyCount: data.competencies.length,
        learningHistoryCount: data.history.length,
        assessmentHistoryCount: data.assessmentHistory.length,
        generatedAt: new Date().toISOString(),
      },
    });
  } catch {
    console.error("NextGen live recommendation API failed");
    return NextResponse.json({ error: "Could not load personalized recommendations" }, { status: 500 });
  }
}
