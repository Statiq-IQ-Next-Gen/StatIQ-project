import { getSession, canAccess } from "@/lib/auth/session";
import { redirect, notFound } from "next/navigation";
import { db } from "@/db/store";
import { getCohortDetailAnalytics } from "@/lib/services/cohort-service";
import { TrainerCohortDetailView } from "@/components/trainer/trainer-cohort-detail-view";

export default async function TrainerCohortDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getSession();
  if (!session || !canAccess(session.role, "trainer")) {
    redirect("/login");
  }

  const { id } = await params;
  const data = getCohortDetailAnalytics(id);

  if (!data) {
    notFound();
  }

  const allCourses = db.listCourses();
  const allAssessments = db.listAssessments();
  const allEmployees = db.listEmployees().filter((e) => e.id !== "emp-ravi");

  return (
    <TrainerCohortDetailView
      initialData={data}
      allCourses={allCourses}
      allAssessments={allAssessments}
      allEmployees={allEmployees}
      trainerName={session.name}
    />
  );
}
