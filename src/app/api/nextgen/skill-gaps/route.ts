import { NextResponse } from "next/server";
import { hasDb } from "@/db/client";
import { getSession } from "@/lib/auth/session";
import { loadMySqlRecommendationData } from "@/lib/recommendations/mysql-live-data";

export async function GET() {
  try {
    const session = await getSession();
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (session.role !== "LEARNER") return NextResponse.json({ error: "Learner account required" }, { status: 403 });
    if (!hasDb()) return NextResponse.json({ error: "Learner data is unavailable" }, { status: 503 });

    const data = await loadMySqlRecommendationData(session.id);
    if (!data) return NextResponse.json({ error: "Your learner profile is not linked to an employee record. Contact your organization administrator to complete the link." }, { status: 404 });
    if (!data.targetRole) return NextResponse.json({ error: "Choose a configured target role before viewing skill gaps", currentRole: data.currentRole?.title ?? null, roles: data.roles }, { status: 409 });
    if (!data.roleRequirementsConfigured) return NextResponse.json({ error: "This target role has no competency requirements configured", targetRole: data.targetRole }, { status: 409 });

    const gaps = data.competencies.map((item) => {
      const gap = item.gap;
      return {
        competencyId: item.competencyId,
        name: item.competency,
        domain: "Role competency",
        currentScore: item.currentScore === null ? null : Math.round(item.currentScore),
        targetScore: Math.round(item.requiredScore),
        gap: gap === null ? null : Math.round(gap),
        assessed: item.assessed,
        priority: item.priority,
        priorityScore: item.priorityScore,
        importance: item.importance,
      };
    });
    const assessed = gaps.filter((item) => item.assessed);
    const topGaps = assessed.filter((item) => (item.gap ?? 0) > 0).sort((a, b) => (b.priorityScore ?? 0) - (a.priorityScore ?? 0)).slice(0, 3).map((item) => item.name);
    const explanation = assessed.length === 0
      ? "Complete a competency assessment to establish your current skill baseline. No scores have been assumed."
      : topGaps.length
        ? `To advance toward ${data.targetRole.title}, prioritize addressing these competency gaps: ${topGaps.join(", ")}.`
        : `Your assessed competencies meet the configured requirements for ${data.targetRole.title}. Unassessed competencies still need a baseline assessment.`;

    return NextResponse.json({
      success: true,
      learner: { id: data.employee.id, name: data.employee.name, designation: data.employee.designation },
      currentRole: data.currentRole,
      targetRole: data.targetRole,
      roles: data.roles,
      gaps,
      explanation,
      metadata: { source: "MySQL learner profile and competency records", assessedCompetencyCount: assessed.length, unassessedCompetencyCount: gaps.length - assessed.length },
    });
  } catch {
    console.error("NextGen skill gap API failed");
    return NextResponse.json({ error: "Could not load learner skill gaps" }, { status: 500 });
  }
}
