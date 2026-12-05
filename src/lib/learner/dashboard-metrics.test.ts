import { describe, expect, it } from "vitest";
import { aggregateAssessedCompetenciesByDomain } from "@/lib/learner/dashboard-metrics";

describe("aggregateAssessedCompetenciesByDomain", () => {
  it("aggregates only assessed scores and preserves a genuine zero", () => {
    expect(aggregateAssessedCompetenciesByDomain([
      { domain: "Statistics", assessed: true, currentScore: 0 },
      { domain: "Statistics", assessed: true, currentScore: 40 },
      { domain: "Technology", assessed: false, currentScore: null },
    ])).toEqual([
      { categoryId: "Statistics", name: "Statistics", score: 20, assessedCount: 2 },
    ]);
  });

  it("does not invent a domain when the competency mapping is blank", () => {
    expect(aggregateAssessedCompetenciesByDomain([
      { domain: "  ", assessed: true, currentScore: 75 },
      { domain: "Research", assessed: true, currentScore: Number.NaN },
    ])).toEqual([]);
  });
});
