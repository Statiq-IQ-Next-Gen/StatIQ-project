export function healthState(databaseStatus: string) {
  const ready = databaseStatus === "healthy";
  return {
    status: ready ? "healthy" : "degraded",
    liveness: "healthy",
    readiness: ready ? "ready" : "not_ready",
  } as const;
}
