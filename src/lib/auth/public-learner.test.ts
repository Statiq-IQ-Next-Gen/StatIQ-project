import { beforeEach, describe, expect, it, vi } from "vitest";
import { employees, organizations } from "@/db/schema";

const state = vi.hoisted(() => ({
  results: [] as Array<Record<string, unknown>[]>,
  resultIndex: 0,
  inserts: [] as Array<{ table: unknown; values: Record<string, unknown> }>,
  updates: [] as Array<{ table: unknown; values: Record<string, unknown> }>,
}));

type InsertBuilder = {
  values: (values: Record<string, unknown>) => InsertBuilder;
  onDuplicateKeyUpdate: () => Promise<void>;
};

vi.mock("@/db/client", () => ({
  getDb: () => ({
    transaction: async (callback: (tx: unknown) => Promise<unknown>) => {
      state.resultIndex = 0;
      const tx = {
        select: () => {
          const query = { from: () => query, where: () => query, limit: async () => state.results[state.resultIndex++] ?? [] };
          return query;
        },
        insert: (table: unknown): InsertBuilder => {
          const builder: InsertBuilder = {
            values: (values) => { state.inserts.push({ table, values }); return builder; },
            onDuplicateKeyUpdate: async () => undefined,
          };
          return builder;
        },
        update: (table: unknown) => ({ set: (values: Record<string, unknown>) => ({ where: async () => { state.updates.push({ table, values }); } }) }),
      };
      return callback(tx);
    },
  }),
}));

import { isEligibleForAutomaticPublicLearnerRecovery, PUBLIC_LEARNER_ORGANIZATION, recoverPublicLearnerAccount } from "./public-learner";

const publicOrganization = { ...PUBLIC_LEARNER_ORGANIZATION };

describe("public learner recovery", () => {
  it("automatically repairs only incomplete, explicitly public learner accounts", () => {
    expect(isEligibleForAutomaticPublicLearnerRecovery({
      role: "LEARNER", registrationSource: "public-learner", userOrganizationId: null,
      employeeOrganizationId: null, employeeLinked: false, learnerProfileLinked: false,
    })).toBe(true);
    expect(isEligibleForAutomaticPublicLearnerRecovery({
      role: "LEARNER", registrationSource: "public-learner", userOrganizationId: "institution-1",
      employeeOrganizationId: "institution-1", employeeLinked: true, learnerProfileLinked: false,
    })).toBe(false);
    expect(isEligibleForAutomaticPublicLearnerRecovery({
      role: "LEARNER", registrationSource: "unknown", userOrganizationId: null,
      employeeOrganizationId: null, employeeLinked: false, learnerProfileLinked: false,
    })).toBe(false);
    expect(isEligibleForAutomaticPublicLearnerRecovery({
      role: "TRAINER", registrationSource: "public-learner", userOrganizationId: null,
      employeeOrganizationId: null, employeeLinked: false, learnerProfileLinked: false,
    })).toBe(false);
  });

  beforeEach(() => {
    state.results = [];
    state.resultIndex = 0;
    state.inserts = [];
    state.updates = [];
  });

  it("recovers an unlinked learner and is idempotent", async () => {
    const account = { id: "learner-1", role: "LEARNER", organizationId: null, name: "learner@example.test", metadata: null };
    const missing = [
      [account], [], [], [publicOrganization],
      [{ firstName: "Test", lastName: "Learner" }], [], [{ userId: account.id }],
      [{ id: "profile-1" }], [{ id: "goal-1" }], [{ id: "preferences-1" }],
    ];
    state.results = missing;

    await recoverPublicLearnerAccount(account.id);
    expect(state.inserts.filter((item) => item.table === organizations)).toHaveLength(1);
    expect(state.inserts.filter((item) => item.table === employees)).toHaveLength(1);
    expect(state.inserts.find((item) => item.table === employees)?.values).toMatchObject({
      organizationId: PUBLIC_LEARNER_ORGANIZATION.id,
      designation: "Independent learner",
      isSynthetic: false,
    });
    expect(state.updates).toContainEqual(expect.objectContaining({ table: expect.anything(), values: expect.objectContaining({ organizationId: PUBLIC_LEARNER_ORGANIZATION.id }) }));

    state.inserts = [];
    state.updates = [];
    const alreadyLinked = { ...account, organizationId: PUBLIC_LEARNER_ORGANIZATION.id, metadata: { registrationSource: "public-learner" } };
    state.results = [
      [alreadyLinked], [{ id: "employee-1", organizationId: PUBLIC_LEARNER_ORGANIZATION.id }],
      [publicOrganization], [publicOrganization], [{ firstName: "Test", lastName: "Learner" }],
      [{ id: "employee-1", organizationId: PUBLIC_LEARNER_ORGANIZATION.id }], [{ userId: account.id }],
      [{ id: "profile-1" }], [{ id: "goal-1" }], [{ id: "preferences-1" }],
    ];
    await recoverPublicLearnerAccount(account.id);
    expect(state.inserts).toHaveLength(0);
  });

  it("refuses to move an account already assigned to a private organization", async () => {
    state.results = [[{ id: "learner-2", role: "LEARNER", organizationId: "private-org", name: "learner@example.test", metadata: null }]];
    await expect(recoverPublicLearnerAccount("learner-2")).rejects.toThrow(/cannot be moved/);
    expect(state.inserts).toHaveLength(0);
    expect(state.updates).toHaveLength(0);
  });
});
