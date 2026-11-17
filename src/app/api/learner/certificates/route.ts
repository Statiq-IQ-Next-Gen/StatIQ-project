import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import { db } from "@/db/store";
import { verifyLearnerEligibility } from "@/lib/services/certification-service";

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const employeeId = session.employeeId || "emp-ananya";

  // 1. Fetch all certificates belonging to this learner
  const certificates = db.listCertificates({ employeeId });

  // 2. Fetch enrolled courses and check certification eligibility status for each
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

  return NextResponse.json({
    certificates,
    eligibilityChecks,
    employeeId,
  });
}
