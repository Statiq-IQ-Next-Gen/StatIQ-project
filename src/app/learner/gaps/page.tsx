import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { hasDb } from "@/db/client";
import { loadMySqlRecommendationData } from "@/lib/recommendations/mysql-live-data";
import { LearnerGapsView } from "@/components/learner/learner-gaps-view";

export default async function GapsPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (session.role !== "LEARNER") redirect("/unauthorized");

  if (!hasDb()) {
    return <main className="p-8" role="alert">Learner competency data is temporarily unavailable.</main>;
  }

  try {
    const data = await loadMySqlRecommendationData(session.id);
    if (!data) {
      return <main className="mx-auto max-w-4xl p-8" role="alert"><h1 className="text-2xl font-bold">Learner profile not linked</h1><p className="mt-3">Your account is not linked to an employee record in your organization. Ask your organization administrator to complete the learner profile link.</p></main>;
    }
    if (!data.targetRole) {
      return <LearnerGapsView currentRoleName={data.currentRole?.title ?? "Not configured"} targetRoleId={null} roles={data.roles.map((role) => ({ id: role.id, name: role.title }))} gaps={[]} explanation="Choose a target role from the configured roles to calculate your competency gaps." />;
    }
    if (!data.roleRequirementsConfigured) {
      return <LearnerGapsView currentRoleName={data.currentRole?.title ?? "Not configured"} targetRoleId={data.targetRole.id} roles={data.roles.map((role) => ({ id: role.id, name: role.title }))} gaps={[]} explanation={`The configured target role “${data.targetRole.title}” has no competency requirements in this organization yet. Ask an administrator to review its role competency setup.`} />;
    }

    const gaps = data.competencies.map((item) => ({
      competencyId: item.competencyId,
      name: item.competency,
      domain: "Role competency",
      currentScore: item.currentScore === null ? null : Math.round(item.currentScore),
      targetScore: Math.round(item.requiredScore),
      gap: item.gap === null ? null : Math.round(item.gap),
      assessed: item.assessed,
      priority: item.priority,
      priorityScore: item.priorityScore,
      recommendation: null,
    }));
    const assessed = gaps.filter((item) => item.assessed);
    const topGaps = assessed.filter((item) => (item.gap ?? 0) > 0).sort((a, b) => (b.priorityScore ?? 0) - (a.priorityScore ?? 0)).slice(0, 3).map((item) => item.name);
    const explanation = assessed.length === 0
      ? "Complete a competency assessment to establish your current skill baseline. No scores have been assumed."
      : topGaps.length
        ? `To advance toward ${data.targetRole.title}, prioritize addressing these competency gaps: ${topGaps.join(", ")}.`
        : `Your assessed competencies meet the configured requirements for ${data.targetRole.title}. Unassessed competencies still need a baseline assessment.`;

    return <LearnerGapsView currentRoleName={data.currentRole?.title ?? "Not configured"} targetRoleId={data.targetRole.id} roles={data.roles.map((role) => ({ id: role.id, name: role.title }))} gaps={gaps} explanation={explanation} roleReadiness={data.roleReadiness} />;
  } catch {
    console.error("Failed to load MySQL learner skill gaps");
    return <main className="p-8" role="alert">Your competency analysis is temporarily unavailable. Please try again shortly.</main>;
  }
}
