import { getSession, canAccess } from "@/lib/auth/session";
import { redirect } from "next/navigation";
import { db } from "@/db/store";
import { getCohortsDashboardSummary } from "@/lib/services/cohort-service";
import { TrainerCohortsView } from "@/components/trainer/trainer-cohorts-view";

export default async function TrainerCohortsPage() {
  const session = await getSession();
  if (!session || !canAccess(session.role, "trainer")) {
    redirect("/login");
  }

  // Pre-calculate initial summary and list
  const kpis = getCohortsDashboardSummary();
  const cohortsList = db.listCohorts();
  const departments = db.listEmployees().map((e) => e.departmentId).filter(Boolean);
  const uniqueDeptIds = Array.from(new Set(departments));
  const depts = uniqueDeptIds.map((id) => db.getDepartment(id)).filter(Boolean);

  const courses = db.listCourses();
  const assessments = db.listAssessments();
  const employees = db.listEmployees().filter((e) => e.id !== "emp-ravi");

  return (
    <TrainerCohortsView
      initialKpis={kpis}
      initialCohorts={cohortsList}
      departments={depts as any}
      courses={courses}
      assessments={assessments}
      employees={employees}
      trainerName={session.name}
    />
  );
}
