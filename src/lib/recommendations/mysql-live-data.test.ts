import { describe, expect, it } from "vitest";
import { mapRecommendationsToAvailableCourses } from "@/lib/recommendations/mysql-live-data";

describe("live recommendation course mapping", () => {
  it("maps exact application course IDs and excludes completed or unavailable courses", () => {
    const catalog = [
      { id: "course-1", title: "Survey Design Fundamentals", externalId: "C001", sourceExternalId: null, isAvailable: true },
      { id: "course-2", title: "Questionnaire Design", externalId: "C002", sourceExternalId: null, isAvailable: true },
      { id: "course-3", title: "Unavailable", externalId: null, sourceExternalId: null, isAvailable: false },
    ];
    const result = mapRecommendationsToAvailableCourses({ recommendations: [
      { course_id: "course-1", course_title: "Survey Design Fundamentals", final_score: 91 },
      { course_id: "course-2", course_title: "Questionnaire Design", final_score: 82 },
      { course_id: "course-3", course_title: "Unavailable", final_score: 80 },
      { course_id: "C002", course_title: "Questionnaire Design", final_score: 79 },
    ] }, catalog, [
      { course_id: "course-1", status: "COMPLETED", progress_percent: 100 },
    ]) as { recommendations: Array<Record<string, unknown>> };
    expect(result.recommendations).toEqual([
      expect.objectContaining({ course_id: "course-2", course_title: "Questionnaire Design" }),
    ]);
  });
});
