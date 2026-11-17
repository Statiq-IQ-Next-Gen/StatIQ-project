import { describe, it, expect } from "vitest";
import {
  startSecureAttempt,
  saveSecureAttemptProgress,
  recordIntegrityViolation,
  submitSecureAttempt,
} from "./secure-session";
import { db } from "@/db/store";

describe("Standard Secure Assessment Mode - Session & Security Engine", () => {
  const assessmentId = "asm-sql";
  const employeeId = "emp-ananya";

  it("PHASE 2 & 8: starts a secure attempt with randomized questions and no answer leaks", async () => {
    const attempt = await startSecureAttempt(assessmentId, employeeId, 3);

    expect(attempt).toBeDefined();
    expect(attempt.attemptId).toBeDefined();
    expect(typeof attempt.attemptId).toBe("string");
    expect(attempt.questions.length).toBeGreaterThan(0);
    expect(attempt.violationCount).toBe(0);
    expect(attempt.violationLimit).toBe(3);

    // Verify expiry is in the future
    const startMs = new Date(attempt.startedAt).getTime();
    const expireMs = new Date(attempt.expiresAt).getTime();
    expect(expireMs).toBeGreaterThan(startMs);

    // Security check: questions sent to client MUST NOT expose correct answer index or mapping
    for (const q of attempt.questions) {
      expect(q).toHaveProperty("id");
      expect(q).toHaveProperty("prompt");
      expect(q).toHaveProperty("options");
      expect((q as any).correctIndex).toBeUndefined();
      expect((q as any).correctOptionId).toBeUndefined();
      expect((q as any).optionMapping).toBeUndefined();
    }
  });

  it("PHASE 8: resuming an active attempt does NOT re-randomize or change questions", async () => {
    const firstStart = await startSecureAttempt(assessmentId, employeeId, 3);
    const secondStart = await startSecureAttempt(assessmentId, employeeId, 3);

    // Should return the same attempt and the exact same question order
    expect(secondStart.attemptId).toBe(firstStart.attemptId);
    expect(secondStart.resumed).toBe(true);
    expect(secondStart.questions.length).toBe(firstStart.questions.length);
    expect(secondStart.questions[0].id).toBe(firstStart.questions[0].id);
  });

  it("PHASE 9: autosaves progress without submitting", async () => {
    const attempt = await startSecureAttempt(assessmentId, employeeId, 3);
    const firstQId = attempt.questions[0].id;

    const saveResult = await saveSecureAttemptProgress(attempt.attemptId, employeeId, {
      [firstQId]: 1,
    });

    expect(saveResult.success).toBe(true);
    expect(saveResult.savedAt).toBeDefined();
  });

  it("PHASE 5 & 6: tracks integrity events, increments violation count, and triggers auto-submit threshold", async () => {
    const attempt = await startSecureAttempt(assessmentId, employeeId, 3);

    // Violation 1: Tab switch
    const v1 = await recordIntegrityViolation(
      attempt.attemptId,
      assessmentId,
      employeeId,
      "TAB_SWITCH",
      { tab: "google.com" },
      3
    );
    expect(v1.success).toBe(true);
    expect(v1.violationCount).toBe(1);
    expect(v1.shouldAutoSubmit).toBe(false);

    // Violation 2: Fullscreen exit
    const v2 = await recordIntegrityViolation(
      attempt.attemptId,
      assessmentId,
      employeeId,
      "FULLSCREEN_EXIT",
      {},
      3
    );
    expect(v2.violationCount).toBe(2);
    expect(v2.shouldAutoSubmit).toBe(false);

    // Violation 3: Restricted shortcut
    const v3 = await recordIntegrityViolation(
      attempt.attemptId,
      assessmentId,
      employeeId,
      "RESTRICTED_SHORTCUT",
      { key: "Ctrl+C" },
      3
    );
    expect(v3.violationCount).toBe(3);
    expect(v3.shouldAutoSubmit).toBe(false);

    // Violation 4: Exceeds threshold (3 warnings allowed, 4th triggers auto-submit)
    const v4 = await recordIntegrityViolation(
      attempt.attemptId,
      assessmentId,
      employeeId,
      "WINDOW_BLUR",
      {},
      3
    );
    expect(v4.violationCount).toBe(4);
    expect(v4.shouldAutoSubmit).toBe(true);
  });

  it("PHASE 7 & 8: submits attempt, validates server-side mapping, prevents duplicate submissions", async () => {
    const attempt = await startSecureAttempt(assessmentId, employeeId, 3);
    const answers: Record<string, number> = {};

    // Select first option for each question
    attempt.questions.forEach((q) => {
      answers[q.id] = 0;
    });

    const submitResult = await submitSecureAttempt(attempt.attemptId, employeeId, answers, "NORMAL");

    expect(submitResult.attemptId).toBe(attempt.attemptId);
    expect(submitResult.scorePercent).toBeGreaterThanOrEqual(0);
    expect(submitResult.scorePercent).toBeLessThanOrEqual(100);
    expect(submitResult.review.length).toBe(attempt.questions.length);
    expect(submitResult.newScore).toBeDefined();

    // Verify duplicate submission protection (replay prevention)
    await expect(
      submitSecureAttempt(attempt.attemptId, employeeId, answers, "NORMAL")
    ).rejects.toThrow("already submitted");
  });
});

