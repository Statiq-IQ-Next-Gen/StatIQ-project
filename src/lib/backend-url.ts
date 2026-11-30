export function getBackendUrl() {
  const configured = process.env.BACKEND_URL?.trim();
  if (!configured) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("BACKEND_URL must be configured for production server-side backend calls.");
    }
    return "http://127.0.0.1:4000";
  }

  let parsed: URL;
  try {
    parsed = new URL(configured);
  } catch {
    throw new Error("BACKEND_URL must be a valid absolute URL.");
  }
  if (process.env.RAILWAY_ENVIRONMENT === "production" &&
      (parsed.protocol !== "http:" || !parsed.hostname.endsWith(".railway.internal") || parsed.username || parsed.password)) {
    throw new Error("Production BACKEND_URL must use the private Railway network.");
  }
  return configured.replace(/\/+$/, "");
}

export function isPrivateRailwayBackendUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "http:" && url.hostname.endsWith(".railway.internal");
  } catch {
    return false;
  }
}
