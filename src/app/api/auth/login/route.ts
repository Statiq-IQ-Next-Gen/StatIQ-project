import { NextResponse } from "next/server";
import { getDb, hasDb } from "@/db/client";
import { users, loginAttempts, employees, userProfiles, learnerProfiles } from "@/db/schema";
import { db as memory } from "@/db/store";
import { eq } from "drizzle-orm";
import { checkPassword } from "@/lib/auth/password";
import { createSession, redirectForAuthenticatedUser, redirectForRole, toSessionUser } from "@/lib/auth/session";
import { fail } from "@/lib/api/http";
import type { Role, SessionUser } from "@/types/domain";

const buckets = new Map<string, number[]>();

function rateLimit(key: string, max = 20, windowMs = 60_000) {
  const now = Date.now();
  const hits = (buckets.get(key) ?? []).filter((t) => now - t < windowMs);
  hits.push(now);
  buckets.set(key, hits);
  return hits.length <= max;
}

async function issueSession(sessionUser: SessionUser, source: string, redirectOverride?: string) {
  await createSession(sessionUser);
  const redirect = redirectOverride ?? redirectForRole(sessionUser.role);
  return NextResponse.json({
    success: true,
    ok: true,
    redirect,
    data: { redirect, source },
  });
}

export async function POST(request: Request) {
  if (process.env.NODE_ENV === "production" && !hasDb()) {
    return fail("SERVICE_UNAVAILABLE", "Authentication database is not configured.", 503);
  }
  const ip = request.headers.get("x-forwarded-for") || "unknown";
  const userAgent = request.headers.get("user-agent") || "unknown";

  if (!rateLimit(`login:${ip}`)) {
    return fail("RATE_LIMITED", "Too many sign-in attempts.", 429);
  }

  try {
    const body = await request.json().catch(() => ({}));
    const email = String(body.email ?? "").trim().toLowerCase();
    const password = String(body.password ?? "");

    if (!email || !password) {
      return fail("MISSING_FIELDS", "Email and password are required.", 400);
    }

    if (hasDb()) {
      try {
        const db = getDb();
        const existingUsers = await db.select().from(users).where(eq(users.email, email)).limit(1);
        const user = existingUsers[0];

        if (user) {
          const isValidPassword = await checkPassword(password, user.passwordHash);
          if (!isValidPassword) {
            try {
              await db.insert(loginAttempts).values({
                userId: user.id,
                email,
                ipAddress: ip,
                userAgent,
                success: false,
                failureReason: "Invalid password",
              });
            } catch {}
            return fail("INVALID_CREDENTIALS", "Invalid email or password.", 401);
          } else {
            if (!user.isActive || user.status !== "ACTIVE") {
              return fail("ACCOUNT_INACTIVE", "Account is not active.", 403);
            }

            try {
              await db.insert(loginAttempts).values({
                userId: user.id,
                email,
                ipAddress: ip,
                userAgent,
                success: true,
              });
              await db.update(users).set({ lastLoginAt: new Date() }).where(eq(users.id, user.id));
            } catch {}

            const [profile] = await db
              .select({ firstName: userProfiles.firstName, lastName: userProfiles.lastName })
              .from(userProfiles)
              .where(eq(userProfiles.userId, user.id))
              .limit(1);
            const [employee] = await db
              .select({ id: employees.id })
              .from(employees)
              .where(eq(employees.userId, user.id))
              .limit(1);
            const employeeId = employee?.id;
            const [learnerProfile] = user.role === "LEARNER"
              ? await db.select({ profileCompleted: learnerProfiles.profileCompleted })
                .from(learnerProfiles).where(eq(learnerProfiles.userId, user.id)).limit(1)
              : [];
            const displayName = [profile?.firstName, profile?.lastName].filter(Boolean).join(" ")
              || user.username
              || user.email.split("@")[0];
            const landing = user.role === "LEARNER" && (!employeeId || !learnerProfile?.profileCompleted)
              ? "/learner/onboarding"
              : redirectForAuthenticatedUser(user.role as Role, employeeId);

            return issueSession(
              toSessionUser({
                id: user.id,
                email: user.email,
                name: displayName,
                role: user.role as Role,
                employeeId,
              }),
              "mysql",
              landing,
            );
          }
        }
        if (process.env.NODE_ENV === "production") {
          return fail("INVALID_CREDENTIALS", "Invalid email or password.", 401);
        }
      } catch (error) {
        if (process.env.NODE_ENV === "production") {
          console.error("MySQL login unavailable.");
          return fail("SERVICE_UNAVAILABLE", "Authentication is temporarily unavailable.", 503);
        }
      }
    }

    const local = memory.authenticate(email, password);
    if (!local) {
      return fail("INVALID_CREDENTIALS", "Invalid email or password.", 401);
    }

    return issueSession(
      toSessionUser({
        id: local.id,
        email: local.email,
        name: local.name,
        role: local.role as Role,
        employeeId: local.employeeId ?? local.id,
      }),
      "demo",
    );
  } catch (error) {
    console.error("Login error:", error);
    return fail("INTERNAL_ERROR", "Sign-in failed. Please try again.", 500);
  }
}
