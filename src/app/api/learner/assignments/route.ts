import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import { getLearnerAssignments } from "@/lib/services/assignment-service";

export async function GET() {
  const session = await getSession();
  const employeeId = session?.employeeId || "emp-ananya";

  const assignments = getLearnerAssignments(employeeId);
  return NextResponse.json({ assignments });
}
