import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb, hasDb } from "@/db/client";
import { careerGoals, employees, jobRoles, learnerProfiles, learnerSkills, learningPreferences } from "@/db/schema";
import { getSession } from "@/lib/auth/session";
import { PUBLIC_LEARNER_ORGANIZATION } from "@/lib/auth/public-learner";
import { ensurePublicLearningCatalogue } from "@/lib/recommendations/public-learning-catalogue";

const profileUpdateSchema = z.object({
  fullName: z.string().trim().min(1).max(255).optional(),
  phone: z.string().trim().max(50).optional().nullable(),
  designation: z.string().trim().max(255).optional().nullable(),
  yearsExperience: z.number().int().min(0).max(80).optional().nullable(),
  highestQualification: z.string().trim().max(255).optional().nullable(),
  specialization: z.string().trim().max(255).optional().nullable(),
  currentResponsibilities: z.string().trim().max(5000).optional().nullable(),
  state: z.string().trim().max(100).optional().nullable(),
}).strict();

async function learnerSession() {
  const session = await getSession();
  if (!session) return { response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  if (session.role !== "LEARNER") return { response: NextResponse.json({ error: "Learner account required" }, { status: 403 }) };
  if (!hasDb()) return { response: NextResponse.json({ error: "Learner data is unavailable" }, { status: 503 }) };
  return { session };
}

export async function GET() {
  const auth = await learnerSession();
  if ("response" in auth) return auth.response;
  try {
    const database = getDb();
    const [profile] = await database.select().from(learnerProfiles).where(eq(learnerProfiles.userId, auth.session.id)).limit(1);
    if (!profile) return NextResponse.json({ profile: null, roles: [] });
    const [employee] = await database.select({ organizationId: employees.organizationId })
      .from(employees).where(and(eq(employees.userId, auth.session.id), eq(employees.isSynthetic, false))).limit(1);
    if (employee?.organizationId === PUBLIC_LEARNER_ORGANIZATION.id) {
      await database.transaction((tx) => ensurePublicLearningCatalogue(tx, employee.organizationId));
    }
    const [goal] = await database.select().from(careerGoals).where(eq(careerGoals.learnerProfileId, profile.id)).limit(1);
    const [preferences] = await database.select().from(learningPreferences).where(eq(learningPreferences.learnerProfileId, profile.id)).limit(1);
    const [skills, roles] = await Promise.all([
      database.select().from(learnerSkills).where(eq(learnerSkills.learnerProfileId, profile.id)),
      employee ? database.select({ id: jobRoles.id, title: jobRoles.title, level: jobRoles.level })
        .from(jobRoles).where(eq(jobRoles.organizationId, employee.organizationId)) : Promise.resolve([]),
    ]);
    const legacyTitleMatches = goal?.targetRole && !roles.some((role) => role.id === goal.targetRole)
      ? roles.filter((role) => role.title.trim().toLocaleLowerCase("en") === goal.targetRole?.trim().toLocaleLowerCase("en"))
      : [];
    const targetRole = goal?.targetRole
      ? roles.find((role) => role.id === goal.targetRole) ?? (legacyTitleMatches.length === 1 ? legacyTitleMatches[0] : undefined)
      : undefined;
    return NextResponse.json({
      profile, skills, roles,
      careerGoal: { ...(goal ?? {}), targetRoleId: targetRole?.id ?? null, targetRoleTitle: targetRole?.title ?? null },
      learningPreferences: preferences ?? null,
    });
  } catch {
    console.error("Failed to fetch learner profile.");
    return NextResponse.json({ error: "Could not load learner profile" }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  const auth = await learnerSession();
  if ("response" in auth) return auth.response;
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid request body" }, { status: 400 }); }
  const parsed = profileUpdateSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Profile fields are invalid" }, { status: 400 });
  try {
    const database = getDb();
    const [profile] = await database.select({ id: learnerProfiles.id }).from(learnerProfiles)
      .where(eq(learnerProfiles.userId, auth.session.id)).limit(1);
    if (!profile) return NextResponse.json({ error: "Profile not found" }, { status: 404 });
    const [employee] = await database.select({ id: employees.id }).from(employees)
      .where(and(eq(employees.userId, auth.session.id), eq(employees.isSynthetic, false))).limit(1);
    const values = Object.fromEntries(Object.entries(parsed.data).filter(([, value]) => value !== undefined));
    if (!Object.keys(values).length) return NextResponse.json({ error: "No editable profile fields were provided" }, { status: 400 });
    await database.transaction(async (tx) => {
      await tx.update(learnerProfiles).set({ ...values, updatedAt: new Date() }).where(eq(learnerProfiles.id, profile.id));
      if (employee && (parsed.data.fullName !== undefined || parsed.data.designation !== undefined || parsed.data.yearsExperience !== undefined)) {
        await tx.update(employees).set({
          ...(parsed.data.fullName !== undefined ? { fullName: parsed.data.fullName } : {}),
          ...(parsed.data.designation !== undefined ? { designation: parsed.data.designation } : {}),
          ...(parsed.data.yearsExperience !== undefined ? { workExperienceYears: parsed.data.yearsExperience == null ? null : String(parsed.data.yearsExperience) } : {}),
          updatedAt: new Date(),
        }).where(eq(employees.id, employee.id));
      }
    });
    const [updated] = await database.select().from(learnerProfiles).where(eq(learnerProfiles.id, profile.id)).limit(1);
    return NextResponse.json({ profile: updated });
  } catch {
    console.error("Failed to update learner profile.");
    return NextResponse.json({ error: "Could not update learner profile" }, { status: 500 });
  }
}
