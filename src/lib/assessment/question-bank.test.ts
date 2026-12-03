import { describe, expect, it } from "vitest";
import { CURATED_APPROVED_QUESTIONS, validateProductionQuestion } from "@/lib/assessment/question-bank";
import { PUBLIC_COMPETENCIES } from "@/lib/recommendations/public-learning-catalogue";

describe("production question bank integrity", () => {
  it("covers all 19 public competencies with at least 2 valid unique curated questions each", () => {
    const countsByCompetency = new Map<string, number>();
    const keys = new Set<string>();

    for (const q of CURATED_APPROVED_QUESTIONS) {
      expect(keys.has(q.key)).toBe(false);
      keys.add(q.key);
      expect(new Set(q.options).size).toBe(4);
      expect(q.options[q.correctIndex]).toBeTruthy();

      const validated = validateProductionQuestion({
        id: q.key,
        competencyId: "c-test",
        prompt: q.prompt,
        options: q.options,
        correctOptionId: String(q.correctIndex),
        explanation: q.explanation,
        difficulty: q.difficulty,
        reviewStatus: "APPROVED",
        maxMarks: q.maxMarks ?? 1,
      });
      expect(validated).not.toBeNull();
      countsByCompetency.set(q.competencyName, (countsByCompetency.get(q.competencyName) ?? 0) + 1);
    }

    for (const comp of PUBLIC_COMPETENCIES) {
      expect(countsByCompetency.get(comp.name) ?? 0).toBeGreaterThanOrEqual(2);
    }
  });

  it("rejects unapproved questions, invalid answer indices, duplicate options, and synthetic stubs", () => {
    const base = {
      id: "q-bad",
      competencyId: "comp-1",
      prompt: "Valid statistical question?",
      options: ["A", "B", "C", "D"],
      correctOptionId: "0",
      explanation: "Because A.",
      difficulty: "BEGINNER",
      reviewStatus: "APPROVED",
      maxMarks: 1,
    };

    expect(validateProductionQuestion({ ...base, reviewStatus: "DRAFT" })).toBeNull();
    expect(validateProductionQuestion({ ...base, reviewStatus: "REJECTED" })).toBeNull();
    expect(validateProductionQuestion({ ...base, correctOptionId: "9" })).toBeNull();
    expect(validateProductionQuestion({ ...base, options: ["A", "A", "C", "D"] })).toBeNull();
    expect(validateProductionQuestion({ ...base, options: ["OnlyOne"] })).toBeNull();
    expect(validateProductionQuestion({
      ...base,
      prompt: "Which statement best supports understanding of Survey Design?",
    })).toBeNull();
  });
});
