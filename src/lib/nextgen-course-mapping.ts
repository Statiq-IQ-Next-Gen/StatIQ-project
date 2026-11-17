import type { Recommendation } from "@/lib/nextgen-api";

export interface ExistingCourseMapping {
  researchCourseId: string;
  existingCourseId: string;
  competencyId: string;
  competencyName: string;
}

/**
 * Additional fields returned by the LIVE Next Gen recommendation
 * endpoint.
 *
 * These are optional because the older research recommendation
 * endpoint does not return all of these fields.
 */
export interface LiveRecommendationFields {
  research_competency_id?: string | null;
  application_competency_id?: string | null;
  current_score?: number | null;
  required_score?: number | null;
  gap_score?: number | null;
  gap_priority_score?: number | null;
  competency_match?: number | null;
  gap_priority_normalized?: number | null;
  difficulty_match?: number | null;
  learning_history_score?: number | null;
  recommendation_reason?: string | null;
  history_reason?: string | null;
  availableInCatalogue?: boolean;
  existingCourseId?: string | null;
}

/**
 * A recommendation can come from either:
 *
 * 1. The original research CSV recommendation endpoint.
 * 2. The new live recommendation endpoint.
 */
export type NextGenRecommendation =
  Recommendation & LiveRecommendationFields;

/**
 * Maps research competency IDs to the competency IDs already
 * used by the main StatIQ application.
 *
 * Research competency IDs:
 * STAT001, STAT002, ...
 * TECH001, TECH002, ...
 * DIG001, ...
 * BEH001, ...
 *
 * Application competency IDs:
 * c-survey, c-sampling, c-python, c-sql, ...
 */
const RESEARCH_TO_APP_COMPETENCY: Record<string, string> = {
  STAT001: "c-survey",
  STAT002: "c-sampling",
  STAT003: "c-na",
  STAT004: "c-price",
  STAT005: "c-labour",
  STAT006: "c-quality",

  TECH001: "c-python",
  TECH002: "c-r",
  TECH003: "c-sql",
  TECH004: "c-viz",
  TECH005: "c-aiml",
  TECH006: "c-api",

  DIG001: "c-cyber",
  DIG002: "c-privacy",
  DIG003: "c-dgov",

  BEH001: "c-comm",
  BEH002: "c-lead",
  BEH003: "c-coord",
  BEH004: "c-lead",
};

/**
 * Maps application competency IDs to the existing StatIQ course
 * that should be opened when the learner clicks Start Learning.
 *
 * This is the most important fallback for LIVE recommendations.
 *
 * Example:
 *
 * Python → c-python → crs-python-etl
 * SQL → c-sql → crs-sql-os
 */
const APPLICATION_COMPETENCY_TO_COURSE: Record<
  string,
  string
> = {
  "c-survey": "crs-sampling",
  "c-sampling": "crs-sampling",
  "c-na": "crs-na",
  "c-price": "crs-plfs",
  "c-labour": "crs-plfs",
  "c-quality": "crs-quality",

  "c-python": "crs-python-etl",
  "c-r": "crs-python-etl",
  "c-sql": "crs-sql-os",
  "c-viz": "crs-viz",
  "c-aiml": "crs-aiml",
  "c-api": "crs-api",

  "c-cyber": "crs-cyber",
  "c-privacy": "crs-cyber",
  "c-dgov": "crs-cloud",

  "c-comm": "crs-lead",
  "c-lead": "crs-lead",
  "c-coord": "crs-lead",
};

/**
 * Maps research course titles to the existing StatIQ course IDs.
 *
 * The research dataset is intentionally left unchanged.
 * We only map its output into the application catalogue.
 */
const COURSE_TITLE_TO_EXISTING_ID: Record<
  string,
  string
> = {
  "sql for official statistics": "crs-sql-os",
  "python etl for statistical pipelines":
    "crs-python-etl",
  "sampling methods for household surveys":
    "crs-sampling",
  "plfs concepts and tabulation": "crs-plfs",
  "statistical visualization for policy briefs":
    "crs-viz",
  "responsible ai for official statistics":
    "crs-aiml",
  "gis for census and survey operations":
    "crs-gis",
  "nqaf and data quality reporting":
    "crs-quality",
  "publishing statistical apis":
    "crs-api",
  "cloud patterns for statistical systems":
    "crs-cloud",
  "leading statistical production teams":
    "crs-lead",
  "sdmx and metadata for dissemination":
    "crs-sdmx",
  "national accounts compilation workshop":
    "crs-na",
  "microdata protection and cyber hygiene":
    "crs-cyber",
};

/**
 * Normalizes text before matching.
 */
function normalize(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

/**
 * Maps a research competency ID to an application competency ID.
 */
export function mapResearchCompetencyToApplication(
  researchCompetencyId: string,
): string | null {
  return (
    RESEARCH_TO_APP_COMPETENCY[
      researchCompetencyId
    ] ?? null
  );
}

/**
 * Maps an application competency ID to an existing
 * application course.
 */
export function mapApplicationCompetencyToExistingCourse(
  applicationCompetencyId: string,
): string | null {
  return (
    APPLICATION_COMPETENCY_TO_COURSE[
      applicationCompetencyId
    ] ?? null
  );
}

/**
 * Maps a research competency ID directly to an existing
 * application course.
 */
export function mapResearchCompetencyToExistingCourse(
  researchCompetencyId: string,
): string | null {
  const applicationCompetencyId =
    mapResearchCompetencyToApplication(
      researchCompetencyId,
    );

  if (!applicationCompetencyId) {
    return null;
  }

  return mapApplicationCompetencyToExistingCourse(
    applicationCompetencyId,
  );
}

/**
 * Fallback mapping based on competency name.
 *
 * This is useful when a live/research course title differs
 * from the application's course title.
 */
function mapByCompetency(
  competencyName: string,
): string | null {
  const competency = normalize(
    competencyName,
  );

  const competencyCourseMap: Record<
    string,
    string
  > = {
    sql: "crs-sql-os",
    python: "crs-python-etl",

    sampling: "crs-sampling",
    "survey design": "crs-sampling",

    "national accounts": "crs-na",

    "price statistics": "crs-plfs",
    "labour statistics": "crs-plfs",

    "data quality": "crs-quality",

    "data visualization": "crs-viz",

    "machine learning": "crs-aiml",
    "ai/ml": "crs-aiml",
    "artificial intelligence": "crs-aiml",

    gis: "crs-gis",

    cybersecurity: "crs-cyber",
    "data privacy": "crs-cyber",

    apis: "crs-api",
    "application programming interfaces":
      "crs-api",

    "cloud computing": "crs-cloud",

    leadership: "crs-lead",
    communication: "crs-lead",
    "project management": "crs-lead",
    "decision making": "crs-lead",

    metadata: "crs-sdmx",
    "metadata standards": "crs-sdmx",
  };

  return (
    competencyCourseMap[competency] ??
    null
  );
}

/**
 * Converts a research/live recommendation into the ID of
 * an existing StatIQ course.
 *
 * Mapping priority:
 *
 * 1. Existing course ID already attached.
 * 2. Application competency ID.
 * 3. Research competency ID.
 * 4. Exact course title.
 * 5. Competency name.
 */
export function mapResearchRecommendationToExistingCourse(
  recommendation: NextGenRecommendation,
): string | null {
  // ----------------------------------------------------------
  // 1. Existing course ID already mapped
  // ----------------------------------------------------------

  if (
    recommendation.existingCourseId
  ) {
    return recommendation.existingCourseId;
  }

  // ----------------------------------------------------------
  // 2. LIVE recommendation:
  // application competency ID
  // ----------------------------------------------------------

  if (
    recommendation.application_competency_id
  ) {
    const applicationCourse =
      mapApplicationCompetencyToExistingCourse(
        recommendation.application_competency_id,
      );

    if (applicationCourse) {
      return applicationCourse;
    }
  }

  // ----------------------------------------------------------
  // 3. LIVE/research recommendation:
  // research competency ID
  // ----------------------------------------------------------

  if (
    recommendation.research_competency_id
  ) {
    const researchCourse =
      mapResearchCompetencyToExistingCourse(
        recommendation.research_competency_id,
      );

    if (researchCourse) {
      return researchCourse;
    }
  }

  // ----------------------------------------------------------
  // 4. Exact course title
  // ----------------------------------------------------------

  const normalizedTitle = normalize(
    recommendation.course_title,
  );

  const directMatch =
    COURSE_TITLE_TO_EXISTING_ID[
      normalizedTitle
    ];

  if (directMatch) {
    return directMatch;
  }

  // ----------------------------------------------------------
  // 5. Competency name fallback
  // ----------------------------------------------------------

  return mapByCompetency(
    recommendation.competency,
  );
}

/**
 * Adds the existing application course ID to a
 * research/live recommendation.
 */
export function enrichRecommendationWithExistingCourse(
  recommendation: NextGenRecommendation,
) {
  const existingCourseId =
    mapResearchRecommendationToExistingCourse(
      recommendation,
    );

  return {
    ...recommendation,
    existingCourseId,
    availableInCatalogue:
      existingCourseId !== null,
  };
}

/**
 * Enriches an entire recommendation list.
 */
export function enrichRecommendationsWithExistingCourses(
  recommendations: NextGenRecommendation[],
) {
  return recommendations.map(
    enrichRecommendationWithExistingCourse,
  );
}