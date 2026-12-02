import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { computeSkillGaps } from "@/lib/competency/gap-engine";
import { getSession, type SessionUser } from "@/lib/auth/session";
import { db } from "@/db";
import { employees, jobRoles } from "@/db/schema";
import { and, eq } from "drizzle-orm";

const querySchema = z.object({
  employeeId: z.string().min(1).max(128).optional(),
  jobRoleId: z.string().min(1).max(128),
});

function mayViewOtherLearner(user: SessionUser) {
  return ["TRAINER", "ORG_ADMIN", "SUPER_ADMIN"].includes(user.role);
}

export async function GET(req: NextRequest) {
  const user = await getSession(req);
  if (!user) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

  const parsed = querySchema.safeParse(Object.fromEntries(req.nextUrl.searchParams));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const targetEmployeeId = parsed.data.employeeId ?? user.employeeId;
  const { jobRoleId } = parsed.data;
  if (!targetEmployeeId) return NextResponse.json({ error: "No employee profile is linked to this session" }, { status: 404 });
  if (parsed.data.employeeId && parsed.data.employeeId !== user.employeeId && !mayViewOtherLearner(user)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const [targetEmployee] = await db.select({ id: employees.id, userId: employees.userId, organizationId: employees.organizationId })
    .from(employees).where(eq(employees.id, targetEmployeeId)).limit(1);
  if (!targetEmployee) return NextResponse.json({ error: "Employee profile not found" }, { status: 404 });
  if (user.role === "LEARNER" && targetEmployee.userId !== user.id) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  if (user.role !== "SUPER_ADMIN" && user.organizationId !== targetEmployee.organizationId) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const [targetRole] = await db.select({ id: jobRoles.id })
    .from(jobRoles).where(and(eq(jobRoles.id, jobRoleId), eq(jobRoles.organizationId, targetEmployee.organizationId))).limit(1);
  if (!targetRole) return NextResponse.json({ error: "Target role is not configured for this organization" }, { status: 404 });

  const gaps = await computeSkillGaps(targetEmployeeId, targetRole.id);
  return NextResponse.json({ 
    employeeId: targetEmployeeId, 
    jobRoleId: targetRole.id,
    gaps,
    explanation: null
  });
}
