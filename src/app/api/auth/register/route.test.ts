import { beforeEach, describe, expect, it, vi } from "vitest";
import { checkPassword } from "@/lib/auth/password";
import { careerGoals, learnerProfiles, learningPreferences, userProfiles, users } from "@/db/schema";

const transactionState = vi.hoisted(() => ({
  inserts: [] as Array<{ table: unknown; values: Record<string, unknown> }>,
  failOnInsertNumber: 0,
  failCode: "ER_BAD_NULL_ERROR",
}));

vi.mock("@/db/client", () => ({
  hasDb: () => true,
  getDb: () => ({
    transaction: async (callback: (tx: { insert: (table: unknown) => { values: (values: Record<string, unknown>) => Promise<void> } }) => Promise<unknown>) => {
      const start = transactionState.inserts.length;
      try {
        return await callback({
          insert: (table) => ({
            values: async (values) => {
              if (transactionState.failOnInsertNumber === transactionState.inserts.length + 1) {
                throw Object.assign(new Error("simulated insert failure"), { code: transactionState.failCode });
              }
              transactionState.inserts.push({ table, values });
            },
          }),
        });
      } catch (error) {
        transactionState.inserts.splice(start);
        throw error;
      }
    },
  }),
}));

vi.mock("@/db/store", () => ({ db: { findUserByEmail: vi.fn(), addUser: vi.fn() } }));

import { POST } from "./route";

function request(body: unknown) {
  return new Request("https://statiq.test/api/auth/register", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

const goodPassword = "correct horse battery staple 9!";

describe("production learner registration", () => {
  beforeEach(() => {
    transactionState.inserts = [];
    transactionState.failOnInsertNumber = 0;
    transactionState.failCode = "ER_BAD_NULL_ERROR";
    vi.stubEnv("NODE_ENV", "production");
  });

  it("creates a normalized learner and empty profile records atomically with a bcrypt hash", async () => {
    const response = await POST(request({
      name: "  Test   Learner ",
      email: "  Codex.Auth.Test@Example.com ",
      department: "Other / External",
      role: "learner",
      password: goodPassword,
    }));
    const body = await response.json();

    expect(response.status).toBe(201);
    expect(body.data.source).toBe("mysql");
    expect(body.redirect).toBe("/login?registered=1");
    expect(JSON.stringify(body)).not.toContain(goodPassword);
    expect(transactionState.inserts.map((row) => row.table)).toEqual([
      users, userProfiles, learnerProfiles, careerGoals, learningPreferences,
    ]);

    const user = transactionState.inserts.find((row) => row.table === users)!.values;
    expect(user.email).toBe("codex.auth.test@example.com");
    expect(user.role).toBe("LEARNER");
    expect(user.organizationId).toBeNull();
    expect(user.emailVerified).toBe(false);
    expect(typeof user.passwordHash).toBe("string");
    expect(user.passwordHash).not.toBe(goodPassword);
    expect(await checkPassword(goodPassword, String(user.passwordHash))).toBe(true);

    const learnerProfile = transactionState.inserts.find((row) => row.table === learnerProfiles)!.values;
    expect(learnerProfile.profileCompleted).toBe(false);
    expect(learnerProfile.department).toBe("Other / External");
    expect(transactionState.inserts.some((row) => row.table === careerGoals && row.values.targetRole == null)).toBe(true);
  });

  it("rejects a caller-supplied privileged role and unknown properties", async () => {
    const privileged = await POST(request({ name: "Test Learner", email: "test@example.com", password: goodPassword, role: "SUPER_ADMIN" }));
    const massAssigned = await POST(request({ name: "Test Learner", email: "test@example.com", password: goodPassword, role: "learner", isActive: true }));

    expect(privileged.status).toBe(400);
    expect(massAssigned.status).toBe(400);
    expect(transactionState.inserts).toHaveLength(0);
  });

  it("rejects invalid email and weak password before opening a transaction", async () => {
    const invalidEmail = await POST(request({ name: "Test Learner", email: "not-an-email", password: goodPassword }));
    const weakPassword = await POST(request({ name: "Test Learner", email: "test@example.com", password: "short" }));

    expect(invalidEmail.status).toBe(400);
    expect(weakPassword.status).toBe(400);
    expect(transactionState.inserts).toHaveLength(0);
  });

  it("maps a MySQL unique-key conflict to a generic duplicate registration response", async () => {
    transactionState.failOnInsertNumber = 1;
    transactionState.failCode = "ER_DUP_ENTRY";
    const response = await POST(request({ name: "Test Learner", email: "existing@example.com", password: goodPassword }));
    const body = await response.json();

    expect(response.status).toBe(409);
    expect(body.error.code).toBe("REGISTRATION_NOT_COMPLETED");
    expect(transactionState.inserts).toHaveLength(0);
  });

  it("rolls back profile initialization if a required profile insert fails", async () => {
    transactionState.failOnInsertNumber = 3;
    const response = await POST(request({ name: "Test Learner", email: "rollback@example.com", password: goodPassword }));

    expect(response.status).toBe(503);
    expect(transactionState.inserts).toHaveLength(0);
  });

  it("rejects oversized registration bodies", async () => {
    const response = await POST(request({ name: "Test Learner", email: "test@example.com", password: goodPassword, department: "x".repeat(9000) }));
    expect(response.status).toBe(413);
    expect(transactionState.inserts).toHaveLength(0);
  });
});
