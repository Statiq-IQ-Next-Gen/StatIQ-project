import { getSession, canAccess } from "@/lib/auth/session";
import { redirect } from "next/navigation";
import { db } from "@/db/store";
import {
  getAssignmentsDashboardSummary,
  getEnrichedAssignmentsList,
} from "@/lib/services/assignment-service";
import { TrainerAssignmentsView } from "@/components/trainer/trainer-assignments-view";

export default async function TrainerAssignmentsPage() {
  const session = await getSession();
  if (!session || !canAccess(session.role, "trainer")) {
    redirect("/login");
  }

  const kpis = getAssignmentsDashboardSummary();
  const assignments = getEnrichedAssignmentsList();
  const competencies = db.listCompetencies();
  const courses = db.listCourses();
  const cohorts = db.listCohorts();
  const employees = db.listEmployees().filter((e) => e.id !== "emp-ravi");

  return (
    <TrainerAssignmentsView
      initialKpis={kpis}
      initialAssignments={assignments}
      competencies={competencies}
      courses={courses}
      cohorts={cohorts}
      employees={employees}
      trainerName={session.name}
    />
  );
}
