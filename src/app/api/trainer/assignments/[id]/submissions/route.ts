import { NextResponse } from "next/server";
import { getSession, canAccess } from "@/lib/auth/session";
import { db } from "@/db/store";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session || !canAccess(session.role, "trainer")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const { id } = await params;
  const submissions = db.listAssignmentSubmissions(id);

  const enriched = submissions.map((s) => {
    const emp = db.getEmployee(s.employeeId);
    return {
      ...s,
      learnerName: emp?.name ?? s.employeeId,
      learnerDesignation: emp?.designation ?? "Statistical Officer",
      learnerDepartment: emp?.departmentId ?? "Official Statistics",
    };
  });

  return NextResponse.json({ submissions: enriched });
}
