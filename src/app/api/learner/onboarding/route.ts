import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb, hasDb } from "@/db/client";
import { careerGoals, employees, jobRoles, learnerProfiles, userProfiles, users } from "@/db/schema";
import { getSession } from "@/lib/auth/session";
import { PUBLIC_LEARNER_ORGANIZATION, recoverPublicLearnerAccount } from "@/lib/auth/public-learner";
import { ensurePublicLearningCatalogue } from "@/lib/recommendations/public-learning-catalogue";
import { prepareRoleBaselineAssessmentForLearner } from "@/lib/assessment/baseline-builder";

const onboardingSchema = z.object({
  independentLearner: z.boolean().optional(),
  fullName: z.string().trim().min(1).max(255).optional(),
  highestQualification: z.string().trim().max(255).optional(),
  yearsExperience: z.number().int().min(0).max(80).nullable().optional(),
  currentResponsibilities: z.string().trim().max(2000).optional(),
  preferredLanguage: z.enum(["en", "hi", "ta", "te", "bn"]).optional(),
  targetRoleId: z.string().trim().min(1).max(36).nullable().optional(),
}).strict();

function isDuplicateKeyError(error: unknown) {
  let current = error;
  for (let depth = 0; depth < 4 && current && typeof current === "object"; depth += 1) {
    const details = current as { code?: unknown; errno?: unknown; cause?: unknown };
    if (details.code === "ER_DUP_ENTRY" || details.errno === 1062) return true;
    current = details.cause;
  }
  return false;
}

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
    const [user] = await database.select({ organizationId: users.organizationId })
      .from(users).where(eq(users.id, auth.session.id)).limit(1);
    const [employee] = await database.select({ id: employees.id, organizationId: employees.organizationId })
      .from(employees).where(eq(employees.userId, auth.session.id)).limit(1);
    const organizationId = employee?.organizationId ?? user?.organizationId ?? null;
    if (organizationId === PUBLIC_LEARNER_ORGANIZATION.id) {
      await database.transaction((tx) => ensurePublicLearningCatalogue(tx, organizationId));
    }
    const [profile] = await database.select().from(learnerProfiles)
      .where(eq(learnerProfiles.userId, auth.session.id)).limit(1);
    const [userProfile] = await database.select({ firstName: userProfiles.firstName, lastName: userProfiles.lastName, languagePreference: userProfiles.languagePreference })
      .from(userProfiles).where(eq(userProfiles.userId, auth.session.id)).limit(1);
    const [goal] = profile
      ? await database.select({ targetRole: careerGoals.targetRole }).from(careerGoals)
        .where(eq(careerGoals.learnerProfileId, profile.id)).limit(1)
      : [];
    const roles = organizationId
      ? await database.select({ id: jobRoles.id, title: jobRoles.title, description: jobRoles.description, level: jobRoles.level })
        .from(jobRoles).where(eq(jobRoles.organizationId, organizationId))
      : [];
    const selectedRole = goal?.targetRole
      ? roles.find((role) => role.id === goal.targetRole)
        ?? (roles.filter((role) => role.title.trim().toLocaleLowerCase("en") === goal.targetRole?.trim().toLocaleLowerCase("en")).length === 1
          ? roles.find((role) => role.title.trim().toLocaleLowerCase("en") === goal.targetRole?.trim().toLocaleLowerCase("en"))
          : undefined)
      : undefined;

    return NextResponse.json({
      organizationLinked: organizationId !== null,
      organizationType: organizationId === PUBLIC_LEARNER_ORGANIZATION.id ? "public" : organizationId ? "institutional" : "unlinked",
      employeeLinked: Boolean(employee),
      profile: profile ? {
        fullName: profile.fullName ?? [userProfile?.firstName, userProfile?.lastName].filter(Boolean).join(" "),
        highestQualification: profile.highestQualification ?? "",
        yearsExperience: profile.yearsExperience,
        currentResponsibilities: profile.currentResponsibilities ?? "",
        profileCompleted: profile.profileCompleted,
        preferredLanguage: userProfile?.languagePreference ?? "en",
      } : null,
      targetRole: selectedRole?.title ?? null,
      targetRoleId: selectedRole?.id ?? null,
      roles,
    });
  } catch {
    console.error("Failed to load learner onboarding data.");
    return NextResponse.json({ error: "Onboarding information could not be loaded." }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  const auth = await learnerSession();
  if ("response" in auth) return auth.response;

  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Enter valid onboarding details." }, { status: 400 }); }
  const parsed = onboardingSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Check the onboarding fields and try again." }, { status: 400 });

  try {
    const database = getDb();
    const [user] = await database.select({ id: users.id, organizationId: users.organizationId })
      .from(users).where(eq(users.id, auth.session.id)).limit(1);
    if (!user) return NextResponse.json({ error: "Account not found." }, { status: 404 });

    let [employee] = await database.select({ id: employees.id, organizationId: employees.organizationId })
      .from(employees).where(eq(employees.userId, auth.session.id)).limit(1);
    let organizationId = user.organizationId;
    if (!employee || !user.organizationId) {
      if (parsed.data.independentLearner !== true) {
        return NextResponse.json({ error: "Confirm that you are joining as an independent learner to complete public setup." }, { status: 409 });
      }
      await recoverPublicLearnerAccount(auth.session.id);
      organizationId = PUBLIC_LEARNER_ORGANIZATION.id;
      [employee] = await database.select({ id: employees.id, organizationId: employees.organizationId })
        .from(employees).where(eq(employees.userId, auth.session.id)).limit(1);
    }
    if (!employee || !organizationId || employee.organizationId !== organizationId) {
      return NextResponse.json({ error: "Your organization link needs review. Your account has not been moved." }, { status: 409 });
    }

    const [profile] = await database.select({ id: learnerProfiles.id }).from(learnerProfiles)
      .where(eq(learnerProfiles.userId, auth.session.id)).limit(1);
    if (!profile) return NextResponse.json({ error: "Learner profile could not be initialized." }, { status: 409 });

    let targetRole: { id: string; title: string } | null = null;
    if (parsed.data.targetRoleId) {
      const [role] = await database.select({ id: jobRoles.id, title: jobRoles.title }).from(jobRoles)
        .where(and(eq(jobRoles.id, parsed.data.targetRoleId), eq(jobRoles.organizationId, employee.organizationId))).limit(1);
      if (!role) return NextResponse.json({ error: "Select a role available to your organization." }, { status: 400 });
      targetRole = role;
    }

    const fullName = parsed.data.fullName?.trim();
    const nameParts = fullName?.split(/\s+/) ?? [];
    await database.transaction(async (tx) => {
      const updates = {
        ...(fullName ? { fullName } : {}),
        ...(parsed.data.highestQualification !== undefined ? { highestQualification: parsed.data.highestQualification || null } : {}),
        ...(parsed.data.yearsExperience !== undefined ? { yearsExperience: parsed.data.yearsExperience } : {}),
        ...(parsed.data.currentResponsibilities !== undefined ? { currentResponsibilities: parsed.data.currentResponsibilities || null } : {}),
        profileCompleted: Boolean(fullName),
        updatedAt: new Date(),
      };
      await tx.update(learnerProfiles).set(updates).where(eq(learnerProfiles.id, profile.id));
      if (fullName) {
        await tx.update(userProfiles).set({ firstName: nameParts[0], lastName: nameParts.slice(1).join(" ") || null, ...(parsed.data.preferredLanguage ? { languagePreference: parsed.data.preferredLanguage } : {}) })
          .where(eq(userProfiles.userId, auth.session.id));
        await tx.update(employees).set({ fullName, ...(parsed.data.preferredLanguage ? { preferredLanguage: parsed.data.preferredLanguage } : {}), updatedAt: new Date() })
          .where(eq(employees.id, employee.id));
      } else if (parsed.data.preferredLanguage) {
        await tx.update(userProfiles).set({ languagePreference: parsed.data.preferredLanguage }).where(eq(userProfiles.userId, auth.session.id));
      }
      if (targetRole || parsed.data.targetRoleId === null) {
        const [existingGoal] = await tx.select({ id: careerGoals.id }).from(careerGoals)
          .where(eq(careerGoals.learnerProfileId, profile.id)).limit(1);
        if (existingGoal) {
          await tx.update(careerGoals).set({ targetRole: targetRole?.id ?? null, updatedAt: new Date() }).where(eq(careerGoals.id, existingGoal.id));
        } else {
          await tx.insert(careerGoals).values({ id: crypto.randomUUID(), learnerProfileId: profile.id, targetRole: targetRole?.id ?? null });
        }
      }
    });

    const baselineAssessment = targetRole
      ? await prepareRoleBaselineAssessmentForLearner({
          employeeId: employee.id,
          organizationId: employee.organizationId,
          targetRoleId: targetRole.id,
        })
      : null;

    return NextResponse.json({ success: true, profileCompleted: Boolean(fullName), targetRole, baselineAssessment });
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      return NextResponse.json({ error: "Your profile was updated in another request. Refresh this page and continue." }, { status: 409 });
    }
    if (error instanceof Error && /organization|membership/i.test(error.message)) {
      return NextResponse.json({ error: "Your existing organization link needs review. No organization data was changed." }, { status: 409 });
    }
    console.error("Failed to save learner onboarding data.");
    return NextResponse.json({ error: "Your changes could not be saved. Please try again." }, { status: 500 });
  }
}
