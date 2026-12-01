import { afterEach, describe, expect, it } from "vitest";
import { deleteConversationById, getConversationById, tutorStore } from "./tutor-store";

describe("tutor conversation ownership", () => {
  afterEach(() => tutorStore.delete("ownership-test"));

  it("does not expose or delete another user's conversation", async () => {
    tutorStore.set("ownership-test", {
      id: "ownership-test",
      userId: "learner-a",
      title: "private",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      messages: [],
    });
    await expect(getConversationById("ownership-test", "learner-b")).resolves.toBeNull();
    await expect(deleteConversationById("ownership-test", "learner-b")).resolves.toBe(false);
    await expect(getConversationById("ownership-test", "learner-a")).resolves.toMatchObject({ userId: "learner-a" });
  });
});
