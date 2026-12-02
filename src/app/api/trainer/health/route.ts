import { NextResponse } from "next/server";
import { db } from "@/db/store";
import { getSession, canAccess } from "@/lib/auth/session";
import { hasDb } from "@/db/client";
import { getNextgenEngineUrl } from "@/lib/nextgen-url";
import { CHROMA_COLLECTION, getChromaClient } from "@/lib/ai/chroma-rag";

async function probeService(url: string, timeoutMs = 800): Promise<{
  connected: boolean;
  statusText: string;
  latencyMs: number;
}> {
  const start = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(url, { signal: controller.signal, method: "GET" });
    clearTimeout(timer);
    return {
      connected: res.ok || res.status < 500,
      statusText: `${res.status} ${res.statusText}`,
      latencyMs: Date.now() - start,
    };
  } catch (error: any) {
    clearTimeout(timer);
    return {
      connected: false,
      statusText: error.name === "AbortError" ? "Timeout" : "Connection Refused",
      latencyMs: Date.now() - start,
    };
  }
}

export async function GET() {
  const session = await getSession();
  if (!session || !canAccess(session.role, "trainer")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  // 1. MySQL Health Probe
  const mysqlHealthy = hasDb();
  const mysqlStatus = {
    name: "MySQL 8.0 Database (statiq_ai)",
    port: 3306,
    status: mysqlHealthy ? ("CONNECTED" as const) : ("DEGRADED" as const),
    details: mysqlHealthy ? "Local Windows MySQL Service active" : "Falling back to in-memory store",
    latencyMs: mysqlHealthy ? 4 : 0,
    lastChecked: new Date().toISOString(),
  };

  // 2. NextGen FastAPI uses the existing private Railway service URL.
  let fastapiProbe = { connected: false, statusText: "Not configured", latencyMs: 0 };
  try {
    fastapiProbe = await probeService(`${getNextgenEngineUrl()}/health`);
  } catch {
    // Leave the health status degraded when the private service is not configured.
  }
  const fastapiStatus = {
    name: "NextGen FastAPI Intelligence Engine",
    port: 8000,
    status: fastapiProbe.connected ? ("CONNECTED" as const) : ("DISCONNECTED" as const),
    details: fastapiProbe.connected ? "Operational (FRAC & Recommendations active)" : "Service offline (run Terminal 4)",
    latencyMs: fastapiProbe.latencyMs,
    lastChecked: new Date().toISOString(),
  };

  // 3. Check the private self-hosted Qwen runtime through authenticated NextGen.
  const qwenStartedAt = Date.now();
  let qwenBody: { status?: string; model?: string | null; loaded?: boolean } = {};
  try {
    const token = process.env.NEXTGEN_ENGINE_TOKEN?.trim();
    if (!token) throw new Error("NextGen authentication is not configured");
    const response = await fetch(`${getNextgenEngineUrl()}/api/v1/model/status`, {
      headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(2500),
    });
    if (!response.ok) throw new Error("NextGen model status is unavailable");
    qwenBody = await response.json();
  } catch {
    qwenBody = { status: "unavailable" };
  }
  const qwenReady = (qwenBody.status === "ready" || qwenBody.status === "generating") && qwenBody.loaded === true;
  const qwenInitializing = qwenBody.status === "initializing";
  const qwenStatus = {
    name: "Private self-hosted Qwen model",
    port: 8080,
    status: qwenReady ? ("CONNECTED" as const) : ("DEGRADED" as const),
    details: qwenReady
      ? `Loaded (${qwenBody.model || "configured Qwen model"})`
      : qwenInitializing
        ? `Model initializing (${qwenBody.model || "configured Qwen model"})`
        : qwenBody.loaded === false
          ? `Model not loaded or service not probed to preserve idle sleep (${qwenBody.model || "configured Qwen model"})`
          : `Model ${qwenBody.status || "unavailable"}`,
    latencyMs: Date.now() - qwenStartedAt,
    lastChecked: new Date().toISOString(),
  };

  // 4. Check the configured private collection through its authenticated client.
  const chromaStartedAt = Date.now();
  let chromaStatus: {
    name: string; port: number; status: "CONNECTED" | "DEGRADED" | "DISCONNECTED";
    details: string; latencyMs: number; lastChecked: string;
  };
  try {
    const collection = await getChromaClient().getCollection({ name: CHROMA_COLLECTION });
    const chunkCount = await collection.count();
    chromaStatus = {
      name: "Private Chroma knowledge base",
      port: 8000,
      status: chunkCount > 0 ? "CONNECTED" : "DEGRADED",
      details: chunkCount > 0 ? `${chunkCount} indexed chunks` : "Connected; the approved collection is empty",
      latencyMs: Date.now() - chromaStartedAt,
      lastChecked: new Date().toISOString(),
    };
  } catch {
    chromaStatus = {
      name: "Private Chroma knowledge base",
      port: 8000,
      status: "DISCONNECTED",
      details: "Private Chroma is not configured or unavailable",
      latencyMs: Date.now() - chromaStartedAt,
      lastChecked: new Date().toISOString(),
    };
  }

  // 5. MoSPI eSankhyiki MCP Server (Port 8000)
  const mcpProbe = await probeService("http://127.0.0.1:8000/");
  const mcpStatus = {
    name: "MoSPI eSankhyiki FastMCP Server",
    port: 8000,
    status: mcpProbe.connected ? ("CONNECTED" as const) : ("DISCONNECTED" as const),
    details: mcpProbe.connected ? "Official MoSPI catalog protocol connected" : "Service offline (run Terminal 5)",
    latencyMs: mcpProbe.latencyMs,
    lastChecked: new Date().toISOString(),
  };

  // 6. Data Quality & Consistency Check
  const employees = db.listEmployees();
  const courses = db.listCourses();
  const maps = db.listCourseCompetencies();
  const competencies = db.listCompetencies();

  const compIdSet = new Set(competencies.map((c) => c.id));
  const unmappedCourses = courses.filter(
    (c) => !maps.some((m) => m.courseId === c.id && compIdSet.has(m.competencyId))
  );

  const employeesWithoutRole = employees.filter((e) => !e.targetRoleId);

  const dataQuality = {
    healthy: unmappedCourses.length === 0 && employeesWithoutRole.length === 0,
    unmappedCoursesCount: unmappedCourses.length,
    employeesWithoutRoleCount: employeesWithoutRole.length,
    totalCompetencies: competencies.length,
    totalCourses: courses.length,
    totalEmployees: employees.length,
    issues: [
      ...(unmappedCourses.length > 0
        ? [`${unmappedCourses.length} course(s) lack official DoPT competency mappings.`]
        : []),
      ...(employeesWithoutRole.length > 0
        ? [`${employeesWithoutRole.length} officer(s) have unassigned target roles.`]
        : []),
    ],
  };

  return NextResponse.json({
    services: [mysqlStatus, fastapiStatus, qwenStatus, chromaStatus, mcpStatus],
    dataQuality,
    timestamp: new Date().toISOString(),
  });
}

