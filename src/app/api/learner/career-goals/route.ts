import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb, hasDb } from "@/db/client";
import { careerGoals, employees, jobRoles, learnerProfiles } from "@/db/schema";
import { getSession } from "@/lib/auth/session";
import { prepareRoleBaselineAssessmentForLearner } from "@/lib/assessment/baseline-builder";

const goalSchema = z.object({
  targetRoleId: z.string().uuid().nullable(),
  goalDescription: z.string().trim().max(5000).optional().default(""),
}).strict();

export async function PUT(request: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (session.role !== "LEARNER") return NextResponse.json({ error: "Learner account required" }, { status: 403 });
  if (!hasDb()) return NextResponse.json({ error: "Learner data is unavailable" }, { status: 503 });

  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid request body" }, { status: 400 }); }
  const parsed = goalSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Provide a valid role selection and career goal" }, { status: 400 });

  try {
    const database = getDb();
    const [employee] = await database.select({ id: employees.id, organizationId: employees.organizationId })
      .from(employees).where(and(eq(employees.userId, session.id), eq(employees.isSynthetic, false))).limit(1);
    const [profile] = await database.select({ id: learnerProfiles.id }).from(learnerProfiles)
      .where(eq(learnerProfiles.userId, session.id)).limit(1);
    if (!employee || !profile) return NextResponse.json({ error: "Learner profile is not initialized" }, { status: 409 });

    if (parsed.data.targetRoleId) {
      const [role] = await database.select({ id: jobRoles.id })
        .from(jobRoles).where(and(eq(jobRoles.id, parsed.data.targetRoleId), eq(jobRoles.organizationId, employee.organizationId))).limit(1);
      if (!role) return NextResponse.json({ error: "That target role is not available to your organization" }, { status: 400 });
    }

    const values = { targetRole: parsed.data.targetRoleId, goalDescription: parsed.data.goalDescription || null, updatedAt: new Date() };
    const [existing] = await database.select({ id: careerGoals.id }).from(careerGoals)
      .where(eq(careerGoals.learnerProfileId, profile.id)).limit(1);
    if (existing) await database.update(careerGoals).set(values).where(eq(careerGoals.id, existing.id));
    else await database.insert(careerGoals).values({ id: crypto.randomUUID(), learnerProfileId: profile.id, ...values });

    const baselineAssessment = parsed.data.targetRoleId
      ? await prepareRoleBaselineAssessmentForLearner({
          employeeId: employee.id,
          organizationId: employee.organizationId,
          targetRoleId: parsed.data.targetRoleId,
        })
      : null;

    return NextResponse.json({ success: true, baselineAssessment });
  } catch {
    console.error("Failed to save learner career goal.");
    return NextResponse.json({ error: "Could not save your career goal" }, { status: 500 });
  }
}
