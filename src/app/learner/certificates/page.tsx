import { getSession } from "@/lib/auth/session";
import { redirect } from "next/navigation";
import { db } from "@/db/store";
import { verifyLearnerEligibility } from "@/lib/services/certification-service";
import { LearnerCertificatesView } from "@/components/learner/learner-certificates-view";

export const dynamic = "force-dynamic";

export default async function LearnerCertificatesPage() {
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }

  const employee = db.resolveEmployeeForSession(session);
  const employeeId = employee?.id || session.employeeId || "emp-ananya";

  // 1. Fetch learner's actual certificates
  const certificates = db.listCertificates({ employeeId });

  // 2. Fetch enrollments & evaluate eligibility checklist
  const enrollments = db.listEnrollments(employeeId);
  const eligibilityChecks = enrollments.map((enr) => {
    const course = db.getCourse(enr.courseId);
    const eligibility = verifyLearnerEligibility(employeeId, enr.courseId);
    return {
      courseId: enr.courseId,
      courseTitle: course?.title || enr.courseId,
      enrollmentStatus: enr.status,
      progressPercent: enr.progressPercent,
      eligibility,
    };
  });

  return (
    <LearnerCertificatesView
      employeeId={employeeId}
      employeeName={employee?.name || session.name || "Statistical Officer"}
      employeeDesignation={employee?.designation || "Statistical Officer"}
      departmentName={employee?.departmentId ? db.getDepartment(employee.departmentId)?.name : "Ministry of Statistics"}
      certificates={certificates}
      eligibilityChecks={eligibilityChecks}
    />
  );
}
