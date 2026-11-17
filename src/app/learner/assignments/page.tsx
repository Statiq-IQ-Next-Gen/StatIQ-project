import { db } from "@/db/store";
import { getSession } from "@/lib/auth/session";
import { getLearnerAssignments } from "@/lib/services/assignment-service";
import { LearnerAssignmentsView } from "@/components/learner/learner-assignments-view";

export const dynamic = "force-dynamic";

export default async function LearnerAssignmentsPage() {
  const session = await getSession();
  const employee = session ? db.resolveEmployeeForSession(session) : null;
  const employeeId = employee?.id || "emp-ananya";

  const assignments = getLearnerAssignments(employeeId);

  return (
    <LearnerAssignmentsView
      initialAssignments={assignments as any}
      learnerName={employee?.name || "Officer"}
      employeeId={employeeId}
    />
  );
}
