export function getAppBaseUrl() {
  const configured = process.env.APP_BASE_URL?.trim();
  if (!configured && process.env.NODE_ENV === "production") {
    throw new Error("APP_BASE_URL must be configured for production server-generated URLs.");
  }
  const value = configured || "http://127.0.0.1:3000";
  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    throw new Error("APP_BASE_URL must be a valid absolute URL.");
  }
  if (process.env.RAILWAY_ENVIRONMENT === "production" && parsed.protocol !== "https:") {
    throw new Error("Production APP_BASE_URL must use HTTPS.");
  }
  return value.replace(/\/+$/, "");
}
