import { getSession } from "@/lib/auth/session";
import { redirect } from "next/navigation";
import { db } from "@/db/store";
import {
  getLearnerAttendanceSummary,
  DEFAULT_ATTENDANCE_POLICY,
} from "@/lib/services/attendance-service";
import { LearnerAttendanceView } from "@/components/learner/learner-attendance-view";

export const dynamic = "force-dynamic";

export default async function LearnerAttendancePage() {
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }

  const employee = db.resolveEmployeeForSession(session);
  const employeeId = employee?.id || session.employeeId || "emp-ananya";
  const initialSummary = getLearnerAttendanceSummary(employeeId);
  const policy = db.getAttendancePolicy() || DEFAULT_ATTENDANCE_POLICY;

  return (
    <LearnerAttendanceView
      employeeId={employeeId}
      employeeName={employee?.name || session.name || "Statistical Officer"}
      initialSummary={initialSummary}
      policy={policy}
    />
  );
}
