import { describe, expect, it } from "vitest";
import { selectBalancedQuestionsForCompetencies } from "@/lib/assessment/baseline-builder";
import type { ValidatedQuestion } from "@/lib/assessment/question-bank";

function makeQ(id: string, competencyId: string, difficulty = "BEGINNER"): ValidatedQuestion {
  return {
    id,
    competencyId,
    prompt: `Question ${id}?`,
    options: ["A", "B", "C", "D"],
    correctIndex: 0,
    explanation: "Explanation",
    difficulty,
    maxMarks: 1,
    secondaryCompetencies: [],
  };
}

describe("role baseline assessment question selection", () => {
  it("selects distinct balanced questions only for target role competencies", () => {
    const pool: ValidatedQuestion[] = [
      makeQ("q-py-1", "TECH001", "BEGINNER"),
      makeQ("q-py-2", "TECH001", "INTERMEDIATE"),
      makeQ("q-sql-1", "TECH003", "BEGINNER"),
      makeQ("q-sql-2", "TECH003", "ADVANCED"),
      makeQ("q-surv-1", "STAT001", "BEGINNER"),
      makeQ("q-surv-2", "STAT001", "INTERMEDIATE"),
      makeQ("q-samp-1", "STAT002", "BEGINNER"),
      makeQ("q-samp-2", "STAT002", "INTERMEDIATE"),
    ];

    const dataAnalystSet = selectBalancedQuestionsForCompetencies(pool, ["TECH001", "TECH003"], 3, 18);
    const statOfficerSet = selectBalancedQuestionsForCompetencies(pool, ["STAT001", "STAT002"], 3, 18);

    expect(dataAnalystSet.map((q) => q.competencyId)).toEqual(["TECH001", "TECH003", "TECH001", "TECH003"]);
    expect(statOfficerSet.map((q) => q.competencyId)).toEqual(["STAT001", "STAT002", "STAT001", "STAT002"]);

    // Question sets for distinct roles do not overlap
    const analystIds = new Set(dataAnalystSet.map((q) => q.id));
    const statIds = new Set(statOfficerSet.map((q) => q.id));
    for (const id of analystIds) {
      expect(statIds.has(id)).toBe(false);
    }
  });

  it("never repeats duplicate question IDs", () => {
    const duplicate = makeQ("q-dup", "TECH001", "BEGINNER");
    const selected = selectBalancedQuestionsForCompetencies([duplicate, duplicate, makeQ("q-2", "TECH001", "INTERMEDIATE")], ["TECH001"]);
    expect(selected.map((q) => q.id)).toEqual(["q-dup", "q-2"]);
  });
});
