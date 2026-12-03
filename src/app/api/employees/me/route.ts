import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { getDb, hasDb } from "@/db/client";
import { careerGoals, employees, jobRoles, learnerProfiles } from "@/db/schema";
import { getSession } from "@/lib/auth/session";
import { loadMySqlRecommendationData } from "@/lib/recommendations/mysql-live-data";
import { prepareRoleBaselineAssessmentForLearner } from "@/lib/assessment/baseline-builder";
import { PUBLIC_LEARNER_ORGANIZATION } from "@/lib/auth/public-learner";
import { ensurePublicLearningCatalogue } from "@/lib/recommendations/public-learning-catalogue";

export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (session.role !== "LEARNER") return NextResponse.json({ error: "Learner account required" }, { status: 403 });
  if (!hasDb()) return NextResponse.json({ error: "Learner data is unavailable" }, { status: 503 });
  try {
    const data = await loadMySqlRecommendationData(session.id);
    if (!data) return NextResponse.json({ error: "Learner profile is not linked to an employee record" }, { status: 404 });
    return NextResponse.json({
      success: true,
      profile: { id: data.employee.id, name: data.employee.name, designation: data.employee.designation, currentRole: data.currentRole, targetRole: data.targetRole },
      competencies: data.competencies,
      enrollments: data.history,
      assessments: data.assessmentHistory,
      roles: data.roles,
    });
  } catch {
    console.error("Failed to load authenticated employee profile");
    return NextResponse.json({ error: "Could not load learner profile" }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (session.role !== "LEARNER") return NextResponse.json({ error: "Learner account required" }, { status: 403 });
  if (!hasDb()) return NextResponse.json({ error: "Learner data is unavailable" }, { status: 503 });

  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 }); }
  if (!body || typeof body !== "object" || Array.isArray(body) || typeof (body as { targetRoleId?: unknown }).targetRoleId !== "string") {
    return NextResponse.json({ error: "A valid targetRoleId is required" }, { status: 400 });
  }
  const targetRoleId = (body as { targetRoleId: string }).targetRoleId.trim();
  if (!targetRoleId || Object.keys(body).some((key) => key !== "targetRoleId")) return NextResponse.json({ error: "Only targetRoleId can be updated" }, { status: 400 });

  try {
    const database = getDb();
    const [employee] = await database.select({ id: employees.id, organizationId: employees.organizationId })
      .from(employees).where(and(eq(employees.userId, session.id), eq(employees.isSynthetic, false))).limit(1);
    if (!employee) return NextResponse.json({ error: "Learner profile is not linked to an employee record" }, { status: 404 });
    const [role] = await database.select({ id: jobRoles.id, title: jobRoles.title })
      .from(jobRoles).where(and(eq(jobRoles.id, targetRoleId), eq(jobRoles.organizationId, employee.organizationId))).limit(1);
    if (!role) return NextResponse.json({ error: "That target role is not available in your organization" }, { status: 404 });
    const [profile] = await database.select({ id: learnerProfiles.id }).from(learnerProfiles).where(eq(learnerProfiles.userId, session.id)).limit(1);
    if (!profile) return NextResponse.json({ error: "Learner profile setup is incomplete" }, { status: 409 });
    const [existingGoal] = await database.select({ id: careerGoals.id }).from(careerGoals).where(eq(careerGoals.learnerProfileId, profile.id)).limit(1);
    if (existingGoal) {
      await database.update(careerGoals).set({ targetRole: role.id, updatedAt: new Date() }).where(eq(careerGoals.id, existingGoal.id));
    } else {
      await database.insert(careerGoals).values({ id: crypto.randomUUID(), learnerProfileId: profile.id, targetRole: role.id });
    }
    if (employee.organizationId === PUBLIC_LEARNER_ORGANIZATION.id) {
      await database.transaction((tx) => ensurePublicLearningCatalogue(tx, employee.organizationId));
    }
    const baselineAssessment = await prepareRoleBaselineAssessmentForLearner({
      employeeId: employee.id,
      organizationId: employee.organizationId,
      targetRoleId: role.id,
    });
    return NextResponse.json({ success: true, targetRole: role, baselineAssessment });
  } catch {
    console.error("Failed to persist learner target role");
    return NextResponse.json({ error: "Could not save your target role. Please try again." }, { status: 500 });
  }
}
