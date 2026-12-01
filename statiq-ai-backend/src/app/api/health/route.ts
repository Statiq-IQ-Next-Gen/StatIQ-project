import { NextResponse } from "next/server";
import { db } from "@/db";
import { sql } from "drizzle-orm";
import { getMcpClient } from "@/lib/integrations/mospi-mcp/client";
import { healthState } from "./health-state";

let cachedHealth: { data: Record<string, unknown>; timestamp: number } | null = null;
const CACHE_TTL_MS = 10_000;
const CHECK_TIMEOUT_MS = 1_500;

export async function GET() {
  const now = Date.now();
  if (cachedHealth && now - cachedHealth.timestamp < CACHE_TTL_MS) {
    return NextResponse.json(cachedHealth.data, { status: 200 });
  }

  const mcpUrl = process.env.MOSPI_MCP_URL?.trim();
  const [dbResult, mcpResult, unitResult] = await Promise.allSettled([
    (async () => {
      const start = Date.now();
      try {
        await Promise.race([
          db.execute(sql`SELECT 1`),
          new Promise<never>((_, reject) => setTimeout(() => reject(new Error("timeout")), CHECK_TIMEOUT_MS)),
        ]);
        return { status: "healthy", latencyMs: Date.now() - start };
      } catch {
        return { status: "unavailable", latencyMs: Date.now() - start, error: "Database connectivity check failed" };
      }
    })(),
    (async () => {
      if (!mcpUrl) return { status: "not_configured" };
      const start = Date.now();
      try {
        const client = await Promise.race([
          getMcpClient(),
          new Promise<never>((_, reject) => setTimeout(() => reject(new Error("timeout")), CHECK_TIMEOUT_MS)),
        ]);
        await Promise.race([
          client.callTool({ name: "list_datasets", arguments: {} }),
          new Promise<never>((_, reject) => setTimeout(() => reject(new Error("timeout")), CHECK_TIMEOUT_MS)),
        ]);
        return { status: "healthy", latencyMs: Date.now() - start };
      } catch {
        return { status: "unavailable", latencyMs: Date.now() - start, error: "MCP health check failed" };
      }
    })(),
    (async () => {
      try {
        const { unitDataClient, unitdataApiKeyConfigured } = await import("@/lib/integrations/mospi/unitdataClient");
        if (!unitdataApiKeyConfigured()) return { status: "not_configured", authenticated: false };
        const unit = await Promise.race([
          unitDataClient.health(),
          new Promise<never>((_, reject) => setTimeout(() => reject(new Error("timeout")), CHECK_TIMEOUT_MS)),
        ]);
        return {
          status: unit.ok && unit.status === "healthy" ? "healthy" : "unavailable",
          authenticated: Boolean(unit.ok && unit.authenticated),
          ...(!unit.ok ? { error: "UnitData health check failed" } : {}),
        };
      } catch {
        return { status: "unavailable", authenticated: false, error: "UnitData health check failed" };
      }
    })(),
  ]);

  let mospiApi;
  try {
    const { getMospiAuthStatus } = await import("@/lib/integrations/mospi/mospiAuthService");
    const auth = getMospiAuthStatus();
    mospiApi = {
      status: auth.state,
      authenticated: auth.authenticated,
      expiresAt: auth.expiresAt,
      tokenExpiresInSeconds: auth.secondsUntilExpiry,
      lastVerifiedAt: auth.lastVerifiedAt,
      ...(auth.replacementInstructions ? { message: auth.replacementInstructions } : {}),
    };
  } catch {
    mospiApi = { status: "unavailable", authenticated: false };
  }

  const database = dbResult.status === "fulfilled" ? dbResult.value : { status: "unavailable", error: "Database connectivity check failed" };
  const mcp = mcpResult.status === "fulfilled" ? mcpResult.value : { status: "unavailable", error: "MCP health check failed" };
  const unitdata = unitResult.status === "fulfilled" ? unitResult.value : { status: "unavailable", authenticated: false };
  const applicationState = healthState(database.status);
  const aiProviders = {
    groq: (process.env.GROQ_API_KEY || process.env.AI_API_KEY || "").startsWith("gsk_")
      ? "configured_unverified"
      : "not_configured",
    gemini: process.env.GEMINI_API_KEY || process.env.GOOGLE_GENAI_API_KEY
      ? "configured_unverified"
      : "not_configured",
    openaiChat: process.env.AI_API_KEY ? "configured_unverified" : "not_configured",
    openaiEmbeddings: process.env.OPENAI_API_KEY || process.env.EMBEDDING_API_KEY
      ? "configured_unverified"
      : "not_configured",
  };
  const aiConfigured = Object.values(aiProviders).some((status) => status === "configured_unverified");
  const responsePayload = {
    ...applicationState,
    services: {
      database,
      mospi_api: mospiApi,
      // eSankhyiki's public portal is not treated as an authenticated API here.
      esankhyiki: { status: "not_checked", authentication: "not_assumed_shared_with_mospi" },
      mospi_mcp: mcp,
      mospi_unitdata: unitdata,
      ai_provider: {
        status: aiConfigured ? "configured_unverified" : "not_configured",
        providers: aiProviders,
      },
      nextgen_engine: {
        status: process.env.NEXTGEN_ENGINE_URL ? "configured_unverified" : "not_configured",
      },
    },
    timestamp: new Date().toISOString(),
  };

  cachedHealth = { data: responsePayload, timestamp: Date.now() };
  return NextResponse.json(responsePayload, { status: 200 });
}
