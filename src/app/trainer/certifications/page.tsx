import { getSession, canAccess } from "@/lib/auth/session";
import { redirect } from "next/navigation";
import { db } from "@/db/store";
import {
  getCertificationDashboardSummary,
  getComplianceTrackingList,
} from "@/lib/services/certification-service";
import { TrainerCertificationsView } from "@/components/trainer/trainer-certifications-view";

export default async function TrainerCertificationsPage() {
  const session = await getSession();
  if (!session || !canAccess(session.role, "trainer")) {
    redirect("/login");
  }

  const initialSummary = getCertificationDashboardSummary();
  const initialCertificates = db.listCertificates();
  const initialCompliance = getComplianceTrackingList();
  const initialTemplates = db.listCertificateTemplates();
  const initialRules = db.listCertificateEligibilityRules();
  const initialApprovalHistory = db.listCertificateApprovalHistory();
  const initialVerificationLogs = db.listCertificateVerificationLogs();
  const cohorts = db.listCohorts();
  const courses = db.listCourses();
  const employees = db.listEmployees().filter((e) => e.id !== "emp-ravi");

  return (
    <TrainerCertificationsView
      initialSummary={initialSummary}
      initialCertificates={initialCertificates}
      initialCompliance={initialCompliance}
      initialTemplates={initialTemplates}
      initialRules={initialRules}
      initialApprovalHistory={initialApprovalHistory}
      initialVerificationLogs={initialVerificationLogs}
      cohorts={cohorts}
      courses={courses}
      employees={employees}
      trainerName={session.name || "Dr. Rajeshwar Rao"}
      trainerId={session.id || "usr-trainer"}
    />
  );
}
