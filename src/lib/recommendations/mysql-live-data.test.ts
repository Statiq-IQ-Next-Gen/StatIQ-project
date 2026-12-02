import { describe, expect, it } from "vitest";
import { calculateResearchGapPriority, mapRecommendationsToAvailableCourses } from "@/lib/recommendations/mysql-live-data";

describe("live recommendation calculations and mapping", () => {
  it("uses the research priority formula and boundaries", () => {
    expect(calculateResearchGapPriority({ currentScore: 45, requiredScore: 80, roleWeight: 1, importance: 5 }))
      .toEqual({ gap: 35, priorityScore: 175, priority: 3 });
    expect(calculateResearchGapPriority({ currentScore: 90, requiredScore: 80, roleWeight: 1, importance: 5 }))
      .toEqual({ gap: 0, priorityScore: 0, priority: 0 });
    expect(calculateResearchGapPriority({ currentScore: null, requiredScore: 80, roleWeight: 1, importance: 5 }))
      .toEqual({ gap: null, priorityScore: null, priority: null });
    expect(calculateResearchGapPriority({ currentScore: 60, requiredScore: 80, roleWeight: 1, importance: 2 }))
      .toEqual({ gap: 20, priorityScore: 40, priority: 2 });
    expect(calculateResearchGapPriority({ currentScore: 70, requiredScore: 80, roleWeight: 1, importance: 3 }))
      .toEqual({ gap: 10, priorityScore: 30, priority: 1 });
  });

  it("maps research course IDs to available MySQL courses and excludes completed courses", () => {
    const catalog = [
      { id: "course-1", title: "Survey Design Fundamentals", externalId: "C001", sourceExternalId: null, isAvailable: true },
      { id: "course-2", title: "Questionnaire Design", externalId: "C002", sourceExternalId: null, isAvailable: true },
    ];
    const result = mapRecommendationsToAvailableCourses({ recommendations: [
      { course_id: "C001", course_title: "Survey Design Fundamentals", final_score: 91 },
      { course_id: "C002", course_title: "Questionnaire Design", final_score: 82 },
      { course_id: "C003", course_title: "Not in catalog", final_score: 80 },
    ] }, catalog, [
      { course_id: "course-1", status: "COMPLETED", progress_percent: 100 },
    ]) as { recommendations: Array<Record<string, unknown>> };
    expect(result.recommendations).toEqual([
      expect.objectContaining({ course_id: "course-2", research_course_id: "C002" }),
    ]);
  });
});
