import { retrieveChromaDocuments } from "./chroma-rag";
import { getAllCurriculumSummaries } from "@/lib/course-curriculum";

export interface LocalTutorResult {
  answer: string;
  provider: "local" | "grounded_synthesizer";
  engineLabel: string;
  modelUsed: string;
  failoverOccurred: boolean;
  failoverReason?: string;
  sources: Array<{
    name: string;
    type: string;
    excerpt: string;
    collection?: string;
  }>;
}

const SYSTEM_INSTRUCTION = `You are StatIQ National Statistical AI Tutor — an advanced, verified AI learning assistant for India's Official Statistical System (MoSPI, NSSO, CSO, ISS, eSankhyiki, Sunbird / iGOT Karmayogi).

ROLE & BEHAVIOR:
1. **Intelligent Query Understanding**:
   - If the user asks about course recommendations (e.g. "what is best course for me", "where do I start", "recommend me a course"): Review the available courses catalog in context and recommend specific MoSPI / Sunbird courses based on their background (e.g., Python ETL for Microdata, SQL for MoSPI Surveys, WPI/CPI Index Compilations, Stratified Sampling & Survey Design, National Accounts & GVA). Give clear module outlines and reasons.
   - If the user asks about statistical methodology (e.g. WPI, CPI, Laspeyres, Paasche, PLFS multipliers, GDP/GVA, sampling errors, SDC rules): Provide deep, clear, mathematical explanations with official Indian standards.
   - If the user asks for code (Python, SQL, DuckDB, Pandas): Provide production-ready, clean, well-commented code snippets.

2. **Mathematical Rigor & KaTeX Formatting**:
   - ALWAYS use display math \\[ ... \\] for standalone formulas.
   - ALWAYS use inline math \\( ... \\) for inline variables.
   - Example: \\[ \\text{WPI}_t = \\frac{\\sum_{i=1}^N p_{i,t} w_{i,0}}{\\sum_{i=1}^N p_{i,0} w_{i,0}} \\times 100 \\]

3. **Formatting & Structure**:
   - Use clean Markdown with headings (##, ###), bullet points, and markdown tables (| Metric | Value | Description |).
   - Ground facts in official MoSPI handbooks, NSO manuals, and eSankhyiki architecture.`;

/**
 * Generate through the private NextGen service using its configured external provider.
 */
async function generateWithLocalEngine(
  messages: Array<{ role: string; content: string }>,
  systemInstruction: string
): Promise<{ answer: string; model: string }> {
  const { getNextgenEngineUrl } = await import("@/lib/nextgen-url");
  const NEXTGEN_URL = getNextgenEngineUrl();
  
  const apiMessages = [
    { role: "system", content: systemInstruction },
    ...messages.map(m => ({ role: m.role, content: m.content }))
  ];

  let res;
  try {
    res = await fetch(`${NEXTGEN_URL}/api/v1/tutor/chat`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(process.env.NEXTGEN_ENGINE_TOKEN
          ? { Authorization: `Bearer ${process.env.NEXTGEN_ENGINE_TOKEN}` }
          : {}),
      },
      body: JSON.stringify({
        messages: apiMessages,
        temperature: 0.25,
        max_tokens: 1024
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(30000)
    });
  } catch (err: any) {
    throw new Error(`Failed to connect to local NextGen engine. Is it running? ${err.message}`);
  }

  if (!res.ok) {
    if (res.status === 503) {
      const payload = await res.json().catch(() => ({}));
      throw new Error(`AI_PROVIDER_UNAVAILABLE: ${payload.detail || "The configured external AI provider is unavailable."}`);
    }
    throw new Error(`Local NextGen engine failed with status: ${res.status}`);
  }

  const data = await res.json();
  const text = data.choices?.[0]?.message?.content?.trim();
  if (!text) {
    throw new Error("No answer returned from local engine.");
  }

  return { answer: text, model: data.model || "configured external model" };
}

/**
 * Grounded tutor dispatcher. Chroma context is required before LLM generation.
 */
export async function askLocalTutor(
  userQuery: string,
  history: Array<{ role: string; content: string }> = []
): Promise<LocalTutorResult> {
  // Retrieve Chroma / MoSPI grounded context & Available Courses
  const retrievedDocs = await retrieveChromaDocuments(userQuery, 3);
  const courseCatalog = getAllCurriculumSummaries();

  const contextText = retrievedDocs
    .map((d, i) => `[Verified Handbook ${i + 1}] Source: ${d.source} | Title: ${d.title}\n${d.content}`)
    .join("\n\n");

  const promptWithContext = `OFFICIAL MOSPI & STATIQ VERIFIED KNOWLEDGEBASE:
${contextText}

AVAILABLE OFFICIAL SUNBIRD / MOSPI LEARNING COURSES:
${courseCatalog}

USER QUESTION:
${userQuery}`;

  const defaultSources = retrievedDocs.map((d) => ({
    name: d.title,
    type: "official",
    excerpt: d.source,
    collection: "StatlQAi123",
  }));

  const localMessages = [...history, { role: "user", content: promptWithContext }];
  const localRes = await generateWithLocalEngine(localMessages, SYSTEM_INSTRUCTION);
  return {
    answer: localRes.answer,
    provider: "grounded_synthesizer",
    engineLabel: "NextGen External LLM",
    modelUsed: localRes.model,
    failoverOccurred: false,
    sources: defaultSources,
  };
}
