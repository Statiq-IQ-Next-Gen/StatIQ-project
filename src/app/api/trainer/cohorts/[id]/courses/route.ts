import { NextResponse } from "next/server";
import { db } from "@/db/store";
import { getSession, canAccess } from "@/lib/auth/session";
import { assignCoursesToCohortBatch } from "@/lib/services/cohort-service";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session || !canAccess(session.role, "trainer")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const { id: cohortId } = await params;
  const cohort = db.getCohort(cohortId);
  if (!cohort) {
    return NextResponse.json({ error: "Cohort not found" }, { status: 404 });
  }

  try {
    const body = await request.json();
    const {
      courseIds = [],
      isMandatory = true,
      deadline,
      targetEmployeeIds,
    } = body;

    const list = Array.isArray(courseIds) ? courseIds : [body.courseId].filter(Boolean);
    if (list.length === 0) {
      return NextResponse.json({ error: "No courses specified for assignment" }, { status: 400 });
    }

    const defaultDeadline = deadline || new Date(Date.now() + 30 * 86400000).toISOString();

    const result = assignCoursesToCohortBatch(
      cohortId,
      list,
      Boolean(isMandatory),
      defaultDeadline,
      session.id,
      targetEmployeeIds
    );

    return NextResponse.json({
      success: true,
      result,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || "Failed to assign courses" }, { status: 500 });
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session || !canAccess(session.role, "trainer")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const { id: cohortId } = await params;
  const { searchParams } = new URL(request.url);
  const courseId = searchParams.get("courseId");

  if (!courseId) {
    return NextResponse.json({ error: "Course ID is required" }, { status: 400 });
  }

  db.removeCohortCourse(cohortId, courseId);

  db.addCohortActivityLog({
    id: `log-${Date.now().toString(36)}`,
    cohortId,
    action: "COURSE_REMOVED",
    details: `Course assignment removed from cohort by ${session.name}.`,
    actorId: session.id,
    actorName: session.name,
    timestamp: new Date().toISOString(),
  });

  return NextResponse.json({ success: true, message: "Course removed from cohort" });
}
