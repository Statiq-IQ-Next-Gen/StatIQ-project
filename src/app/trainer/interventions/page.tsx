import { getSession, canAccess } from "@/lib/auth/session";
import { redirect } from "next/navigation";
import { db } from "@/db/store";
import {
  getInterventionsDashboardSummary,
  getEnrichedInterventionsList,
  detectLearnersNeedingRemediation,
  getInterventionAnalytics,
} from "@/lib/services/intervention-service";
import { TrainerInterventionsView } from "@/components/trainer/trainer-interventions-view";

export default async function TrainerInterventionsPage() {
  const session = await getSession();
  if (!session || !canAccess(session.role, "trainer")) {
    redirect("/login");
  }

  const kpis = getInterventionsDashboardSummary();
  const interventions = getEnrichedInterventionsList();
  const detectedGaps = detectLearnersNeedingRemediation();
  const analytics = getInterventionAnalytics();
  const competencies = db.listCompetencies();
  const courses = db.listCourses();
  const cohorts = db.listCohorts();
  const assessments = db.listAssessments();
  const assignments = db.listAssignments ? db.listAssignments() : [];
  const employees = db.listEmployees().filter((e) => e.id !== "emp-ravi");

  return (
    <TrainerInterventionsView
      initialKpis={kpis}
      initialInterventions={interventions}
      initialDetectedGaps={detectedGaps}
      initialAnalytics={analytics}
      competencies={competencies}
      courses={courses}
      cohorts={cohorts}
      assessments={assessments}
      assignments={assignments}
      employees={employees}
      trainerName={session.name}
    />
  );
}
