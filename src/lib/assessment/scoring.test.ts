import { describe, expect, it } from "vitest";
import { calculateCompetencyAttemptScores } from "@/lib/assessment/scoring";

describe("competency attempt scoring", () => {
  it("computes mark-weighted per-competency scores directly on baseline when prior is null", () => {
    const result = calculateCompetencyAttemptScores({
      items: [
        { questionId: "q1", competencyId: "comp-sql", competencyName: "SQL", maxMarks: 2, isCorrect: true },
        { questionId: "q2", competencyId: "comp-sql", competencyName: "SQL", maxMarks: 2, isCorrect: false },
        { questionId: "q3", competencyId: "comp-py", competencyName: "Python", maxMarks: 1, isCorrect: true },
        { questionId: "q4", competencyId: "comp-dq", competencyName: "Data Quality", maxMarks: 2, isCorrect: false },
      ],
      priorScores: new Map([
        ["comp-sql", null],
        ["comp-py", null],
        ["comp-dq", null],
      ]),
    });

    expect(result.totalEarnedMarks).toBe(3);
    expect(result.totalMaxMarks).toBe(7);
    expect(result.scorePercent).toBe(43);

    const byId = new Map(result.competencyBreakdown.map((item) => [item.competencyId, item]));
    expect(byId.get("comp-sql")).toMatchObject({ assessedScorePercent: 50, oldScore: null, newScore: 50, assessmentWeightUsed: 1 });
    expect(byId.get("comp-py")).toMatchObject({ assessedScorePercent: 100, oldScore: null, newScore: 100, assessmentWeightUsed: 1 });
    // Explicit 0% score stays 0 (never becomes null/unassessed)
    expect(byId.get("comp-dq")).toMatchObject({ assessedScorePercent: 0, oldScore: null, newScore: 0, assessmentWeightUsed: 1 });
  });

  it("applies approved 0.4 reassessment weight when prior assessed evidence exists", () => {
    const result = calculateCompetencyAttemptScores({
      items: [
        { questionId: "q1", competencyId: "comp-stat", competencyName: "Sampling", maxMarks: 1, isCorrect: true },
        { questionId: "q2", competencyId: "comp-stat", competencyName: "Sampling", maxMarks: 1, isCorrect: true },
      ],
      priorScores: new Map([["comp-stat", 40]]),
    });

    expect(result.competencyBreakdown[0]).toMatchObject({
      assessedScorePercent: 100,
      oldScore: 40,
      newScore: 64, // 40 * 0.6 + 100 * 0.4 = 64
      assessmentWeightUsed: 0.4,
    });
  });

  it("allocates secondary competency marks proportionally", () => {
    const result = calculateCompetencyAttemptScores({
      items: [
        {
          questionId: "q1",
          competencyId: "comp-primary",
          maxMarks: 10,
          isCorrect: true,
          secondaryCompetencies: [{ competencyId: "comp-secondary", weight: 0.3 }],
        },
      ],
      priorScores: new Map(),
      competencyNames: new Map([
        ["comp-primary", "Survey Design"],
        ["comp-secondary", "Sampling"],
      ]),
    });

    const byId = new Map(result.competencyBreakdown.map((item) => [item.competencyId, item]));
    expect(byId.get("comp-primary")?.maxMarks).toBeCloseTo(7);
    expect(byId.get("comp-secondary")?.maxMarks).toBeCloseTo(3);
    expect(byId.get("comp-secondary")?.newScore).toBe(100);
  });
});
