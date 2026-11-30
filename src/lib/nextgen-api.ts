const NEXTGEN_ENGINE_URL =
  process.env.NEXTGEN_ENGINE_URL ||
  process.env.NEXT_PUBLIC_NEXTGEN_ENGINE_URL ||
  "http://127.0.0.1:8001";

/* ============================================================
   TYPES
   ============================================================ */

export interface Learner {
  learner_id: string;
  role?: string;
  department?: string;
  experience_years?: number;
  name?: string;
  full_name?: string;
  [key: string]: unknown;
}

export interface Competency {
  competency_id: string;
  competency: string;
  current_score: number | null;
  required_score: number | null;
  gap: number | null;
  priority: string | null;
  priority_score: number | null;
  role_weight: number | null;
  importance: number | null;
}

export interface SkillGap extends Competency {}

export interface LearnerCompetenciesResponse {
  learner_id: string;
  role: string | null;
  competency_count: number;
  competencies: Competency[];
}

export interface SkillGapsResponse {
  learner_id: string;
  count: number;
  gaps: SkillGap[];
}

/* ============================================================
   RECOMMENDATION TYPES
   ============================================================ */

export interface Recommendation {
  rank: number;
  course_id: string;
  course_title: string;
  competency: string;
  gap_score: number | null;
  final_score: number | null;
}

export interface RecommendationsResponse {
  learner_id: string;
  count: number;
  recommendations: Recommendation[];
  source: string;
}

/* ============================================================
   NEXT GEN ENGINE REQUEST HELPER
   ============================================================ */

async function nextgenFetch<T>(
  endpoint: string
): Promise<T> {
  const response = await fetch(
    `${NEXTGEN_ENGINE_URL}${endpoint}`,
    {
      method: "GET",
      headers: {
        Accept: "application/json",
        ...(process.env.NEXTGEN_ENGINE_TOKEN
          ? { Authorization: `Bearer ${process.env.NEXTGEN_ENGINE_TOKEN}` }
          : {}),
      },
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    }
  );

  if (!response.ok) {
    const message = await response.text();

    throw new Error(
      `Next Gen Engine error ${response.status}: ${message}`
    );
  }

  return response.json() as Promise<T>;
}

/* ============================================================
   LEARNER
   ============================================================ */

export async function getLearner(
  learnerId: string
): Promise<{ learner: Learner }> {
  return nextgenFetch(
    `/api/v1/learners/${encodeURIComponent(
      learnerId
    )}`
  );
}

/* ============================================================
   COMPETENCIES
   ============================================================ */

export async function getLearnerCompetencies(
  learnerId: string
): Promise<LearnerCompetenciesResponse> {
  return nextgenFetch(
    `/api/v1/competencies/${encodeURIComponent(
      learnerId
    )}`
  );
}

/* ============================================================
   SKILL GAPS
   ============================================================ */

export async function getLearnerSkillGaps(
  learnerId: string
): Promise<SkillGapsResponse> {
  return nextgenFetch(
    `/api/v1/skill-gaps/${encodeURIComponent(
      learnerId
    )}`
  );
}

/* ============================================================
   PERSONALIZED RECOMMENDATIONS
   ============================================================ */

export async function getLearnerRecommendations(
  learnerId: string,
  limit = 5
): Promise<RecommendationsResponse> {
  return nextgenFetch(
    `/api/v1/recommendations/${encodeURIComponent(
      learnerId
    )}?limit=${limit}`
  );
}

/* ============================================================
   NEXT GEN ENGINE HEALTH
   ============================================================ */

export async function getNextGenHealth(): Promise<{
  status: string;
  service: string;
  research_data_available: boolean;
  files?: Record<
    string,
    {
      exists: boolean;
      path?: string;
    }
  >;
}> {
  return nextgenFetch("/health");
}

/* ============================================================
   RESEARCH DATA STATUS
   ============================================================ */

export async function getResearchStatus(): Promise<{
  research_directory: string;
  data_directory: string;
  datasets: Record<
    string,
    {
      exists: boolean;
      rows?: number;
      columns?: string[];
      error?: string;
    }
  >;
}> {
  return nextgenFetch(
    "/api/v1/research/status"
  );
}
