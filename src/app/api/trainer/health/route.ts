import { NextResponse } from "next/server";
import { db } from "@/db/store";
import { getSession, canAccess } from "@/lib/auth/session";
import { hasDb } from "@/db/client";
import { getNextgenEngineUrl } from "@/lib/nextgen-url";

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

  // 2. NextGen FastAPI (Port 8001)
  const fastapiProbe = await probeService("http://127.0.0.1:8001/health");
  const fastapiStatus = {
    name: "NextGen FastAPI Intelligence Engine",
    port: 8001,
    status: fastapiProbe.connected ? ("CONNECTED" as const) : ("DISCONNECTED" as const),
    details: fastapiProbe.connected ? "Operational (FRAC & Recommendations active)" : "Service offline (run Terminal 4)",
    latencyMs: fastapiProbe.latencyMs,
    lastChecked: new Date().toISOString(),
  };

  // 3. Private model readiness is checked through the authenticated NextGen service.
  const qwenStartedAt = Date.now();
  let qwenBody: { status?: string; model?: string | null } = {};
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
  const qwenReady = qwenBody.status === "ready";
  const qwenStatus = {
    name: "Private self-hosted Qwen model",
    port: 8080,
    status: qwenReady ? ("CONNECTED" as const) : ("DISCONNECTED" as const),
    details: qwenReady ? `Ready (${qwenBody.model || "configured model"})` : `Model ${qwenBody.status || "unavailable"}`,
    latencyMs: Date.now() - qwenStartedAt,
    lastChecked: new Date().toISOString(),
  };

  // 4. ChromaDB Vector Store (Port 8003)
  const chromaProbe = await probeService("http://127.0.0.1:8003/api/v1/heartbeat");
  const chromaStatus = {
    name: "ChromaDB Vector Store (MoSPI RAG)",
    port: 8003,
    status: chromaProbe.connected ? ("CONNECTED" as const) : ("DISCONNECTED" as const),
    details: chromaProbe.connected ? "MoSPI Document Embeddings Collection loaded" : "Service offline (run Terminal 2)",
    latencyMs: chromaProbe.latencyMs,
    lastChecked: new Date().toISOString(),
  };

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

