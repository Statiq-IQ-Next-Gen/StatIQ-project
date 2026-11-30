export function getNextgenEngineUrl() {
  const configured = process.env.NEXTGEN_ENGINE_URL?.trim();
  if (!configured) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("NextGen engine is not configured.");
    }
    return "http://127.0.0.1:8001";
  }
  let parsed: URL;
  try {
    parsed = new URL(configured);
  } catch {
    throw new Error("NEXTGEN_ENGINE_URL must be a valid absolute URL.");
  }
  if (process.env.RAILWAY_ENVIRONMENT === "production" &&
      (parsed.protocol !== "http:" || !parsed.hostname.endsWith(".railway.internal") || parsed.username || parsed.password)) {
    throw new Error("Production NEXTGEN_ENGINE_URL must use private Railway DNS.");
  }
  return configured.replace(/\/+$/, "");
}
