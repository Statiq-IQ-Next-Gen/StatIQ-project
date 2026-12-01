import { runCompleteAnalysis } from "@/lib/ai/qwen-orchestrator";
import { ok, fail } from "@/lib/api/http";
import { getSession } from "@/lib/auth/session";
import { readJsonBody } from "@/lib/http/read-json-body";
import { consumeRateLimit } from "@/lib/http/rate-limit";

export const dynamic = "force-dynamic";

/**
 * POST /api/ai/analyze
 * Canonical AI Analyst endpoint
 */
export async function POST(request: Request) {
  try {
    const session = await getSession();
    if (!session || !(session.id || session.email)) return fail("UNAUTHORIZED", "Sign in to use statistical analysis.", 401);
    const limit = consumeRateLimit(`analyst:${session.id || session.email}`, 8, 60_000);
    if (!limit.allowed) return fail("RATE_LIMITED", "Please wait before submitting another analysis.", 429);
    const parsed = await readJsonBody(request, 8 * 1024);
    if (!parsed.ok) return fail("BAD_REQUEST", parsed.error, parsed.status);
    const body = parsed.value;
    const rawQuestion = typeof body.message === "string" ? body.message : typeof body.question === "string" ? body.question : "";
    const message = rawQuestion.trim();
    const sessionId = session.id || session.email || undefined;

    if (!message || message.length > 1500) {
      return fail("BAD_REQUEST", "Please provide a question between 1 and 1500 characters.", 400);
    }
    const uiLanguage = typeof body.uiLanguage === "string" && /^[a-z]{2,3}(?:-[A-Z]{2})?$/.test(body.uiLanguage) ? body.uiLanguage : "en";

    const result = await runCompleteAnalysis(message, sessionId);

    // Translate if requested
    if (uiLanguage !== "en") {
      const { translateText } = await import("@/lib/translation/translation-service");
      
      const answerPromise = translateText({
        text: result.answer,
        sourceLanguage: "en",
        targetLanguage: uiLanguage,
        sourceType: "ai_response"
      });

      const titlePromise = translateText({
        text: result.title,
        sourceLanguage: "en",
        targetLanguage: uiLanguage,
        sourceType: "chart_title"
      });

      const [translatedAnswer, translatedTitle] = await Promise.all([answerPromise, titlePromise]);
      
      if (translatedAnswer.success && translatedAnswer.text) {
        result.answer = translatedAnswer.text;
      }
      
      if (translatedTitle.success && translatedTitle.text) {
        result.title = translatedTitle.text;
        if (result.chart) {
          result.chart.title = translatedTitle.text;
        }
      }
    }

    return ok({
      result,
      // Top-level aliases for resilient client parsing
      answer: result.answer,
      title: result.title,
      dataset: result.dataset,
      keyFindings: result.keyFindings,
      table: result.table,
      chart: result.chart,
      methodology: result.methodology,
      evidence: result.evidence,
      limitations: result.limitations,
      executionTrace: result.executionTrace,
    });
  } catch (err: any) {
    console.error("[ai-analyze] request failed", { errorType: err instanceof Error ? err.name : "unknown" });
    if (err instanceof Error && err.message === "LOCAL_MODEL_UNAVAILABLE") return fail("AI_UNAVAILABLE", "The self-hosted AI model is starting or unavailable. Please try again shortly.", 503);
    return fail("SERVER_ERROR", "An error occurred during statistical analysis.", 500);
  }
}
