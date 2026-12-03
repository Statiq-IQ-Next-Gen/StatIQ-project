import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { getLiveSkillGapsForLearner } from "@/lib/recommendations/live-service";
import { LearnerGapsView } from "@/components/learner/learner-gaps-view";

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
  const assessed = data.gaps.filter((item) => item.assessed);
  const topGaps = assessed.filter((item) => (item.gap ?? 0) > 0)
    .sort((a, b) => (b.priorityScore ?? 0) - (a.priorityScore ?? 0))
    .slice(0, 3).map((item) => item.name);
  const explanation = assessed.length === 0
    ? "Complete a reviewed competency assessment to establish your current skill baseline. No scores have been assumed."
    : topGaps.length
      ? `To advance toward ${data.targetRole.title}, prioritize addressing these competency gaps: ${topGaps.join(", ")}.`
      : `Your assessed competencies meet the configured requirements for ${data.targetRole.title}. Unassessed competencies still need a baseline assessment.`;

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
      recommendation: null,
    }))}
    explanation={explanation}
    roleReadiness={data.roleReadiness}
  />;
}
