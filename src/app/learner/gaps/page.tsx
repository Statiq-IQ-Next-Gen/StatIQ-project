import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { getDb, hasDb } from "@/db/client";
import { employees } from "@/db/schema";
import { getSession } from "@/lib/auth/session";
import { prepareRoleBaselineAssessmentForLearner } from "@/lib/assessment/baseline-builder";
import { getLiveRecommendationsForLearner, getLiveSkillGapsForLearner } from "@/lib/recommendations/live-service";
import { LearnerGapsView } from "@/components/learner/learner-gaps-view";

export const dynamic = "force-dynamic";

export default async function GapsPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (session.role !== "LEARNER") redirect("/unauthorized");

  const result = await getLiveSkillGapsForLearner(session.id);
  if (!result.ok) {
    if (result.status === 409 && result.roles) {
      return <LearnerGapsView
        currentRoleName={result.currentRole?.title ?? "Not configured"}
        targetRoleId={result.targetRole?.id ?? null}
        roles={result.roles.map((role) => ({ id: role.id, name: role.title }))}
        gaps={[]}
        explanation={result.error}
      />;
    }
    const status = result.status === 404 ? "Learner profile not linked" : "Competency analysis unavailable";
    return <main className="mx-auto max-w-4xl p-8" role="alert"><h1 className="text-2xl font-bold">{status}</h1><p className="mt-3">{result.error}. Please try again later or contact support if the problem continues.</p></main>;
  }

  const { data } = result;
  let baselineAssessmentId: string | null = null;
  if (hasDb()) {
    const mysqlDb = getDb();
    const [employeeRow] = await mysqlDb
      .select({ id: employees.id, organizationId: employees.organizationId })
      .from(employees)
      .where(eq(employees.userId, session.id))
      .limit(1);
    if (employeeRow) {
      const prepared = await prepareRoleBaselineAssessmentForLearner({
        employeeId: employeeRow.id,
        organizationId: employeeRow.organizationId,
        targetRoleId: data.targetRole.id,
      });
      baselineAssessmentId = prepared.assessmentId;
    }
  }

  const recByCompetency = new Map<string, {
    researchCourseId: string;
    researchCourseTitle: string;
    finalScore: number;
    reason: string;
    originalRec: Record<string, unknown>;
  }>();
  const assessed = data.gaps.filter((item) => item.assessed);
  if (assessed.length > 0) {
    const recResult = await getLiveRecommendationsForLearner(session.id, 10);
    if (recResult.ok) {
      const recItems = (recResult.data.recommendations as { recommendations?: Array<Record<string, unknown>> }).recommendations ?? [];
      for (const rec of recItems) {
        const compId = typeof rec.competency_id === "string" ? rec.competency_id : "";
        if (!compId || recByCompetency.has(compId)) continue;
        recByCompetency.set(compId, {
          researchCourseId: String(rec.course_id ?? ""),
          researchCourseTitle: String(rec.course_title ?? "Recommended Course"),
          finalScore: typeof rec.final_score === "number" ? Math.round(rec.final_score) : 0,
          reason: typeof rec.reason === "string" ? rec.reason : "",
          originalRec: rec,
        });
      }
    }
  }

  const unassessedCount = data.gaps.length - assessed.length;
  const topGaps = assessed.filter((item) => (item.gap ?? 0) > 0)
    .sort((a, b) => (b.priorityScore ?? 0) - (a.priorityScore ?? 0))
    .slice(0, 3).map((item) => item.name);
  const explanation = assessed.length === 0
    ? `Complete your ${data.targetRole.title} baseline assessment to establish real competency scores across ${data.gaps.length} required competencies. No scores are assumed.`
    : topGaps.length
      ? `To advance toward ${data.targetRole.title}, prioritize addressing these competency gaps: ${topGaps.join(", ")}.`
      : `Your assessed competencies meet the configured requirements for ${data.targetRole.title}.${unassessedCount > 0 ? ` ${unassessedCount} remaining ${unassessedCount === 1 ? "competency still needs" : "competencies still need"} assessment.` : ""}`;

  return <LearnerGapsView
    currentRoleName={data.currentRole?.title ?? "Not configured"}
    targetRoleId={data.targetRole.id}
    roles={data.roles.map((role) => ({ id: role.id, name: role.title }))}
    gaps={data.gaps.map((item) => ({
      competencyId: item.competencyId,
      name: item.name,
      domain: item.domain,
      currentScore: item.currentScore === null ? null : Math.round(item.currentScore),
      targetScore: Math.round(item.targetScore),
      gap: item.gap === null ? null : Math.round(item.gap),
      assessed: item.assessed,
      priority: item.priority,
      priorityScore: item.priorityScore,
      recommendation: recByCompetency.get(item.competencyId) ?? null,
    }))}
    explanation={explanation}
    roleReadiness={data.roleReadiness}
    assessmentCoverage={{
      assessed: assessed.length,
      unassessed: unassessedCount,
      total: data.gaps.length,
      percentage: data.gaps.length > 0 ? Math.round((assessed.length / data.gaps.length) * 100) : 0,
    }}
    baselineAssessmentId={baselineAssessmentId}
  />;
}
