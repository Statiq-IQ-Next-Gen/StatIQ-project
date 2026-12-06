import { getRegistrySnapshot } from "@/lib/integrations/catalog";
import { SourceRegistryTable } from "@/components/source-probe-status";
import { Navbar } from "@/components/navbar";
import { Footer } from "@/components/footer";
import { getBackendHealth } from "@/lib/backend";
import { getBackendMospiHealth } from "@/lib/official-data-client";
import type { ProbeResult } from "@/lib/integrations/probe";

export const metadata = {
  title: "Data Sources - StatIQ AI",
};

export const dynamic = "force-dynamic";

export default async function SourcesPage() {
  const overview = getRegistrySnapshot();
  const health = await getBackendHealth();
  const mospiHealth = await getBackendMospiHealth();
  const database = health?.services?.database;
  const unitdata = health?.services?.mospi_unitdata;
  const databaseIsHealthy = database?.status === "healthy" || database?.status === "ok";

  const initialServerProbes: Record<string, ProbeResult> = {};
  if (mospiHealth.status === "active_verified" || mospiHealth.status === "expiring") {
    initialServerProbes["mospi-api"] = {
      ok: true,
      mode: "live",
      latencyMs: mospiHealth.latencyMs || 0,
      message: mospiHealth.status === "expiring"
        ? "MoSPI accepted the manual token; it is expiring soon. Generate a fresh token through Postman and update Railway."
        : "MoSPI accepted the manually configured token.",
      status: 200,
    };
  } else if (mospiHealth.status === "backend_unreachable") {
    initialServerProbes["mospi-api"] = {
      ok: false,
      mode: "unreachable",
      latencyMs: 0,
      message: `StatIQ backend unreachable — ${mospiHealth.error || "offline"}`,
      status: 0,
    };
  } else {
    const tokenMessages: Record<string, string> = {
      not_configured: "Not configured — generate a token through Postman and set MOSPI_API_TOKEN in Railway.",
      configured_unverified: "Token configured but not yet verified by a protected MoSPI request.",
      expired: "Token expired — generate a fresh token through Postman and update Railway.",
      invalid_or_rejected: "MoSPI rejected the token — generate a fresh token through Postman and update Railway.",
      invalid_configuration: "Protected MoSPI token configuration needs administrator attention. Public CPI access is reported separately.",
      upstream_unavailable: "MoSPI upstream unavailable; token status cannot currently be verified.",
    };
    initialServerProbes["mospi-api"] = {
      ok: false,
      mode: mospiHealth.status === "not_configured" || mospiHealth.status === "configured_unverified"
        ? "degraded"
        : "authentication_error",
      latencyMs: mospiHealth.latencyMs || 0,
      message: tokenMessages[mospiHealth.status] || mospiHealth.error || mospiHealth.message || "MoSPI status unavailable",
      status: 401,
    };
  }

  if (unitdata?.status === "healthy") {
    initialServerProbes["unitdata"] = {
      ok: true,
      mode: "live",
      latencyMs: unitdata.latencyMs || 0,
      message: "MoSPI Microdata / UnitData live via StatIQ backend",
      status: 200,
    };
  } else if (unitdata?.status === "not_configured") {
    initialServerProbes["unitdata"] = {
      ok: false,
      mode: "authentication_error",
      latencyMs: unitdata.latencyMs || 0,
      message: "Not configured — set MOSPI_UNITDATA_API_KEY (or UNITDATA_API_KEY) after obtaining the separate UnitData credential.",
      status: 503,
    };
  } else {
    initialServerProbes["unitdata"] = {
      ok: false,
      mode: health?.status === "error" ? "backend_unreachable" : "unreachable",
      latencyMs: unitdata?.latencyMs || 0,
      message: unitdata?.error || "Official MoSPI data is currently unavailable.",
      status: 0,
    };
  }

  return (
    <>
      <div className="mesh-bg"></div>
      <Navbar />

      <main className="pt-32 pb-24 px-margin-mobile md:px-margin-desktop max-w-container-max mx-auto min-h-[80vh]">
        <section id="sources" className="space-y-12">
          <div className="text-center space-y-4 max-w-3xl mx-auto mb-10">
            <h1 className="font-display-lg-mobile md:font-display-lg text-on-surface font-bold">Data Sources</h1>
            <p className="font-body-lg text-on-surface-variant">
              Official sources, adapter-first. {overview.provenance}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-4 text-sm">
              <span className="text-on-surface-variant">
                MySQL backend: {databaseIsHealthy ? "ONLINE" : database?.error ? `OFFLINE — ${database.error}` : `UNKNOWN — ${database?.status ?? "health check unavailable"}`}
              </span>
              <span
                className={
                  mospiHealth.status === "active_verified" || mospiHealth.status === "expiring"
                    ? "rounded-sm bg-emerald-100 px-2 py-0.5 text-xs text-emerald-900 font-bold uppercase tracking-wider"
                    : mospiHealth.status === "backend_unreachable" || mospiHealth.status === "upstream_unavailable"
                      ? "rounded-sm bg-amber-100 px-2 py-0.5 text-xs text-amber-950 font-bold uppercase tracking-wider"
                      : "rounded-sm bg-red-100 px-2 py-0.5 text-xs text-red-900 font-bold uppercase tracking-wider"
                }
              >
                MoSPI API: {mospiHealth.status === "active_verified" ? "Active and verified" :
                  mospiHealth.status === "expiring" ? "Expiring soon" :
                  mospiHealth.status === "not_configured" ? "Not configured" :
                  mospiHealth.status === "configured_unverified" ? "Configured, unverified" :
                  mospiHealth.status === "expired" ? "Expired" :
                  mospiHealth.status === "invalid_or_rejected" ? "Invalid or rejected" :
                  mospiHealth.status === "invalid_configuration" ? "Configuration error" :
                  mospiHealth.status === "upstream_unavailable" ? "Upstream unavailable" : "Back-end unreachable"}
              </span>
              <span className="rounded-sm bg-surface px-2 py-0.5 text-xs font-bold uppercase tracking-wider">
                MoSPI Microdata: {unitdata?.status ?? "unknown"}
              </span>
            </div>
            {mospiHealth.expiresAt && (
              <p className="mt-2 text-center text-xs text-on-surface-variant">
                Token expires {mospiHealth.expiresAt}
                {mospiHealth.tokenExpiresInSeconds != null ? ` (${Math.max(0, mospiHealth.tokenExpiresInSeconds)} seconds remaining)` : ""}
                {mospiHealth.lastVerifiedAt ? ` · Last verified ${mospiHealth.lastVerifiedAt}` : ""}
              </p>
            )}
            {(mospiHealth.status === "expired" || mospiHealth.status === "invalid_or_rejected") && (
              <p className="mt-2 text-center text-xs text-on-surface-variant">
                Generate a fresh token through Postman and replace MOSPI_API_TOKEN in Railway. The token is never shown here.
              </p>
            )}
          </div>

          <div className="glass-panel rounded-xl overflow-hidden shadow-2xl border border-white/10 p-6">
            <SourceRegistryTable sources={overview.sources} initialServerProbes={initialServerProbes} />
          </div>
        </section>
      </main>

      <Footer />
    </>
  );
}
