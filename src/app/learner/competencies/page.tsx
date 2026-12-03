import { redirect } from "next/navigation";
import { hasDb } from "@/db/client";
import { getSession } from "@/lib/auth/session";
import { CompetencyPassportView } from "@/components/profile/competency-passport-view";
import { loadMySqlRecommendationData } from "@/lib/recommendations/mysql-live-data";
import { getLiveSkillGapsForLearner } from "@/lib/recommendations/live-service";

export const dynamic = "force-dynamic";

export default async function PassportPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (session.role !== "LEARNER") redirect("/unauthorized");
  if (!hasDb()) return <main className="mx-auto max-w-3xl p-8" role="alert"><h1 className="text-2xl font-bold">Competency data unavailable</h1><p className="mt-3">MySQL learner data is not configured for this environment.</p></main>;

  let data: Awaited<ReturnType<typeof loadMySqlRecommendationData>>;
  try {
    data = await loadMySqlRecommendationData(session.id);
  } catch {
    console.error("Failed to load MySQL competency passport");
    return <main className="mx-auto max-w-3xl p-8" role="alert"><h1 className="text-2xl font-bold">Competency data unavailable</h1><p className="mt-3">Your competency profile could not be loaded. Please try again later.</p></main>;
  }
  if (!data) return <main className="mx-auto max-w-3xl p-8" role="alert"><h1 className="text-2xl font-bold">Learner profile not linked</h1><p className="mt-3">Your account does not have an employee profile yet.</p></main>;

  const liveGaps = data.targetRole && data.roleRequirementsConfigured ? await getLiveSkillGapsForLearner(session.id) : null;
  const readiness = liveGaps?.ok ? liveGaps.data.roleReadiness : null;
  const assessedCompetencies = data.competencies.filter((item) => item.assessed && item.currentScore !== null);
  const categoryNames = [...new Set(assessedCompetencies.map((item) => item.domain))];

  return (
    <div>
      <CompetencyPassportView
        employee={{
          id: data.employee.id,
          name: data.employee.name,
          designation: data.employee.designation ?? "Learner",
        }}
        snap={{
          readiness,
          targetRole: data.targetRole ? { name: data.targetRole.title } : undefined,
          passport: assessedCompetencies.map((item) => ({
            competencyId: item.competencyId,
            name: item.competency,
            category: item.domain,
            score: item.currentScore as number,
          })),
          categoryScores: categoryNames.map((name) => {
            const scores = assessedCompetencies.filter((item) => item.domain === name).flatMap((item) => item.currentScore === null ? [] : [item.currentScore]);
            return { categoryId: name, name, score: scores.reduce((sum, score) => sum + score, 0) / Math.max(scores.length, 1) };
          }),
        }}
      />
    </div>
  );
}
