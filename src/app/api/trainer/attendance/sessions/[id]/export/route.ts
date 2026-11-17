import { NextResponse } from "next/server";
import { getSession, canAccess } from "@/lib/auth/session";
import { exportAttendanceCsv } from "@/lib/services/attendance-service";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session || !canAccess(session.role, "trainer")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const { id } = await params;
  const csvContent = exportAttendanceCsv(id);

  return new NextResponse(csvContent, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="attendance-session-${id}.csv"`,
    },
  });
}
