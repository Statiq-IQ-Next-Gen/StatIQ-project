import { getSession, canAccess } from "@/lib/auth/session";
import { redirect } from "next/navigation";
import { db } from "@/db/store";
import {
  getAttendanceDashboardSummary,
  getEnrichedSessionsList,
  getAttendanceRiskAlerts,
} from "@/lib/services/attendance-service";
import { TrainerAttendanceView } from "@/components/trainer/trainer-attendance-view";

export default async function TrainerAttendancePage() {
  const session = await getSession();
  if (!session || !canAccess(session.role, "trainer")) {
    redirect("/login");
  }

  const initialSummary = getAttendanceDashboardSummary();
  const initialSessions = getEnrichedSessionsList();
  const initialAlerts = getAttendanceRiskAlerts();
  const initialCorrections = db.listAttendanceCorrections();
  const cohorts = db.listCohorts();
  const courses = db.listCourses();
  const employees = db.listEmployees().filter((e) => e.id !== "emp-ravi");

  return (
    <TrainerAttendanceView
      initialSummary={initialSummary}
      initialSessions={initialSessions}
      initialAlerts={initialAlerts}
      initialCorrections={initialCorrections}
      cohorts={cohorts}
      courses={courses}
      employees={employees}
      trainerName={session.name || "Dr. Rajeshwar Rao"}
    />
  );
}
