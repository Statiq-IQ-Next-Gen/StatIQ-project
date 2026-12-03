import { cookies } from "next/headers";
import { getDb, hasDb } from "@/db/client";
import { users, sessions, employees } from "@/db/schema";
import { eq } from "drizzle-orm";
import { SESSION_COOKIE, signSession, verifySessionToken } from "@/lib/auth/token";
import type { Role, SessionUser } from "@/types/domain";
import { isAccountActive } from "@/lib/auth/account-status";

export async function createSession(user: SessionUser) {
  const token = await signSession(user);
  const expiresAt = new Date(Date.now() + 60 * 60 * 24 * 7 * 1000); // 7 days

  if (process.env.NODE_ENV === "production" && !hasDb()) {
    throw new Error("DATABASE_URL is required to create a production session.");
  }
  if (hasDb()) {
    try {
      const db = getDb();
      await db.insert(sessions).values({
        id: crypto.randomUUID(),
        userId: user.id,
        token,
        expiresAt,
        ipAddress: "unknown",
        userAgent: "unknown",
      });
    } catch (error) {
      if (process.env.NODE_ENV === "production") throw error;
    }
  }

  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });
}

export async function clearSession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;

  if (token && hasDb()) {
    try {
      const db = getDb();
      await Promise.race([
        db.delete(sessions).where(eq(sessions.token, token)),
        new Promise((_, reject) => setTimeout(() => reject(new Error("DB timeout")), 300)),
      ]);
    } catch (error) {
      // Non-blocking fallback
    }
  }

  jar.delete(SESSION_COOKIE);
}

export async function getSession(): Promise<SessionUser | null> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const sessionUser = await verifySessionToken(token);
  if (!sessionUser) return null;

  if (process.env.NODE_ENV === "production") {
    try {
      const db = getDb();
      const [activeSession] = await db
        .select({ userId: sessions.userId, expiresAt: sessions.expiresAt })
        .from(sessions)
        .where(eq(sessions.token, token))
        .limit(1);
      if (!activeSession || activeSession.userId !== sessionUser.id || activeSession.expiresAt <= new Date()) return null;

      const [account] = await db
        .select({ role: users.role, status: users.status, isActive: users.isActive, email: users.email })
        .from(users)
        .where(eq(users.id, sessionUser.id))
        .limit(1);
      const validRoles: Role[] = ["LEARNER", "TRAINER", "CONTENT_MANAGER", "ORG_ADMIN", "SUPER_ADMIN"];
      if (!isAccountActive(account) || !validRoles.includes(account.role as Role)) return null;
      const [employee] = await db
        .select({ id: employees.id })
        .from(employees)
        .where(eq(employees.userId, sessionUser.id))
        .limit(1);
      return { ...sessionUser, email: account.email, role: account.role as Role, employeeId: employee?.id };
    } catch {
      return null;
    }
  }

  return sessionUser;
}

export function toSessionUser(user: {
  id: string;
  email: string;
  name: string;
  role: Role;
  employeeId?: string;
}): SessionUser {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    employeeId: user.employeeId,
  };
}

export function redirectForRole(role: Role) {
  if (role === "ORG_ADMIN" || role === "SUPER_ADMIN") return "/admin";
  if (role === "TRAINER" || role === "CONTENT_MANAGER") return "/trainer";
  return "/learner";
}

export function redirectForAuthenticatedUser(role: Role) {
  return redirectForRole(role);
}

export function canAccess(role: Role, area: "learner" | "trainer" | "admin") {
  if (area === "admin") return role === "ORG_ADMIN" || role === "SUPER_ADMIN";
  if (area === "trainer")
    return (
      role === "TRAINER" ||
      role === "CONTENT_MANAGER" ||
      role === "ORG_ADMIN" ||
      role === "SUPER_ADMIN"
    );
  return role === "LEARNER";
}

export async function requireSession() {
  return getSession();
}
