import { eq, or, sql } from "drizzle-orm";
import { getDb } from "@/db/client";
import {
  careerGoals,
  employees,
  learningPreferences,
  learnerProfiles,
  organizations,
  userProfiles,
  users,
} from "@/db/schema";

export const PUBLIC_LEARNER_ORGANIZATION = {
  id: "8c3f7c20-9f1a-4b82-9b33-6c4d7e000001",
  code: "STATIQ_PUBLIC_LEARNING",
  name: "StatIQ Learning Academy",
} as const;

export function isEligibleForAutomaticPublicLearnerRecovery(input: {
  role: string;
  registrationSource: unknown;
  userOrganizationId: string | null;
  employeeOrganizationId: string | null;
  employeeLinked: boolean;
  learnerProfileLinked: boolean;
}) {
  const organizationIsPublic = !input.userOrganizationId || input.userOrganizationId === PUBLIC_LEARNER_ORGANIZATION.id;
  const employeeIsPublic = !input.employeeLinked || input.employeeOrganizationId === PUBLIC_LEARNER_ORGANIZATION.id;
  return input.role === "LEARNER"
    && input.registrationSource === "public-learner"
    && organizationIsPublic
    && employeeIsPublic
    && (!input.employeeLinked || !input.learnerProfileLinked);
}

type Database = ReturnType<typeof getDb>;
type Transaction = Parameters<Parameters<Database["transaction"]>[0]>[0];

/** Ensures one explicitly designated public-learning tenant; never adopts another tenant. */
async function ensurePublicOrganization(tx: Transaction) {
  const [existing] = await tx.select({ id: organizations.id, code: organizations.code, name: organizations.name })
    .from(organizations)
    .where(or(eq(organizations.id, PUBLIC_LEARNER_ORGANIZATION.id), eq(organizations.code, PUBLIC_LEARNER_ORGANIZATION.code)))
    .limit(1);

  if (!existing) {
    await tx.insert(organizations).values(PUBLIC_LEARNER_ORGANIZATION)
      .onDuplicateKeyUpdate({ set: { code: sql`code` } });
  }

  const [organization] = await tx.select({ id: organizations.id, code: organizations.code, name: organizations.name })
    .from(organizations).where(eq(organizations.code, PUBLIC_LEARNER_ORGANIZATION.code)).limit(1);
  if (!organization || organization.id !== PUBLIC_LEARNER_ORGANIZATION.id || organization.name !== PUBLIC_LEARNER_ORGANIZATION.name) {
    throw new Error("The configured public learner organization conflicts with an existing organization record.");
  }
  return organization;
}

async function ensureLearnerRows(tx: Transaction, input: {
  userId: string;
  name: string;
  organizationId: string;
  learnerProfileId?: string;
}) {
  const [employee] = await tx.select({ id: employees.id, organizationId: employees.organizationId })
    .from(employees).where(eq(employees.userId, input.userId)).limit(1);
  if (employee && employee.organizationId !== input.organizationId) {
    throw new Error("Existing organization membership requires review and cannot be reassigned.");
  }
  if (!employee) {
    await tx.insert(employees).values({
      id: crypto.randomUUID(),
      userId: input.userId,
      organizationId: input.organizationId,
      fullName: input.name,
      designation: "Independent learner",
      preferredLanguage: "en",
      isSynthetic: false,
    });
  }

  const nameParts = input.name.trim().split(/\s+/);
  const [userProfile] = await tx.select({ userId: userProfiles.userId })
    .from(userProfiles).where(eq(userProfiles.userId, input.userId)).limit(1);
  if (!userProfile) {
    await tx.insert(userProfiles).values({
      userId: input.userId,
      firstName: nameParts[0] || "Learner",
      lastName: nameParts.slice(1).join(" ") || null,
      languagePreference: "en",
    });
  }

  const [learnerProfile] = await tx.select({ id: learnerProfiles.id })
    .from(learnerProfiles).where(eq(learnerProfiles.userId, input.userId)).limit(1);
  const profileId = learnerProfile?.id ?? input.learnerProfileId ?? crypto.randomUUID();
  if (!learnerProfile) {
    await tx.insert(learnerProfiles).values({
      id: profileId,
      userId: input.userId,
      fullName: input.name,
      organization: PUBLIC_LEARNER_ORGANIZATION.name,
      designation: "Independent learner",
      profileCompleted: false,
    });
  }

  const [goal] = await tx.select({ id: careerGoals.id })
    .from(careerGoals).where(eq(careerGoals.learnerProfileId, profileId)).limit(1);
  if (!goal) await tx.insert(careerGoals).values({ id: crypto.randomUUID(), learnerProfileId: profileId, targetRole: null, goalDescription: null });

  const [preferences] = await tx.select({ id: learningPreferences.id })
    .from(learningPreferences).where(eq(learningPreferences.learnerProfileId, profileId)).limit(1);
  if (!preferences) await tx.insert(learningPreferences).values({ id: crypto.randomUUID(), learnerProfileId: profileId });

  return { employeeId: employee?.id ?? null, learnerProfileId: profileId };
}

export async function recoverPublicLearnerAccount(userId: string) {
  const database = getDb();
  return database.transaction(async (tx) => {
    const [user] = await tx.select({ id: users.id, role: users.role, organizationId: users.organizationId, name: users.email, metadata: users.metadata })
      .from(users).where(eq(users.id, userId)).limit(1);
    if (!user || user.role !== "LEARNER") throw new Error("A learner account is required.");

    const [employee] = await tx.select({ id: employees.id, organizationId: employees.organizationId })
      .from(employees).where(eq(employees.userId, userId)).limit(1);
    if (user.organizationId && user.organizationId !== PUBLIC_LEARNER_ORGANIZATION.id) {
      throw new Error("This account is already linked to an organization and cannot be moved.");
    }
    if (employee && employee.organizationId !== PUBLIC_LEARNER_ORGANIZATION.id) {
      throw new Error("Existing organization membership requires review and cannot be reassigned.");
    }

    const organization = await ensurePublicOrganization(tx);
    const [profile] = await tx.select({ firstName: userProfiles.firstName, lastName: userProfiles.lastName })
      .from(userProfiles).where(eq(userProfiles.userId, userId)).limit(1);
    const name = [profile?.firstName, profile?.lastName].filter(Boolean).join(" ").trim() || user.name.split("@")[0];
    const records = await ensureLearnerRows(tx, { userId, name, organizationId: organization.id });

    await tx.update(users).set({
      organizationId: organization.id,
      metadata: { ...(user.metadata && typeof user.metadata === "object" ? user.metadata as Record<string, unknown> : {}), registrationSource: "public-learner" },
      updatedAt: new Date(),
    }).where(eq(users.id, userId));
    return records;
  });
}

export async function createPublicLearnerAccount(database: Database, input: {
  userId: string;
  learnerProfileId: string;
  email: string;
  passwordHash: string;
  name: string;
}) {
  return database.transaction(async (tx) => {
    const organization = await ensurePublicOrganization(tx);
    await tx.insert(users).values({
      id: input.userId,
      email: input.email,
      passwordHash: input.passwordHash,
      role: "LEARNER",
      organizationId: organization.id,
      username: null,
      status: "ACTIVE",
      isActive: true,
      emailVerified: false,
      metadata: { registrationSource: "public-learner" },
    });
    return ensureLearnerRows(tx, {
      userId: input.userId,
      learnerProfileId: input.learnerProfileId,
      name: input.name,
      organizationId: organization.id,
    });
  });
}
