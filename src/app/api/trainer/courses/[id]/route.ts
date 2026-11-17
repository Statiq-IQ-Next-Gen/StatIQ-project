import { NextResponse } from "next/server";
import { db } from "@/db/store";
import { getSession, canAccess } from "@/lib/auth/session";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session || !canAccess(session.role, "trainer")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const { id } = await params;
  const body = await request.json();

  const updated = db.updateCourse(id, body);
  if (!updated) {
    return NextResponse.json({ error: "Course not found" }, { status: 404 });
  }

  return NextResponse.json({ success: true, course: updated });
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session || !canAccess(session.role, "trainer")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const { id } = await params;
  const course = db.getCourse(id);
  if (!course) {
    return NextResponse.json({ error: "Course not found" }, { status: 404 });
  }

  const allEnrollments = db.listEnrollments();
  const courseEnrollments = allEnrollments.filter((e) => e.courseId === id);

  const learners = courseEnrollments.map((enr) => {
    const emp = db.getEmployee(enr.employeeId);
    return {
      enrollmentId: enr.id,
      employeeId: enr.employeeId,
      name: emp?.name || enr.employeeId,
      department: emp ? db.getDepartment(emp.departmentId)?.name : "Statistical Division",
      status: enr.status,
      learningHours: enr.learningHours,
      completionPercent: enr.status === "completed" ? 100 : 45,
    };
  });

  return NextResponse.json({ course, learners });
}

