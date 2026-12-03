import { getDb, hasDb } from "@/db/client";
import {
  assessments,
  assessmentQuestions,
  questions,
  assessmentAttempts,
  assessmentAnswers,
  assessmentIntegrityEvents,
  competencies,
  employeeCompetencies,
  competencyScoreHistory,
  employees,
} from "@/db/schema";
import { db } from "@/db/store";
import { eq, and, desc, asc, inArray } from "drizzle-orm";
import { randomUUID } from "crypto";
import { scoreFromAssessment } from "@/lib/competency/engine";
import { learnerSnapshot } from "@/lib/services/intelligence";
import { validateProductionQuestion } from "@/lib/assessment/question-bank";
import { calculateCompetencyAttemptScores, type CompetencyAttemptScore } from "@/lib/assessment/scoring";

export interface SecureQuestion {
  id: string;
  prompt: string;
  options: string[];
  difficulty: string;
  competencyName?: string;
  maxMarks?: number;
}

export interface StoredQuestionMapping {
  questionId: string;
  competencyId?: string;
  competencyName?: string;
  maxMarks?: number;
  prompt: string;
  options: string[];
  difficulty: string;
  optionMapping: number[]; // displayIndex -> originalIndex
}

export interface StartAttemptResult {
  attemptId: string;
  assessmentId: string;
  assessmentTitle: string;
  questions: SecureQuestion[];
  timeLimitMinutes: number;
  startedAt: string;
  expiresAt: string;
  serverTime: string;
  violationCount: number;
  violationLimit: number;
  savedAnswers: Record<string, number>;
  resumed: boolean;
}

export interface SubmitAttemptResult {
  attemptId: string;
  assessmentId: string;
  scorePercent: number;
  passed: boolean;
  correctCount: number;
  totalQuestions: number;
  oldScore: number;
  newScore: number;
  readiness: number | null;
  competencyBreakdown: CompetencyAttemptScore[];
  submissionReason: string;
  violationCount: number;
  review: Array<{
    questionId: string;
    prompt: string;
    options: string[];
    selectedDisplayIndex: number;
    correctDisplayIndex: number;
    isCorrect: boolean;
    explanation: string;
  }>;
}

interface CachedAttempt {
  id: string;
  assessmentId: string;
  employeeId: string;
  status: "IN_PROGRESS" | "SUBMITTED" | "EXPIRED";
  startedAt: Date;
  expiresAt: Date;
  violationCount: number;
  currentAnswers: Record<string, number>;
  questionSequence: StoredQuestionMapping[];
}

// In-memory dual-layer attempt cache for high-availability & instant consistency
const globalForAttempts = globalThis as unknown as {
  __statiq_active_attempts?: Map<string, CachedAttempt>;
};
const activeAttempts = globalForAttempts.__statiq_active_attempts || new Map<string, CachedAttempt>();
globalForAttempts.__statiq_active_attempts = activeAttempts;

/**
 * Fisher-Yates array shuffle
 */
function shuffleArray<T>(array: T[]): T[] {
  const result = [...array];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

/**
 * Resolve employee ID from session (user UUID -> employeeId e.g. emp-ananya)
 */
export async function resolveEmployeeId(session: { id: string; employeeId?: string }): Promise<string> {
  if (hasDb()) {
    try {
      const mysqlDb = getDb();
      if (session.employeeId) {
        const [empById] = await mysqlDb
          .select({ id: employees.id })
          .from(employees)
          .where(eq(employees.id, session.employeeId))
          .limit(1);
        if (empById) return empById.id;
      }

      const [empByUserId] = await mysqlDb
        .select({ id: employees.id })
        .from(employees)
        .where(eq(employees.userId, session.id))
        .limit(1);
      if (empByUserId) return empByUserId.id;
    } catch (err) {
      console.error("Error resolving employeeId from MySQL:", err);
    }
  }

  // Fallback to in-memory store
  const employee = db.resolveEmployeeForSession(session as any);
  return employee?.id || session.employeeId || session.id;
}

/**
 * Load or create a secure assessment attempt with randomized questions and options.
 * Never leaks correct answers to the client.
 */
export async function startSecureAttempt(
  assessmentId: string,
  employeeId: string,
  violationLimit = 3
): Promise<StartAttemptResult> {
  const now = new Date();

  // 1. Fetch Assessment metadata
  let assessmentTitle = "Standard Secure Assessment";
  let timeLimitMinutes = 15;
  let competencyId: string | null = "c-sql";
  let assessmentKind = "COMPETENCY";

  if (hasDb()) {
    const mysqlDb = getDb();
    const [learner] = await mysqlDb.select({ organizationId: employees.organizationId })
      .from(employees).where(and(eq(employees.id, employeeId), eq(employees.isSynthetic, false))).limit(1);
    if (!learner) throw new Error("Learner profile is not available for this assessment.");
    const [asm] = await mysqlDb.select().from(assessments)
      .where(eq(assessments.id, assessmentId)).limit(1);
    if (!asm) throw new Error("Assessment not found.");
    if (asm.assignedEmployeeId && asm.assignedEmployeeId !== employeeId) {
      throw new Error("Unauthorized: this assessment is assigned to another learner.");
    }
    if (asm.createdByEmployeeId) {
      const [creator] = await mysqlDb.select({ organizationId: employees.organizationId }).from(employees)
        .where(eq(employees.id, asm.createdByEmployeeId)).limit(1);
      if (!creator || creator.organizationId !== learner.organizationId) throw new Error("This assessment is not available to your organization.");
    }
    assessmentTitle = asm.title;
    timeLimitMinutes = asm.timeLimitMinutes || 15;
    competencyId = asm.competencyId ?? null;
    assessmentKind = asm.assessmentKind || (competencyId ? "COMPETENCY" : "BASELINE_ROLE");
  } else {
    const fallbackAsm = db.getAssessment(assessmentId);
    if (fallbackAsm) {
      assessmentTitle = fallbackAsm.title;
      competencyId = fallbackAsm.competencyId;
    }
  }

  // 2. Check for active unsubmitted attempt in memory cache first
  for (const cached of activeAttempts.values()) {
    if (
      cached.assessmentId === assessmentId &&
      cached.employeeId === employeeId &&
      cached.status === "IN_PROGRESS"
    ) {
      // Check expiry with 30s grace
      if (now.getTime() > cached.expiresAt.getTime() + 30_000) {
        await submitSecureAttempt(cached.id, employeeId, cached.currentAnswers, "TIMER_EXPIRED");
        break;
      }

      // Resume active attempt
      const clientQuestions: SecureQuestion[] = cached.questionSequence.map((item) => ({
        id: item.questionId,
        prompt: item.prompt,
        options: item.options,
        difficulty: item.difficulty,
        ...(item.competencyName ? { competencyName: item.competencyName } : {}),
        ...(item.maxMarks ? { maxMarks: item.maxMarks } : {}),
      }));

      return {
        attemptId: cached.id,
        assessmentId,
        assessmentTitle,
        questions: clientQuestions,
        timeLimitMinutes,
        startedAt: cached.startedAt.toISOString(),
        expiresAt: cached.expiresAt.toISOString(),
        serverTime: now.toISOString(),
        violationCount: cached.violationCount,
        violationLimit,
        savedAnswers: cached.currentAnswers,
        resumed: true,
      };
    }
  }

  // 3. Check for active unsubmitted attempt in MySQL
  if (hasDb()) {
    try {
      const mysqlDb = getDb();
      const [activeAttempt] = await mysqlDb
        .select()
        .from(assessmentAttempts)
        .where(
          and(
            eq(assessmentAttempts.assessmentId, assessmentId),
            eq(assessmentAttempts.employeeId, employeeId),
            eq(assessmentAttempts.status, "IN_PROGRESS")
          )
        )
        .orderBy(desc(assessmentAttempts.startedAt))
        .limit(1);

      if (activeAttempt) {
        const expiresAt = activeAttempt.expiresAt
          ? new Date(activeAttempt.expiresAt)
          : new Date(now.getTime() + timeLimitMinutes * 60 * 1000);

        if (now.getTime() > expiresAt.getTime() + 30_000) {
          await submitSecureAttempt(
            activeAttempt.id,
            employeeId,
            (activeAttempt.currentAnswers as any) || {},
            "TIMER_EXPIRED"
          );
        } else {
          const seq = (activeAttempt.questionSequence as any) as StoredQuestionMapping[];

          if (Array.isArray(seq) && seq.length > 0) {
            // Hydrate cache
            activeAttempts.set(activeAttempt.id, {
              id: activeAttempt.id,
              assessmentId,
              employeeId,
              status: "IN_PROGRESS",
              startedAt: activeAttempt.startedAt ? new Date(activeAttempt.startedAt) : now,
              expiresAt,
              violationCount: activeAttempt.violationCount || 0,
              currentAnswers: (activeAttempt.currentAnswers as Record<string, number>) || {},
              questionSequence: seq,
            });

            const clientQuestions: SecureQuestion[] = seq.map((item) => ({
              id: item.questionId,
              prompt: item.prompt,
              options: item.options,
              difficulty: item.difficulty,
              ...(item.competencyName ? { competencyName: item.competencyName } : {}),
              ...(item.maxMarks ? { maxMarks: item.maxMarks } : {}),
            }));

            return {
              attemptId: activeAttempt.id,
              assessmentId,
              assessmentTitle,
              questions: clientQuestions,
              timeLimitMinutes,
              startedAt: activeAttempt.startedAt
                ? new Date(activeAttempt.startedAt).toISOString()
                : now.toISOString(),
              expiresAt: expiresAt.toISOString(),
              serverTime: now.toISOString(),
              violationCount: activeAttempt.violationCount || 0,
              violationLimit,
              savedAnswers: (activeAttempt.currentAnswers as Record<string, number>) || {},
              resumed: true,
            };
          }
        }
      }
    } catch (err) {
      console.error("Error checking active attempt in MySQL:", err);
    }
  }

  // 4. Create a NEW attempt
  let rawQuestions: Array<{
    id: string;
    competencyId: string;
    competencyName?: string;
    prompt: string;
    options: string[];
    correctIndex: number;
    difficulty: string;
    explanation: string;
    maxMarks: number;
  }> = [];

  if (hasDb()) {
    try {
      const mysqlDb = getDb();
      const baseConditions = [
        eq(assessmentQuestions.assessmentId, assessmentId),
        eq(questions.reviewStatus, "APPROVED"),
      ];
      if (competencyId) {
        baseConditions.push(eq(questions.competencyId, competencyId));
      }
      const qRows = await mysqlDb
        .select({ question: questions, competencyName: competencies.name })
        .from(assessmentQuestions)
        .innerJoin(questions, eq(questions.id, assessmentQuestions.questionId))
        .leftJoin(competencies, eq(competencies.id, questions.competencyId))
        .where(and(...baseConditions))
        .orderBy(asc(assessmentQuestions.orderIndex))
        .limit(30);

      if (qRows.length > 0) {
        const seenQuestionIds = new Set<string>();
        rawQuestions = qRows.flatMap(({ question: q, competencyName }) => {
          if (seenQuestionIds.has(q.id)) return [];
          const validated = validateProductionQuestion(q);
          if (!validated) return [];
          seenQuestionIds.add(q.id);
          return [{
            id: validated.id,
            competencyId: validated.competencyId,
            competencyName: competencyName ?? undefined,
            prompt: validated.prompt,
            options: validated.options,
            correctIndex: validated.correctIndex,
            difficulty: validated.difficulty,
            explanation: validated.explanation,
            maxMarks: validated.maxMarks,
          }];
        });
      }
    } catch (err) {
      console.error("Error fetching questions from MySQL:", err);
    }
  }

  const isRoleBaseline = assessmentKind === "BASELINE_ROLE" || assessmentKind === "SUPPLEMENTARY_ROLE" || !competencyId;
  const minimumQuestions = isRoleBaseline ? 1 : 5;
  if (hasDb() && rawQuestions.length < minimumQuestions) {
    throw new Error(
      isRoleBaseline
        ? "This baseline assessment has no reviewed questions available yet. No synthetic questions will be substituted."
        : "This assessment needs at least five reviewed questions with valid answer keys before learners can start it.",
    );
  }

  if (rawQuestions.length === 0 && !hasDb()) {
    const memQuestions = db.listQuestions(assessmentId).filter((q) => q.status === "published");
    rawQuestions = memQuestions.map((q) => ({
      id: q.id,
      competencyId: q.competencyId || competencyId || "c-sql",
      prompt: q.prompt,
      options: q.options,
      correctIndex: q.correctIndex,
      difficulty: q.difficulty,
      explanation: q.explanation,
      maxMarks: 1,
    }));
  }

  if (rawQuestions.length === 0) {
    throw new Error("No questions available for this assessment.");
  }

  // PHASE 8: Randomize question order (Fisher-Yates)
  const shuffledQuestions = shuffleArray(rawQuestions);

  // Randomize options for each question and create secure mappings
  const sequenceWithMappings: StoredQuestionMapping[] = [];
  const clientQuestions: SecureQuestion[] = [];

  for (const q of shuffledQuestions) {
    const originalIndices = q.options.map((_, idx) => idx);
    const shuffledIndices = shuffleArray(originalIndices);

    const displayOptions = shuffledIndices.map((origIdx) => q.options[origIdx]);

    sequenceWithMappings.push({
      questionId: q.id,
      competencyId: q.competencyId,
      competencyName: q.competencyName,
      maxMarks: q.maxMarks,
      prompt: q.prompt,
      options: displayOptions,
      difficulty: q.difficulty,
      optionMapping: shuffledIndices,
    });

    clientQuestions.push({
      id: q.id,
      prompt: q.prompt,
      options: displayOptions,
      difficulty: q.difficulty,
      ...(q.competencyName ? { competencyName: q.competencyName } : {}),
      maxMarks: q.maxMarks,
    });
  }

  const attemptId = randomUUID();
  const expiresAt = new Date(now.getTime() + timeLimitMinutes * 60 * 1000);

  // Save in memory cache
  const cachedAttempt: CachedAttempt = {
    id: attemptId,
    assessmentId,
    employeeId,
    status: "IN_PROGRESS",
    startedAt: now,
    expiresAt,
    violationCount: 0,
    currentAnswers: {},
    questionSequence: sequenceWithMappings,
  };
  activeAttempts.set(attemptId, cachedAttempt);

  // Persist attempt to MySQL
  if (hasDb()) {
    try {
      const mysqlDb = getDb();
      await mysqlDb.insert(assessmentAttempts).values({
        id: attemptId,
        assessmentId,
        employeeId,
        status: "IN_PROGRESS",
        startedAt: now,
        expiresAt,
        violationCount: 0,
        submissionReason: "NORMAL",
        questionSequence: sequenceWithMappings,
        currentAnswers: {},
      });
    } catch (err) {
      console.error("Error saving new attempt to MySQL:", err);
    }
  }

  db.addAttempt({
    id: attemptId,
    assessmentId,
    employeeId,
    score: 0,
    startedAt: now.toISOString(),
    submittedAt: "",
  });

  return {
    attemptId,
    assessmentId,
    assessmentTitle,
    questions: clientQuestions,
    timeLimitMinutes,
    startedAt: now.toISOString(),
    expiresAt: expiresAt.toISOString(),
    serverTime: now.toISOString(),
    violationCount: 0,
    violationLimit,
    savedAnswers: {},
    resumed: false,
  };
}

/**
 * Autosave current answers
 */
export async function saveSecureAttemptProgress(
  attemptId: string,
  employeeId: string,
  answers: Record<string, number>
): Promise<{ success: boolean; savedAt: string }> {
  const now = new Date();
  const cached = activeAttempts.get(attemptId);

  if (cached) {
    if (cached.employeeId !== employeeId) {
      throw new Error("Unauthorized attempt access.");
    }
    if (cached.status === "SUBMITTED") {
      throw new Error("Attempt already submitted.");
    }
    cached.currentAnswers = answers;
  }

  if (hasDb()) {
    try {
      const mysqlDb = getDb();
      const [attempt] = await mysqlDb
        .select()
        .from(assessmentAttempts)
        .where(and(eq(assessmentAttempts.id, attemptId), eq(assessmentAttempts.employeeId, employeeId)))
        .limit(1);

      if (!attempt) {
        if (!cached) throw new Error("Attempt not found or unauthorized.");
      } else {
        if (attempt.status === "SUBMITTED") {
          throw new Error("Attempt already submitted.");
        }
        if (attempt.expiresAt && now.getTime() > new Date(attempt.expiresAt).getTime() + 30_000) {
          throw new Error("Assessment time has expired.");
        }

        await mysqlDb
          .update(assessmentAttempts)
          .set({ currentAnswers: answers })
          .where(eq(assessmentAttempts.id, attemptId));
      }
    } catch (err: any) {
      if (err.message?.includes("already submitted") || err.message?.includes("expired")) {
        throw err;
      }
      console.error("Error autosaving to MySQL:", err);
    }
  }

  return {
    success: true,
    savedAt: now.toISOString(),
  };
}

/**
 * Record integrity violation event with debounced tracking
 */
export async function recordIntegrityViolation(
  attemptId: string,
  assessmentId: string,
  employeeId: string,
  eventType: string,
  metadata?: any,
  violationLimit = 3
): Promise<{ success: boolean; violationCount: number; shouldAutoSubmit: boolean }> {
  let violationCount = 1;
  const cached = activeAttempts.get(attemptId);

  if (cached) {
    cached.violationCount += 1;
    violationCount = cached.violationCount;
  }

  if (hasDb()) {
    try {
      const mysqlDb = getDb();
      const [attempt] = await mysqlDb
        .select()
        .from(assessmentAttempts)
        .where(and(eq(assessmentAttempts.id, attemptId), eq(assessmentAttempts.employeeId, employeeId)))
        .limit(1);

      if (attempt) {
        violationCount = (attempt.violationCount || 0) + 1;
        if (cached) cached.violationCount = violationCount;

        await mysqlDb
          .update(assessmentAttempts)
          .set({ violationCount })
          .where(eq(assessmentAttempts.id, attemptId));

        await mysqlDb.insert(assessmentIntegrityEvents).values({
          id: randomUUID(),
          attemptId,
          assessmentId,
          employeeId,
          eventType,
          violationCount,
          metadata: metadata || null,
          createdAt: new Date(),
        });
      }
    } catch (err) {
      console.error("Error recording integrity event in MySQL:", err);
    }
  }

  const shouldAutoSubmit = violationCount > violationLimit;

  return {
    success: true,
    violationCount,
    shouldAutoSubmit,
  };
}

/**
 * Server-authoritative submission and score calculation
 */
export async function submitSecureAttempt(
  attemptId: string,
  employeeId: string,
  answers: Record<string, number> = {},
  reason = "NORMAL"
): Promise<SubmitAttemptResult> {
  const now = new Date();
  const cached = activeAttempts.get(attemptId);

  if (cached) {
    if (cached.employeeId !== employeeId) {
      throw new Error("Unauthorized attempt access.");
    }
    if (cached.status === "SUBMITTED") {
      throw new Error("Attempt already submitted.");
    }
  }

  let assessmentId = cached?.assessmentId || "asm-sql";
  let competencyId: string | null = "c-sql";
  let passingScore = 60;
  let questionSequence: StoredQuestionMapping[] = cached?.questionSequence || [];
  let violationCount = cached?.violationCount || 0;

  if (hasDb()) {
    const mysqlDb = getDb();
    const [attempt] = await mysqlDb
      .select()
      .from(assessmentAttempts)
      .where(and(eq(assessmentAttempts.id, attemptId), eq(assessmentAttempts.employeeId, employeeId)))
      .limit(1);

    if (!attempt) {
      throw new Error("Attempt not found or unauthorized.");
    }
    if (attempt.status === "SUBMITTED") {
      throw new Error("Attempt already submitted.");
    }

    assessmentId = attempt.assessmentId;
    violationCount = attempt.violationCount || 0;
    if (Array.isArray(attempt.questionSequence) && attempt.questionSequence.length > 0) {
      questionSequence = attempt.questionSequence as StoredQuestionMapping[];
    }

    if (Object.keys(answers).length === 0 && attempt.currentAnswers) {
      answers = (attempt.currentAnswers as Record<string, number>) || {};
    }

    const [asm] = await mysqlDb
      .select()
      .from(assessments)
      .where(eq(assessments.id, assessmentId))
      .limit(1);
    competencyId = asm?.competencyId ?? null;
    if (asm?.passingScore != null) passingScore = asm.passingScore;
  }

  // Fallback question sequence from in-memory assessment only when running without MySQL
  if (questionSequence.length === 0 && !hasDb()) {
    const fallbackQuestions = db.listQuestions(assessmentId).filter((q) => q.status === "published");
    questionSequence = fallbackQuestions.map((q) => ({
      questionId: q.id,
      competencyId: q.competencyId,
      maxMarks: 1,
      prompt: q.prompt,
      options: q.options,
      difficulty: q.difficulty,
      optionMapping: q.options.map((_, i) => i),
    }));
  }

  // Load questions dictionary to evaluate correct answers & per-competency marks
  const questionMap = new Map<
    string,
    {
      competencyId: string;
      competencyName?: string;
      correctIndex: number;
      explanation: string;
      options: string[];
      maxMarks: number;
      secondaryCompetencies: Array<{ competencyId: string; weight: number }>;
    }
  >();

  if (hasDb()) {
    const mysqlDb = getDb();
    const seqQuestionIds = [...new Set(questionSequence.map((item) => item.questionId))];
    const qRows = seqQuestionIds.length
      ? await mysqlDb
          .select({ question: questions, competencyName: competencies.name })
          .from(questions)
          .leftJoin(competencies, eq(competencies.id, questions.competencyId))
          .where(inArray(questions.id, seqQuestionIds))
      : [];

    for (const { question: q, competencyName } of qRows) {
      let opts: string[] = [];
      try {
        opts = typeof q.options === "string" ? JSON.parse(q.options) : (q.options as string[]);
      } catch {
        opts = [];
      }
      const secondaries = Array.isArray(q.secondaryCompetencies)
        ? (q.secondaryCompetencies as Array<{ competencyId: string; weight: number }>)
        : [];
      questionMap.set(q.id, {
        competencyId: q.competencyId,
        competencyName: competencyName ?? undefined,
        correctIndex: parseInt(q.correctOptionId, 10) || 0,
        explanation: q.explanation || "",
        options: opts,
        maxMarks: typeof q.maxMarks === "number" && q.maxMarks >= 1 ? q.maxMarks : 1,
        secondaryCompetencies: secondaries,
      });
    }
  } else {
    for (const q of db.listQuestions(assessmentId)) {
      if (!questionMap.has(q.id)) {
        questionMap.set(q.id, {
          competencyId: q.competencyId,
          correctIndex: q.correctIndex,
          explanation: q.explanation,
          options: q.options,
          maxMarks: 1,
          secondaryCompetencies: [],
        });
      }
    }
  }

  // Evaluate submitted answers against optionMapping
  let correctCount = 0;
  const review: SubmitAttemptResult["review"] = [];
  const scoringItems: Array<{
    questionId: string;
    competencyId: string;
    competencyName?: string;
    maxMarks: number;
    isCorrect: boolean;
    secondaryCompetencies: Array<{ competencyId: string; weight: number }>;
  }> = [];

  for (const item of questionSequence) {
    const qData = questionMap.get(item.questionId);
    const selectedDisplayIndex = answers[item.questionId] !== undefined ? answers[item.questionId] : -1;

    let isCorrect = false;
    let correctDisplayIndex = -1;

    if (qData) {
      correctDisplayIndex = item.optionMapping.findIndex((origIdx) => origIdx === qData.correctIndex);

      if (selectedDisplayIndex >= 0 && selectedDisplayIndex < item.optionMapping.length) {
        const originalSelectedIndex = item.optionMapping[selectedDisplayIndex];
        isCorrect = originalSelectedIndex === qData.correctIndex;
      }
    }

    if (isCorrect) correctCount += 1;

    const itemCompId = qData?.competencyId || item.competencyId || competencyId || "c-sql";
    scoringItems.push({
      questionId: item.questionId,
      competencyId: itemCompId,
      competencyName: qData?.competencyName || item.competencyName,
      maxMarks: qData?.maxMarks ?? item.maxMarks ?? 1,
      isCorrect,
      secondaryCompetencies: qData?.secondaryCompetencies ?? [],
    });

    review.push({
      questionId: item.questionId,
      prompt: item.prompt,
      options: item.options,
      selectedDisplayIndex,
      correctDisplayIndex,
      isCorrect,
      explanation: qData?.explanation || "Official statistical methodology check.",
    });
  }

  const totalQuestions = questionSequence.length || 1;
  const involvedCompetencyIds = [
    ...new Set(
      scoringItems.flatMap((item) => [
        item.competencyId,
        ...item.secondaryCompetencies.map((sec) => sec.competencyId),
      ]),
    ),
  ];

  // Mark cached attempt as SUBMITTED
  if (cached) {
    cached.status = "SUBMITTED";
  }

  if (hasDb()) {
    const mysqlDb = getDb();
    const resultData = await mysqlDb.transaction(async (tx) => {
      const [attemptInTx] = await tx
        .select({ id: assessmentAttempts.id, status: assessmentAttempts.status })
        .from(assessmentAttempts)
        .where(and(eq(assessmentAttempts.id, attemptId), eq(assessmentAttempts.employeeId, employeeId)))
        .limit(1);

      if (!attemptInTx) {
        throw new Error("Attempt not found or unauthorized.");
      }
      if (attemptInTx.status === "SUBMITTED") {
        throw new Error("Attempt already submitted.");
      }

      const existingRows = involvedCompetencyIds.length
        ? await tx
            .select()
            .from(employeeCompetencies)
            .where(
              and(
                eq(employeeCompetencies.employeeId, employeeId),
                inArray(employeeCompetencies.competencyId, involvedCompetencyIds),
              ),
            )
        : [];

      const compMetaRows = involvedCompetencyIds.length
        ? await tx
            .select({ id: competencies.id, name: competencies.name })
            .from(competencies)
            .where(inArray(competencies.id, involvedCompetencyIds))
        : [];

      const existingByComp = new Map(existingRows.map((row) => [row.competencyId, row]));
      const competencyNames = new Map(compMetaRows.map((row) => [row.id, row.name]));
      const priorScores = new Map<string, number | null>();
      for (const compId of involvedCompetencyIds) {
        const ec = existingByComp.get(compId);
        priorScores.set(compId, ec?.lastAssessedAt ? ec.currentScore : null);
      }

      const scored = calculateCompetencyAttemptScores({
        items: scoringItems,
        priorScores,
        competencyNames,
        assessmentWeight: 0.4,
      });

      const updateRes = await tx
        .update(assessmentAttempts)
        .set({
          status: "SUBMITTED",
          scorePercent: scored.scorePercent,
          submittedAt: now,
          submissionReason: reason,
          currentAnswers: answers,
          competencyScores: scored.competencyBreakdown,
        })
        .where(
          and(
            eq(assessmentAttempts.id, attemptId),
            eq(assessmentAttempts.employeeId, employeeId),
            eq(assessmentAttempts.status, "IN_PROGRESS"),
          ),
        );

      const affectedRows = Array.isArray(updateRes)
        ? (updateRes[0] as { affectedRows?: number } | undefined)?.affectedRows
        : (updateRes as { affectedRows?: number } | undefined)?.affectedRows;
      if (affectedRows === 0) {
        throw new Error("Attempt already submitted.");
      }

      for (const rev of review) {
        await tx.insert(assessmentAnswers).values({
          id: randomUUID(),
          attemptId,
          questionId: rev.questionId,
          selectedOptionId: rev.selectedDisplayIndex >= 0 ? String(rev.selectedDisplayIndex) : null,
          isCorrect: rev.isCorrect,
          answeredAt: now,
        });
      }

      for (const compScore of scored.competencyBreakdown) {
        const existingEc = existingByComp.get(compScore.competencyId);
        const ecId = existingEc?.id ?? randomUUID();
        const prevNumeric = compScore.oldScore ?? 0;
        const trend =
          compScore.oldScore === null
            ? "BASELINE"
            : compScore.newScore > prevNumeric
              ? "IMPROVING"
              : compScore.newScore < prevNumeric
                ? "DECLINING"
                : "STABLE";

        if (existingEc) {
          await tx
            .update(employeeCompetencies)
            .set({
              currentScore: compScore.newScore,
              confidenceScore: "0.850",
              trend,
              lastAssessedAt: now,
              updatedAt: now,
            })
            .where(eq(employeeCompetencies.id, existingEc.id));
        } else {
          await tx
            .insert(employeeCompetencies)
            .values({
              id: ecId,
              employeeId,
              competencyId: compScore.competencyId,
              currentScore: compScore.newScore,
              targetLevel: 70,
              confidenceScore: "0.850",
              trend,
              lastAssessedAt: now,
            })
            .onDuplicateKeyUpdate({
              set: {
                currentScore: compScore.newScore,
                confidenceScore: "0.850",
                trend,
                lastAssessedAt: now,
                updatedAt: now,
              },
            });
        }

        await tx.insert(competencyScoreHistory).values({
          id: randomUUID(),
          employeeCompetencyId: ecId,
          oldScore: prevNumeric,
          newScore: compScore.newScore,
          evidenceType: "ASSESSMENT",
          evidenceRefId: attemptId,
          assessmentWeight: compScore.assessmentWeightUsed.toFixed(3),
          algorithmVersion: "v1",
        });
      }

      return scored;
    });

    const primarySummary = resultData.competencyBreakdown[0];
    return {
      attemptId,
      assessmentId,
      scorePercent: resultData.scorePercent,
      passed: resultData.scorePercent >= passingScore,
      correctCount,
      totalQuestions,
      oldScore: primarySummary?.oldScore ?? 0,
      newScore: primarySummary?.newScore ?? resultData.scorePercent,
      readiness: null,
      competencyBreakdown: resultData.competencyBreakdown,
      submissionReason: reason,
      violationCount,
      review,
    };
  }

  // In-memory store fallback when running without MySQL
  const memPriorScores = new Map<string, number | null>();
  for (const compId of involvedCompetencyIds) {
    const memEc = db.listEmployeeCompetencies(employeeId).find((i) => i.competencyId === compId);
    memPriorScores.set(compId, memEc?.lastAssessedAt ? memEc.score : null);
  }
  const scored = calculateCompetencyAttemptScores({
    items: scoringItems,
    priorScores: memPriorScores,
    assessmentWeight: 0.4,
  });

  for (const compScore of scored.competencyBreakdown) {
    db.upsertEmployeeCompetency({
      employeeId,
      competencyId: compScore.competencyId,
      score: compScore.newScore,
      targetLevel: 70,
      confidence: 0.85,
      lastAssessedAt: now.toISOString(),
      evidenceSource: "assessment",
      previousScore: compScore.oldScore ?? 0,
    });
  }

  db.addAttempt({
    id: attemptId,
    assessmentId,
    employeeId,
    score: scored.scorePercent,
    startedAt: now.toISOString(),
    submittedAt: now.toISOString(),
  });

  const emp = db.getEmployee(employeeId);
  const snapshot = emp ? learnerSnapshot(emp) : null;
  const primarySummary = scored.competencyBreakdown[0];

  return {
    attemptId,
    assessmentId,
    scorePercent: scored.scorePercent,
    passed: scored.scorePercent >= passingScore,
    correctCount,
    totalQuestions,
    oldScore: primarySummary?.oldScore ?? 0,
    newScore: primarySummary?.newScore ?? scored.scorePercent,
    readiness: snapshot?.readiness ?? 0,
    competencyBreakdown: scored.competencyBreakdown,
    submissionReason: reason,
    violationCount,
    review,
  };
}
