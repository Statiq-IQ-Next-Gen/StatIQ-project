import { db } from "@/db/store";
import { getSession } from "@/lib/auth/session";
import { getLearnerInterventions } from "@/lib/services/intervention-service";
import { LearnerInterventionsView } from "@/components/learner/learner-interventions-view";

export const dynamic = "force-dynamic";

export default async function LearnerInterventionsPage() {
  const session = await getSession();
  const employee = session ? db.resolveEmployeeForSession(session) : null;
  const employeeId = employee?.id || "emp-1";

  const data = getLearnerInterventions(employeeId);

  return (
    <LearnerInterventionsView
      initialData={data}
      employeeId={employeeId}
      learnerName={employee?.name || "Statistical Officer"}
      learnerDesignation={employee?.designation || "Assistant Director"}
    />
  );
}
