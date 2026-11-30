import { NextRequest, NextResponse } from "next/server";
import jwt from "jsonwebtoken";
import { getDb } from "@/db";
import { sessions, users, employees } from "@/db/schema";
import { eq } from "drizzle-orm";

export interface SessionUser {
  userId: string;
  id: string;
  email?: string;
  name?: string;
  employeeId?: string;
  organizationId?: string;
  role: "SUPER_ADMIN" | "ORG_ADMIN" | "TRAINER" | "LEARNER" | "CONTENT_MANAGER";
}

type SessionRole = SessionUser["role"];

function isSessionRole(value: string): value is SessionRole {
  return ["SUPER_ADMIN", "ORG_ADMIN", "TRAINER", "LEARNER", "CONTENT_MANAGER"].includes(value);
}

function authSecret() {
  const secret = process.env.AUTH_SECRET;
  if (!secret) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("AUTH_SECRET must be configured in production");
    }
    return "dev-statiq-auth-secret-change-me";
  }
  if (process.env.NODE_ENV === "production" && secret.length < 32) {
    throw new Error("AUTH_SECRET must contain at least 32 characters in production");
  }
  return secret;
}

export async function getSession(req: NextRequest): Promise<SessionUser | null> {
  const token =
    req.cookies.get("statiq_session")?.value ??
    req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");

  if (!token) return null;

  try {
    const payload = jwt.verify(token, authSecret()) as Record<string, unknown>;
    const id = String(payload.userId ?? payload.id ?? payload.sub ?? "");
    if (!id) return null;

    // A valid signature alone is insufficient: require a persisted, unexpired
    // session and an active account so logout/revocation and role changes apply.
    const db = getDb();
    const [activeSession] = await db
      .select({ userId: sessions.userId, expiresAt: sessions.expiresAt })
      .from(sessions)
      .where(eq(sessions.token, token))
      .limit(1);
    if (!activeSession || activeSession.userId !== id || activeSession.expiresAt <= new Date()) return null;

    const [account] = await db
      .select({ role: users.role, isActive: users.isActive, email: users.email, organizationId: users.organizationId })
      .from(users)
      .where(eq(users.id, id))
      .limit(1);
    if (!account?.isActive || !isSessionRole(account.role)) return null;

    return {
      userId: id,
      id,
      email: account.email,
      name: payload.name ? String(payload.name) : undefined,
      employeeId: payload.employeeId ? String(payload.employeeId) : (id.startsWith("emp-") ? id : undefined),
      organizationId: account.organizationId ?? undefined,
      role: account.role,
    };
  } catch {
    return null;
  }
}

type RequireRoleResult =
  | { ok: true; user: SessionUser }
  | { ok: false; response: NextResponse };

export async function requireRole(
  req: NextRequest,
  allowedRoles: SessionUser["role"][],
): Promise<RequireRoleResult> {
  const user = await getSession(req);

  if (!user) {
    return { ok: false, response: NextResponse.json({ error: "Not authenticated" }, { status: 401 }) };
  }

  if (!allowedRoles.includes(user.role)) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Forbidden — insufficient role" }, { status: 403 }),
    };
  }

  return { ok: true, user };
}

export function signSession(
  user: {
    id: string;
    email: string;
    name: string;
    role: SessionUser["role"];
    employeeId?: string;
    organizationId?: string;
  },
  expiresIn: jwt.SignOptions["expiresIn"] = "8h",
): string {
  return jwt.sign(
    {
      id: user.id,
      userId: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      employeeId: user.employeeId,
      organizationId: user.organizationId,
    },
    authSecret(),
    { expiresIn },
  );
}
