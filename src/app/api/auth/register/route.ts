import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb, hasDb } from "@/db/client";
import {
  careerGoals,
  learningPreferences,
  learnerProfiles,
  userProfiles,
  users,
} from "@/db/schema";
import { db as memory } from "@/db/store";
import { hashPassword } from "@/lib/auth/password";
import { hash } from "bcryptjs";
import { fail } from "@/lib/api/http";

const MAX_BODY_BYTES = 8 * 1024;
const REGISTRATION_PASSWORD_BYTES = 72;

const registrationSchema = z.object({
  name: z.string().trim().min(1).max(255).transform((value) => value.replace(/\s+/g, " ")),
  email: z.string().trim().max(255).email().transform((value) => value.toLowerCase()),
  password: z.string().min(12).refine(
    (value) => Buffer.byteLength(value, "utf8") <= REGISTRATION_PASSWORD_BYTES,
    "Password is too long.",
  ),
  department: z.string().trim().max(255).optional().transform((value) => value || undefined),
  role: z.enum(["learner", "LEARNER"]).optional(),
}).strict();

function isDuplicateKeyError(error: unknown): boolean {
  let current = error;
  for (let depth = 0; depth < 4 && current && typeof current === "object"; depth += 1) {
    const details = current as { code?: unknown; errno?: unknown; cause?: unknown };
    if (details.code === "ER_DUP_ENTRY" || details.errno === 1062) return true;
    current = details.cause;
  }
  return false;
}

function invalidRegistrationBody(message: string) {
  return fail("INVALID_REGISTRATION", message, 400);
}

export async function POST(request: Request) {
  if (process.env.NODE_ENV === "production" && !hasDb()) {
    return fail("SERVICE_UNAVAILABLE", "Registration is temporarily unavailable.", 503);
  }

  try {
    const contentLength = Number(request.headers.get("content-length") ?? 0);
    if (contentLength > MAX_BODY_BYTES) return fail("REQUEST_TOO_LARGE", "Registration details are too large.", 413);

    const rawBody = await request.text();
    if (Buffer.byteLength(rawBody, "utf8") > MAX_BODY_BYTES) {
      return fail("REQUEST_TOO_LARGE", "Registration details are too large.", 413);
    }

    let body: unknown;
    try {
      body = JSON.parse(rawBody);
    } catch {
      return invalidRegistrationBody("Enter valid registration details.");
    }

    const parsed = registrationSchema.safeParse(body);
    if (!parsed.success) {
      const hasPasswordError = parsed.error.issues.some((issue) => issue.path.includes("password"));
      return invalidRegistrationBody(
        hasPasswordError
          ? "Use a password of 12 to 72 UTF-8 bytes."
          : "Check your name, email address and registration details.",
      );
    }

    const { name, email, password, department } = parsed.data;

    if (hasDb()) {
      try {
        const database = getDb();
        const userId = randomUUID();
        const learnerProfileId = randomUUID();
        const passwordHash = await hash(password, 12);
        const nameParts = name.split(" ");

        await database.transaction(async (tx) => {
          await tx.insert(users).values({
            id: userId,
            email,
            passwordHash,
            role: "LEARNER",
            organizationId: null,
            username: null,
            status: "ACTIVE",
            isActive: true,
            emailVerified: false,
          });

          await tx.insert(userProfiles).values({
            userId,
            firstName: nameParts[0],
            lastName: nameParts.slice(1).join(" ") || null,
            languagePreference: "en",
          });

          await tx.insert(learnerProfiles).values({
            id: learnerProfileId,
            userId,
            fullName: name,
            department: department ?? null,
            profileCompleted: false,
          });

          await tx.insert(careerGoals).values({
            id: randomUUID(),
            learnerProfileId,
            targetRole: null,
            goalDescription: null,
          });

          await tx.insert(learningPreferences).values({
            id: randomUUID(),
            learnerProfileId,
          });
        });

        return NextResponse.json({
          success: true,
          ok: true,
          redirect: "/login?registered=1",
          data: { redirect: "/login?registered=1", source: "mysql", profileStatus: "organization_link_required" },
        }, { status: 201 });
      } catch (error) {
        if (isDuplicateKeyError(error)) {
          return fail("REGISTRATION_NOT_COMPLETED", "We could not create this account. Sign in or check the registration details.", 409);
        }
        console.error("MySQL registration transaction failed.");
        return fail("SERVICE_UNAVAILABLE", "Registration is temporarily unavailable.", 503);
      }
    }

    if (process.env.NODE_ENV === "production") {
      return fail("SERVICE_UNAVAILABLE", "Registration is temporarily unavailable.", 503);
    }

    if (memory.findUserByEmail(email)) {
      return fail("REGISTRATION_NOT_COMPLETED", "We could not create this account. Sign in or check the registration details.", 409);
    }

    const userId = `u-${randomUUID()}`;
    const employeeId = `emp-${randomUUID()}`;
    memory.addUser({
      id: userId,
      email,
      password: hashPassword(password),
      role: "LEARNER",
      employeeId,
      name,
    });

    return NextResponse.json({
      success: true,
      ok: true,
      redirect: "/login?registered=1",
      data: { redirect: "/login?registered=1", source: "demo" },
    }, { status: 201 });
  } catch {
    console.error("Registration request failed.");
    return fail("INTERNAL_ERROR", "Registration could not be completed.", 500);
  }
}
