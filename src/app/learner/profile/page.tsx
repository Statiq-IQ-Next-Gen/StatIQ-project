import { redirect } from "next/navigation";
import { hasDb } from "@/db/client";
import { getSession } from "@/lib/auth/session";
import { LearnerProfileView } from "@/components/learner/learner-profile-view";
import { loadMySqlRecommendationData } from "@/lib/recommendations/mysql-live-data";
import { getLiveSkillGapsForLearner } from "@/lib/recommendations/live-service";

export const dynamic = "force-dynamic";

export default async function LearnerProfilePage() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (session.role !== "LEARNER") redirect("/unauthorized");
  if (!hasDb()) return <main className="mx-auto max-w-3xl p-8" role="alert"><h1 className="text-2xl font-bold">Profile data unavailable</h1><p className="mt-3">MySQL learner data is not configured for this environment.</p></main>;

  let data: Awaited<ReturnType<typeof loadMySqlRecommendationData>>;
  try {
    data = await loadMySqlRecommendationData(session.id);
  } catch {
    console.error("Failed to load MySQL learner profile");
    return <main className="mx-auto max-w-3xl p-8" role="alert"><h1 className="text-2xl font-bold">Profile data unavailable</h1><p className="mt-3">Your profile could not be loaded. Please try again later.</p></main>;
  }
  if (!data) return <main className="mx-auto max-w-3xl p-8" role="alert"><h1 className="text-2xl font-bold">Learner profile not linked</h1><p className="mt-3">Your account does not have an employee profile yet.</p></main>;

  const gaps = data.targetRole && data.roleRequirementsConfigured ? await getLiveSkillGapsForLearner(session.id) : null;
  const readiness = gaps?.ok ? gaps.data.roleReadiness : null;
  const categories = [...new Set(data.competencies.filter((item) => item.assessed && item.currentScore !== null).map((item) => item.domain))];

  return (
    <LearnerProfileView
      employee={{
        id: data.employee.id,
        name: data.employee.name,
        designation: data.employee.designation,
        careerGoal: data.employee.careerGoal,
      }}
      email={session.email || ""}
      snap={{
        readiness,
        targetRole: data.targetRole ? { name: data.targetRole.title } : undefined,
        enrollments: data.history.map((item) => ({ learningHours: Number(item.learning_hours) || 0 })),
        categoryScores: categories.map((name) => ({ name })),
      }}
    />
  );
}

