"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import { 
  ShieldCheck, 
  ShieldAlert, 
  Maximize, 
  Clock, 
  CheckCircle2, 
  AlertCircle, 
  ArrowLeft, 
  ArrowRight, 
  Send, 
  Check, 
  RotateCcw,
  Sparkles,
  Lock
} from "lucide-react";
import { useTranslation } from "@/components/language/language-provider";
import { SecureAssessmentInstructions } from "./secure-assessment-instructions";
import { useSecureAssessment } from "./use-secure-assessment";

export interface SecureQuestion {
  id: string;
  prompt: string;
  options: string[];
  difficulty: string;
  competencyName?: string;
  maxMarks?: number;
}

interface SecureQuizRunnerProps {
  assessmentId: string;
  initialQuestions?: SecureQuestion[];
  timeLimitMinutes?: number;
}

export function SecureQuizRunner({
  assessmentId,
  initialQuestions = [],
  timeLimitMinutes = 15,
}: SecureQuizRunnerProps) {
  const router = useRouter();
  const { t, tEntity } = useTranslation();

  // Lifecycle stage: "INSTRUCTIONS" | "RUNNING" | "COMPLETED"
  const [stage, setStage] = useState<"INSTRUCTIONS" | "RUNNING" | "COMPLETED">("INSTRUCTIONS");

  // Attempt & question state
  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [assessmentTitle, setAssessmentTitle] = useState<string>("Standard Secure Assessment");
  const [questions, setQuestions] = useState<SecureQuestion[]>(initialQuestions);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [expiresAt, setExpiresAt] = useState<string | null>(null);
  const [remainingSeconds, setRemainingSeconds] = useState<number>(timeLimitMinutes * 60);

  // Status flags
  const [isStarting, setIsStarting] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);
  const [showConfirmSubmit, setShowConfirmSubmit] = useState(false);

  // Result state
  const [result, setResult] = useState<{
    assessmentScore: number;
    scorePercent: number;
    passed: boolean;
    correctCount: number;
    totalQuestions: number;
    oldScore: number;
    newScore: number;
    readiness: number | null;
    competencyBreakdown?: Array<{
      competencyId: string;
      competencyName: string;
      questionCount: number;
      earnedMarks: number;
      maxMarks: number;
      assessedScorePercent: number;
      oldScore: number | null;
      newScore: number;
    }>;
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
  } | null>(null);

  // Auto-submit callback (for timer expiration or violation threshold)
  const handleAutoSubmit = useCallback(async (reason: string) => {
    if (isSubmitting || stage === "COMPLETED") return;
    setIsSubmitting(true);

    try {
      const res = await fetch(`/api/assessments/${assessmentId}/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          attemptId,
          answers,
          reason,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        setResult(data);
        setStage("COMPLETED");

        // Exit fullscreen upon completion
        if (document.fullscreenElement && document.exitFullscreen) {
          document.exitFullscreen().catch(() => {});
        }
      } else {
        console.error("Submission failed with status:", res.status);
      }
    } catch (err) {
      console.error("Error submitting assessment:", err);
    } finally {
      setIsSubmitting(false);
    }
  }, [assessmentId, attemptId, answers, isSubmitting, stage]);

  // Secure assessment controller hook
  const {
    isFullscreen,
    showFullscreenPrompt,
    violationCount,
    activeWarning,
    requestFullscreen,
    dismissWarning,
  } = useSecureAssessment({
    assessmentId,
    attemptId,
    isActive: stage === "RUNNING",
    violationLimit: 3,
    onAutoSubmit: handleAutoSubmit,
  });

  // Begin assessment action
  const handleBeginAssessment = async () => {
    setIsStarting(true);
    setStartError(null);

    try {
      const res = await fetch(`/api/assessments/${assessmentId}/start`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ violationLimit: 3 }),
      });

      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.error || "Failed to initialize secure session.");
      }

      const data = await res.json();
      setAttemptId(data.attemptId);
      setAssessmentTitle(data.assessmentTitle || "Assessment");
      setQuestions(data.questions || []);
      setExpiresAt(data.expiresAt);

      if (data.savedAnswers && typeof data.savedAnswers === "object") {
        setAnswers(data.savedAnswers);
      }

      // Calculate initial remaining seconds
      if (data.expiresAt) {
        const diffMs = new Date(data.expiresAt).getTime() - Date.now();
        setRemainingSeconds(Math.max(0, Math.floor(diffMs / 1000)));
      }

      setStage("RUNNING");
    } catch (err: any) {
      console.error("Failed to start secure assessment:", err);
      setStartError(err.message || "Failed to start secure assessment.");
    } finally {
      setIsStarting(false);
    }
  };

  // Timer countdown effect
  useEffect(() => {
    if (stage !== "RUNNING" || !expiresAt) return;

    const interval = setInterval(() => {
      const diffMs = new Date(expiresAt).getTime() - Date.now();
      const secs = Math.max(0, Math.floor(diffMs / 1000));
      setRemainingSeconds(secs);

      if (secs <= 0) {
        clearInterval(interval);
        handleAutoSubmit("TIMER_EXPIRED");
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [stage, expiresAt, handleAutoSubmit]);

  // Autosave answers function
  const triggerAutosave = useCallback(async (updatedAnswers: Record<string, number>) => {
    if (!attemptId || stage !== "RUNNING") return;
    setIsSaving(true);
    try {
      await fetch(`/api/assessments/${assessmentId}/save`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          attemptId,
          answers: updatedAnswers,
        }),
      });
    } catch (err) {
      console.warn("Autosave failed (offline or transient):", err);
    } finally {
      setIsSaving(false);
    }
  }, [attemptId, assessmentId, stage]);

  // Handle option select
  const handleSelectOption = (questionId: string, optionIndex: number) => {
    const updated = { ...answers, [questionId]: optionIndex };
    setAnswers(updated);
    triggerAutosave(updated);
  };

  // Normal submit button
  const handleManualSubmit = async () => {
    setShowConfirmSubmit(false);
    await handleAutoSubmit("NORMAL");
  };

  // Format seconds to MM:SS
  const formatTime = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const s = secs % 60;
    return `${mins.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  };

  // ─────────────────────────────────────────────────────────────────────────────
  // STAGE 1: Instructions & Agreement
  // ─────────────────────────────────────────────────────────────────────────────
  if (stage === "INSTRUCTIONS") {
    return (
      <SecureAssessmentInstructions
        assessmentTitle={assessmentTitle}
        timeLimitMinutes={timeLimitMinutes}
        questionCount={questions.length || 5}
        onBegin={handleBeginAssessment}
        isStarting={isStarting}
        errorMessage={startError}
      />
    );
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // STAGE 3: Completed & Result Review
  // ─────────────────────────────────────────────────────────────────────────────
  if (stage === "COMPLETED" && result) {
    const isPassing = (result.scorePercent ?? result.assessmentScore) >= 60;

    return (
      <div className="max-w-4xl mx-auto space-y-8 animate-fade-up pb-16">
        {/* Result Header */}
        <div className="glass-panel rounded-3xl p-8 border-t-[3px] border-t-primary-container text-center relative overflow-hidden shadow-2xl">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-primary-container/30 bg-primary-container/20 font-label-caps text-xs text-primary-container mb-4">
            <CheckCircle2 className="w-4 h-4" />
            ASSESSMENT COMPLETE · SECURE MODE
          </div>

          <h2 className="font-display text-4xl font-bold text-on-surface mb-2">
            Assessment Score: <span className={isPassing ? "text-primary-container" : "text-amber-400"}>{result.scorePercent ?? result.assessmentScore}%</span>
          </h2>

          <div className="flex flex-wrap items-center justify-center gap-3 my-4">
            <span className={`px-3 py-1 rounded-full text-xs font-label-caps font-bold ${
              isPassing 
                ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/30" 
                : "bg-rose-500/10 text-rose-400 border border-rose-500/30"
            }`}>
              {isPassing ? "STATUS: PASSED" : "STATUS: NEEDS IMPROVEMENT"}
            </span>

            {result.submissionReason === "VIOLATION_LIMIT_EXCEEDED" && (
              <span className="px-3 py-1 rounded-full text-xs font-label-caps bg-rose-500/20 text-rose-300 border border-rose-500/40">
                AUTO-SUBMITTED: VIOLATION LIMIT EXCEEDED
              </span>
            )}

            {result.submissionReason === "TIMER_EXPIRED" && (
              <span className="px-3 py-1 rounded-full text-xs font-label-caps bg-amber-500/20 text-amber-300 border border-amber-500/40">
                AUTO-SUBMITTED: TIME EXPIRED
              </span>
            )}

            <span className="px-3 py-1 rounded-full text-xs font-label-caps bg-surface-container text-on-surface-variant border border-white/5">
              Integrity Violations: {result.violationCount}/3
            </span>
          </div>

          {result.competencyBreakdown && result.competencyBreakdown.length > 0 ? (
            <div className="mt-6 text-left">
              <p className="text-xs font-label-caps text-on-surface-variant uppercase tracking-wider mb-3">
                Competency-Level Scores Updated
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                {result.competencyBreakdown.map((item) => (
                  <div key={item.competencyId} className="rounded-2xl border border-outline-variant bg-surface-container p-4">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-semibold text-sm text-on-surface">{item.competencyName}</p>
                      <span className="text-sm font-bold text-primary-container">{item.assessedScorePercent}%</span>
                    </div>
                    <p className="mt-1 text-xs text-on-surface-variant">
                      Marks: {item.earnedMarks}/{item.maxMarks} · Profile: {item.oldScore === null ? `Baseline → ${item.newScore}` : `${item.oldScore} → ${item.newScore}`}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <p className="text-on-surface-variant text-base mt-2">
              Competency score updated: <strong className="text-on-surface">{result.oldScore}</strong> → <strong className="text-primary-container">{result.newScore}</strong>
            </p>
          )}

          <div className="mt-4 pt-4 border-t border-outline-variant text-xs text-on-surface-variant">
            {result.readiness !== null
              ? <>Target role readiness updated to <strong className="text-on-surface">{result.readiness}%</strong></>
              : "View your updated Skill Gaps and personalized learning path based on these competency scores."}
          </div>
        </div>

        {/* Detailed Review */}
        <div className="space-y-4">
          <div className="flex items-center justify-between px-2">
            <h3 className="font-display text-xl font-bold text-on-surface">
              Detailed Question Review ({result.correctCount}/{result.totalQuestions} Correct)
            </h3>
            <span className="text-xs text-on-surface-variant font-label-caps">
              Grounded MoSPI Methodology
            </span>
          </div>

          {result.review.map((item, idx) => (
            <article
              key={idx}
              className={`rounded-2xl p-6 border transition-all ${
                item.isCorrect
                  ? "bg-primary-container/5 border-primary-container/20 shadow-[0_0_20px_rgba(57,255,20,0.03)]"
                  : "bg-error/5 border-error/20"
              }`}
            >
              <div className="flex gap-4">
                <div
                  className={`mt-1 shrink-0 w-7 h-7 rounded-full flex items-center justify-center font-bold text-xs ${
                    item.isCorrect
                      ? "bg-primary-container/20 text-primary-container"
                      : "bg-error/20 text-error"
                  }`}
                >
                  {item.isCorrect ? <Check className="w-4 h-4" /> : "✕"}
                </div>

                <div className="space-y-4 flex-1 min-w-0">
                  <p className="font-medium text-base text-on-surface leading-relaxed">
                    <span className="text-on-surface-variant font-mono text-xs mr-2">Q{idx + 1}.</span>
                    {item.prompt}
                  </p>

                  <div className="space-y-2 text-xs">
                    {item.options.map((opt, optIdx) => {
                      const isSelected = item.selectedDisplayIndex === optIdx;
                      const isCorrectOpt = item.correctDisplayIndex === optIdx;

                      let optClass = "border-outline-variant bg-surface-container text-on-surface-variant";
                      if (isCorrectOpt) {
                        optClass = "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-bold";
                      } else if (isSelected && !item.isCorrect) {
                        optClass = "border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300";
                      }

                      return (
                        <div
                          key={optIdx}
                          className={`p-3 rounded-xl border flex items-center justify-between ${optClass}`}
                        >
                          <div className="flex items-center gap-2.5">
                            <span className="w-5 h-5 rounded-full border border-current/30 flex items-center justify-center text-[10px]">
                              {String.fromCharCode(65 + optIdx)}
                            </span>
                            <span>{opt}</span>
                          </div>

                          <div className="flex items-center gap-2 text-[10px] uppercase font-label-caps">
                            {isSelected && <span className="opacity-80">(Your Answer)</span>}
                            {isCorrectOpt && <span className="text-emerald-700 dark:text-emerald-400">✓ Correct</span>}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="p-4 bg-surface-container rounded-xl border border-outline-variant text-xs text-on-surface-variant leading-relaxed">
                    <strong className="text-on-surface block mb-1">Methodology Explanation:</strong>
                    {item.explanation}
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center justify-center gap-4 pt-4">
          <button
            onClick={() => router.push("/nextgen/recommendations")}
            className="glow-button-primary px-8 py-3 rounded-xl text-xs font-bold font-label-caps"
          >
            VIEW LEARNING PATH
          </button>
          <button
            onClick={() => router.push("/learner/gaps")}
            className="glow-button-secondary px-8 py-3 rounded-xl text-xs font-bold font-label-caps"
          >
            VIEW SKILL GAPS
          </button>
          <button
            onClick={() => router.push("/learner/assessments")}
            className="px-6 py-3 rounded-xl border border-outline-variant text-xs font-bold font-label-caps text-on-surface hover:bg-surface-container"
          >
            RETURN TO ASSESSMENTS
          </button>
        </div>
      </div>
    );
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // STAGE 2: Active Secure Assessment Runner
  // ─────────────────────────────────────────────────────────────────────────────
  const currentQ = questions[currentIndex] || questions[0];
  const answeredCount = Object.keys(answers).length;
  const isTimeCritical = remainingSeconds < 300; // < 5 mins

  return (
    <div className="space-y-6 max-w-4xl mx-auto pb-16 select-none relative">
      {/* Top Secure Control Bar */}
      <div className="glass-panel p-4 md:p-5 rounded-2xl border border-white/10 flex flex-wrap items-center justify-between gap-4 shadow-xl">
        <div className="flex items-center gap-3">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-primary-container/30 bg-primary-container/10 font-label-caps text-xs text-primary-container font-bold">
            <Lock className="w-3.5 h-3.5" />
            SECURE ASSESSMENT ACTIVE
          </div>

          <div className="hidden sm:flex items-center gap-2 text-xs font-label-caps text-on-surface-variant">
            <span className={`w-2 h-2 rounded-full ${isFullscreen ? "bg-emerald-400 animate-pulse" : "bg-amber-400"}`} />
            <span>{isFullscreen ? "Fullscreen Verified" : "Fullscreen Window"}</span>
          </div>
        </div>

        <div className="flex items-center gap-4">
          {/* Autosave Status */}
          <div className="text-[11px] font-label-caps text-on-surface-variant flex items-center gap-1.5">
            {isSaving ? (
              <>
                <RotateCcw className="w-3.5 h-3.5 animate-spin text-primary-container" />
                <span>Autosaving...</span>
              </>
            ) : (
              <>
                <Check className="w-3.5 h-3.5 text-primary-container" />
                <span>Saved</span>
              </>
            )}
          </div>

          {/* Violations Counter */}
          <div className={`px-2.5 py-1 rounded-lg text-xs font-label-caps font-bold border ${
            violationCount === 0
              ? "bg-surface-container text-on-surface-variant border-white/5"
              : violationCount >= 3
              ? "bg-rose-500/20 text-rose-300 border-rose-500/40 animate-pulse"
              : "bg-amber-500/20 text-amber-300 border-amber-500/40"
          }`}>
            Violations: {violationCount}/3
          </div>

          {/* Timer Display */}
          <div className={`flex items-center gap-2 px-3 py-1.5 rounded-xl font-mono text-sm font-bold border ${
            isTimeCritical
              ? "bg-rose-500/20 text-rose-400 border-rose-500/40 animate-pulse"
              : "bg-surface-container text-primary-container border-primary-container/30"
          }`}>
            <Clock className="w-4 h-4" />
            <span>{formatTime(remainingSeconds)}</span>
          </div>
        </div>
      </div>

      {/* Question Stepper / Palette */}
      <div className="glass-panel p-4 rounded-2xl border border-white/5 flex flex-wrap items-center justify-between gap-3">
        <span className="text-xs font-label-caps text-on-surface-variant">
          Question {currentIndex + 1} of {questions.length} ({answeredCount} answered)
        </span>

        <div className="flex items-center gap-1.5">
          {questions.map((q, idx) => {
            const isAnswered = answers[q.id] !== undefined;
            const isCurrent = idx === currentIndex;

            return (
              <button
                key={q.id}
                onClick={() => setCurrentIndex(idx)}
                className={`w-8 h-8 rounded-xl text-xs font-mono font-bold transition-all ${
                  isCurrent
                    ? "bg-primary-container text-surface border border-primary-container shadow-[0_0_15px_rgba(57,255,20,0.3)] scale-105"
                    : isAnswered
                    ? "bg-primary-container/20 text-primary-container border border-primary-container/30"
                    : "bg-surface-container text-on-surface-variant border border-white/5 hover:bg-surface-container-high"
                }`}
              >
                {idx + 1}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Question Card (Protected from copy / selection) */}
      {currentQ && (
        <div className="glass-panel rounded-3xl p-6 md:p-10 border-t-[3px] border-t-primary-container space-y-6 shadow-2xl relative select-none">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              {currentQ.competencyName && (
                <span className="text-xs font-label-caps px-3 py-1 rounded-full bg-primary/10 text-primary border border-primary/20">
                  {currentQ.competencyName}
                </span>
              )}
              <span className="text-xs font-label-caps px-3 py-1 rounded-full bg-surface-container-high text-on-surface-variant border border-white/5">
                Difficulty: {currentQ.difficulty.toUpperCase()}
              </span>
              {currentQ.maxMarks && (
                <span className="text-xs font-label-caps px-3 py-1 rounded-full bg-surface-container-high text-on-surface-variant border border-white/5">
                  {currentQ.maxMarks} {currentQ.maxMarks === 1 ? "Mark" : "Marks"}
                </span>
              )}
            </div>
            <span className="text-[11px] font-label-caps text-on-surface-variant">
              Single Choice (MCQ)
            </span>
          </div>

          <h2 className="font-display text-xl md:text-2xl font-bold text-on-surface leading-relaxed">
            {currentQ.prompt}
          </h2>

          {/* Options */}
          <div className="space-y-3 pt-2">
            {currentQ.options.map((optionText, optIdx) => {
              const isSelected = answers[currentQ.id] === optIdx;

              return (
                <button
                  key={optIdx}
                  type="button"
                  onClick={() => handleSelectOption(currentQ.id, optIdx)}
                  className={`w-full text-left p-4 rounded-2xl border transition-all flex items-center justify-between gap-4 ${
                    isSelected
                      ? "bg-primary-container/10 border-primary-container text-on-surface shadow-[0_0_20px_rgba(57,255,20,0.08)] scale-[1.01]"
                      : "bg-surface-container/60 hover:bg-surface-container border-outline-variant text-on-surface hover:text-on-surface"
                  }`}
                >
                  <div className="flex items-center gap-3.5">
                    <span className={`w-7 h-7 rounded-xl flex items-center justify-center font-bold text-xs border ${
                      isSelected
                        ? "bg-primary-container text-surface border-primary-container"
                        : "bg-surface-container-high text-on-surface-variant border-outline"
                    }`}>
                      {String.fromCharCode(65 + optIdx)}
                    </span>
                    <span className="text-sm font-medium leading-relaxed">{optionText}</span>
                  </div>

                  <div className={`w-5 h-5 rounded-full border flex items-center justify-center ${
                    isSelected ? "border-primary-container bg-primary-container/20 text-primary-container" : "border-outline"
                  }`}>
                    {isSelected && <span className="w-2.5 h-2.5 rounded-full bg-primary-container" />}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Navigation Controls */}
          <div className="pt-6 border-t border-outline-variant flex items-center justify-between gap-4">
            <button
              disabled={currentIndex === 0}
              onClick={() => setCurrentIndex((prev) => Math.max(0, prev - 1))}
              className="px-4 py-2.5 rounded-xl border border-outline bg-surface-container-low text-xs font-label-caps text-on-surface hover:bg-surface-container-high disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-2"
            >
              <ArrowLeft className="w-4 h-4" />
              Previous
            </button>

            <div className="flex items-center gap-3">
              {currentIndex < questions.length - 1 ? (
                <button
                  onClick={() => setCurrentIndex((prev) => Math.min(questions.length - 1, prev + 1))}
                  className="px-6 py-2.5 rounded-xl glow-button-secondary text-xs font-label-caps font-bold flex items-center gap-2"
                >
                  Next
                  <ArrowRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  onClick={() => setShowConfirmSubmit(true)}
                  className="px-6 py-2.5 rounded-xl glow-button-primary text-xs font-label-caps font-bold flex items-center gap-2"
                >
                  <Send className="w-4 h-4" />
                  Submit Assessment
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Floating Submit Action if all questions answered */}
      {answeredCount === questions.length && currentIndex !== questions.length - 1 && (
        <div className="fixed bottom-6 right-6 z-30 animate-fade-up">
          <button
            onClick={() => setShowConfirmSubmit(true)}
            className="glow-button-primary px-6 py-3 rounded-2xl shadow-2xl flex items-center gap-2.5 text-xs font-bold font-label-caps"
          >
            <CheckCircle2 className="w-4 h-4" />
            FINISH & SUBMIT ({answeredCount}/{questions.length})
          </button>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────────────────────
          MODAL 1: Fullscreen Required (Paused State)
          ───────────────────────────────────────────────────────────────────────────── */}
      {showFullscreenPrompt && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-surface max-w-md w-full p-8 rounded-3xl border border-rose-500/40 text-center space-y-6 shadow-2xl">
            <div className="w-16 h-16 rounded-full bg-rose-500/10 border border-rose-500/30 flex items-center justify-center mx-auto text-rose-600 dark:text-rose-400">
              <Maximize className="w-8 h-8 animate-pulse" />
            </div>

            <div className="space-y-2">
              <h3 className="font-display text-2xl font-bold text-on-surface">
                Fullscreen Mode Required
              </h3>
              <p className="text-on-surface-variant text-sm leading-relaxed">
                You have exited fullscreen mode. In accordance with official security protocol, the assessment has been paused and a violation has been recorded.
              </p>
            </div>

            <div className="p-3 bg-surface-container rounded-xl text-xs text-rose-700 dark:text-rose-300 border border-rose-500/30 font-medium">
              Violation Count: {violationCount}/3 · Reaching 4 violations will result in automatic submission.
            </div>

            <button
              onClick={requestFullscreen}
              className="w-full glow-button-primary py-3.5 px-5 rounded-xl font-label-caps text-xs font-bold"
            >
              RETURN TO FULLSCREEN & RESUME
            </button>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────────────────────
          MODAL 2: Active Security Warning
          ───────────────────────────────────────────────────────────────────────────── */}
      {activeWarning && !showFullscreenPrompt && (
        <div className="fixed inset-0 z-40 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-surface max-w-md w-full p-8 rounded-3xl border border-amber-500/40 text-center space-y-6 shadow-2xl">
            <div className="w-14 h-14 rounded-full bg-amber-500/10 border border-amber-500/30 flex items-center justify-center mx-auto text-amber-600 dark:text-amber-400">
              <ShieldAlert className="w-7 h-7" />
            </div>

            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/40 text-[11px] font-label-caps font-bold">
                WARNING {activeWarning.currentCount} OF 3
              </div>
              <h3 className="font-display text-2xl font-bold text-on-surface">
                {activeWarning.title}
              </h3>
              <p className="text-on-surface-variant text-sm leading-relaxed">
                {activeWarning.message}
              </p>
            </div>

            <p className="text-[11px] text-on-surface-variant">
              Please maintain focus on your assessment. Repeated actions will trigger an automated server submission.
            </p>

            <button
              onClick={dismissWarning}
              className="w-full glow-button-primary py-3 px-5 rounded-xl font-label-caps text-xs font-bold"
            >
              I UNDERSTAND · RESUME ASSESSMENT
            </button>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────────────────────
          MODAL 3: Confirm Submission
          ───────────────────────────────────────────────────────────────────────────── */}
      {showConfirmSubmit && (
        <div className="fixed inset-0 z-40 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-surface max-w-md w-full p-8 rounded-3xl border border-outline-variant text-center space-y-6 shadow-2xl">
            <div className="w-14 h-14 rounded-full bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center mx-auto text-emerald-600 dark:text-emerald-400">
              <Send className="w-6 h-6" />
            </div>

            <div className="space-y-2">
              <h3 className="font-display text-2xl font-bold text-on-surface">
                Submit Assessment?
              </h3>
              <p className="text-on-surface-variant text-sm leading-relaxed">
                You have answered <strong className="text-on-surface">{answeredCount}</strong> of <strong className="text-on-surface">{questions.length}</strong> questions.
                {answeredCount < questions.length && (
                  <span className="text-amber-600 dark:text-amber-400 font-medium block mt-1">
                    Warning: You have {questions.length - answeredCount} unanswered questions.
                  </span>
                )}
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <button
                type="button"
                onClick={() => setShowConfirmSubmit(false)}
                className="flex-1 py-3 px-4 rounded-xl border border-outline bg-surface-container-low text-xs font-label-caps font-semibold text-on-surface hover:bg-surface-container-high transition-colors"
              >
                KEEP EDITING
              </button>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={handleManualSubmit}
                className="flex-1 glow-button-primary py-3 px-4 rounded-xl text-xs font-label-caps font-bold shadow-lg"
              >
                {isSubmitting ? "SUBMITTING..." : "CONFIRM SUBMISSION"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

