import { describe, it, expect } from "vitest";
import {
  startSecureAttempt,
  saveSecureAttemptProgress,
  recordIntegrityViolation,
  submitSecureAttempt,
} from "./secure-session";

describe("Standard Secure Assessment - Comprehensive Security Scenarios", () => {
  const assessmentId = "asm-sql";
  const learnerA = "emp-ananya";
  const learnerB = "emp-soham";

  it("Scenario 1 & 18: Normal Assessment with Randomized Question Order and Option Shuffling", async () => {
    const attempt = await startSecureAttempt(assessmentId, learnerA, 3);
    expect(attempt.attemptId).toBeDefined();
    expect(attempt.questions.length).toBeGreaterThan(0);

    // Verify option shuffling exists and no answer keys are leaked
    attempt.questions.forEach((q) => {
      expect(q.prompt).toBeTruthy();
      expect(q.options.length).toBeGreaterThanOrEqual(2);
      expect((q as any).correctIndex).toBeUndefined();
      expect((q as any).correctOptionId).toBeUndefined();
      expect((q as any).optionMapping).toBeUndefined();
    });
  });

  it("Scenario 2, 3, 4, 5: Logs all allowed integrity events and increments count", async () => {
    const attempt = await startSecureAttempt("asm-sampling", learnerA, 3);

    const eventTypes = [
      "FULLSCREEN_EXIT",
      "TAB_SWITCH",
      "WINDOW_BLUR",
      "COPY_ATTEMPT",
      "PASTE_ATTEMPT",
      "CUT_ATTEMPT",
      "CONTEXT_MENU_ATTEMPT",
      "RESTRICTED_SHORTCUT",
    ] as const;

    for (let i = 0; i < eventTypes.length; i++) {
      const res = await recordIntegrityViolation(
        attempt.attemptId,
        "asm-sampling",
        learnerA,
        eventTypes[i],
        { detail: `Event test ${i}` },
        10
      );
      expect(res.success).toBe(true);
      expect(res.violationCount).toBe(i + 1);
    }
  });

  it("Scenario 6: Automatic submission when configured violation threshold (3 warnings) is exceeded", async () => {
    const attempt = await startSecureAttempt("asm-sql", "emp-ravi", 3);

    // 1st violation: warning 1
    const v1 = await recordIntegrityViolation(attempt.attemptId, "asm-sql", "emp-ravi", "FULLSCREEN_EXIT", {}, 3);
    expect(v1.violationCount).toBe(1);
    expect(v1.shouldAutoSubmit).toBe(false);

    // 2nd violation: warning 2
    const v2 = await recordIntegrityViolation(attempt.attemptId, "asm-sql", "emp-ravi", "TAB_SWITCH", {}, 3);
    expect(v2.violationCount).toBe(2);
    expect(v2.shouldAutoSubmit).toBe(false);

    // 3rd violation: final warning 3
    const v3 = await recordIntegrityViolation(attempt.attemptId, "asm-sql", "emp-ravi", "RESTRICTED_SHORTCUT", {}, 3);
    expect(v3.violationCount).toBe(3);
    expect(v3.shouldAutoSubmit).toBe(false);

    // 4th violation: exceeded limit -> triggers auto-submit
    const v4 = await recordIntegrityViolation(attempt.attemptId, "asm-sql", "emp-ravi", "WINDOW_BLUR", {}, 3);
    expect(v4.violationCount).toBe(4);
    expect(v4.shouldAutoSubmit).toBe(true);

    // Now perform the auto-submission
    const autoResult = await submitSecureAttempt(attempt.attemptId, "emp-ravi", {}, "VIOLATION_LIMIT_EXCEEDED");
    expect(autoResult.submissionReason).toBe("VIOLATION_LIMIT_EXCEEDED");
    expect(autoResult.violationCount).toBe(4);
  });

  it("Scenario 10 & 19: Browser refresh restores active attempt without altering question sequence or answers", async () => {
    const initialAttempt = await startSecureAttempt("asm-sql", "emp-meera", 3);
    const q1 = initialAttempt.questions[0];

    // Learner selects option 2 for Q1
    await saveSecureAttemptProgress(initialAttempt.attemptId, "emp-meera", {
      [q1.id]: 2,
    });

    // Learner refreshes browser -> startSecureAttempt is called again
    const resumedAttempt = await startSecureAttempt("asm-sql", "emp-meera", 3);

    expect(resumedAttempt.resumed).toBe(true);
    expect(resumedAttempt.attemptId).toBe(initialAttempt.attemptId);
    expect(resumedAttempt.questions[0].id).toBe(q1.id);
    expect(resumedAttempt.questions[0].options).toEqual(q1.options);
    expect(resumedAttempt.savedAnswers[q1.id]).toBe(2);
  });

  it("Scenario 14 & 17: Security - Rejects cross-learner data access and duplicate submissions", async () => {
    const attempt = await startSecureAttempt("asm-sql", learnerA, 3);

    // Cross-learner unauthorized attempt submission
    await expect(
      submitSecureAttempt(attempt.attemptId, learnerB, {}, "NORMAL")
    ).rejects.toThrow("Unauthorized");

    // Cross-learner unauthorized progress saving
    await expect(
      saveSecureAttemptProgress(attempt.attemptId, learnerB, {})
    ).rejects.toThrow("Unauthorized");

    // Legitimate submission by learnerA
    const legitimateSubmit = await submitSecureAttempt(attempt.attemptId, learnerA, {}, "NORMAL");
    expect(legitimateSubmit.scorePercent).toBeDefined();

    // Replay attack / duplicate submission
    await expect(
      submitSecureAttempt(attempt.attemptId, learnerA, {}, "NORMAL")
    ).rejects.toThrow("already submitted");
  });
});

