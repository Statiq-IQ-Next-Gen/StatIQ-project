import { NextResponse } from "next/server";
import { hash } from "bcryptjs";
import { eq } from "drizzle-orm";
import { getDb, hasDb } from "@/db/client";
import { sessions, users } from "@/db/schema";
import { checkPassword, DEMO_PASSWORD_HASH } from "@/lib/auth/password";
import { fail } from "@/lib/api/http";

const attempts = new Map<string, number[]>();
const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 5;

function isRateLimited(key: string) {
  const now = Date.now();
  const recent = (attempts.get(key) ?? []).filter((time) => now - time < WINDOW_MS);
  recent.push(now);
  attempts.set(key, recent);
  return recent.length > MAX_ATTEMPTS;
}

export async function POST(request: Request) {
  if (!hasDb()) {
    return fail("SERVICE_UNAVAILABLE", "Password reset is temporarily unavailable.", 503);
  }

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  if (isRateLimited(`reset:${ip}`)) {
    return fail("RATE_LIMITED", "Too many attempts. Try again later.", 429);
  }

  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return fail("INVALID_REQUEST", "Enter a valid email and password.", 400);
    }
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const currentPassword = typeof body.currentPassword === "string" ? body.currentPassword : "";
    const newPassword = typeof body.newPassword === "string" ? body.newPassword : "";

    if (!email || email.length > 255 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return fail("INVALID_REQUEST", "Enter a valid email and password.", 400);
    }
    if (!currentPassword || currentPassword.length > 256) {
      return fail("INVALID_REQUEST", "Enter a valid email and password.", 400);
    }
    if (newPassword.length < 12 || Buffer.byteLength(newPassword, "utf8") > 72) {
      return fail("INVALID_NEW_PASSWORD", "Choose a new password of at least 12 characters and at most 72 UTF-8 bytes.", 400);
    }
    if (newPassword === currentPassword) {
      return fail("INVALID_NEW_PASSWORD", "Choose a password different from your current password.", 400);
    }

    const db = getDb();
    const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);
    // Check a dummy hash for unknown emails so the response does not reveal
    // whether an account exists. The outward error is identical in either case.
    const validCurrentPassword = user
      ? await checkPassword(currentPassword, user.passwordHash)
      : await checkPassword(currentPassword, DEMO_PASSWORD_HASH);

    if (!user || !validCurrentPassword || !user.isActive || user.status !== "ACTIVE") {
      return fail("CREDENTIALS_NOT_VERIFIED", "We could not verify those account credentials.", 400);
    }

    const passwordHash = await hash(newPassword, 12);
    const changed = await db.transaction(async (tx) => {
      // Serialize concurrent changes and recheck the verified credential before updating.
      const [locked] = await tx.select({ passwordHash: users.passwordHash, status: users.status, isActive: users.isActive })
        .from(users).where(eq(users.id, user.id)).limit(1).for("update");
      if (!locked || locked.passwordHash !== user.passwordHash || !locked.isActive || locked.status !== "ACTIVE") return false;
      await tx.update(users).set({ passwordHash, updatedAt: new Date() }).where(eq(users.id, user.id));
      await tx.delete(sessions).where(eq(sessions.userId, user.id));
      return true;
    });
    if (!changed) return fail("CREDENTIALS_CHANGED", "Account credentials changed. Please try again.", 409);

    return NextResponse.json({
      success: true,
      message: "Password updated. Sign in again with your new password.",
    });
  } catch {
    return fail("RESET_FAILED", "Password reset could not be completed. Try again later.", 500);
  }
}
