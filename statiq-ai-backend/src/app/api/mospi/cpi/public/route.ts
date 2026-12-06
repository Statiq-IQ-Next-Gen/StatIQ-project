import { NextRequest, NextResponse } from "next/server";
import { fetchPublicCpiRecords } from "@/lib/integrations/mospi/mospiService";

export const dynamic = "force-dynamic";

const allowed = new Set([
  "base_year", "level", "series", "year", "month_code", "state_code", "sector_code",
  "division_code", "group_code", "class_code", "sub_class_code", "item_code",
  "imputation_code", "page", "limit",
]);
const requests = new Map<number, number>();

function validate(query: URLSearchParams): string | null {
  for (const key of query.keys()) {
    if (!allowed.has(key) || query.getAll(key).length !== 1) return "Unsupported or repeated CPI query parameter.";
  }
  const baseYear = query.get("base_year") ?? "2024";
  if (!["2010", "2012", "2024"].includes(baseYear)) return "Unsupported CPI base year.";
  if (baseYear !== "2024" && !["Group", "Item"].includes(query.get("level") ?? "")) {
    return "A valid CPI level is required for base years 2010 and 2012.";
  }
  const page = query.get("page") ?? "1";
  const limit = query.get("limit") ?? "10";
  if (!/^\d+$/.test(page) || Number(page) < 1 || Number(page) > 1_000) return "Invalid CPI page.";
  if (!/^\d+$/.test(limit) || Number(limit) < 10 || Number(limit) > 100) return "Invalid CPI page size.";
  for (const [key, value] of query.entries()) {
    if (value.length > 120 || !/^[A-Za-z0-9._,-]+$/.test(value)) return `Invalid CPI filter: ${key}.`;
  }
  const year = query.get("year");
  if (year) {
    const y = Number(year);
    const min = baseYear === "2010" ? 2011 : baseYear === "2012" ? 2011 : 2013;
    const max = baseYear === "2010" ? 2014 : baseYear === "2012" ? 2025 : 2026;
    if (!/^\d{4}$/.test(year) || y < min || y > max) return "CPI year is outside the documented range.";
  }
  const month = query.get("month_code");
  if (month && (!/^\d{1,2}$/.test(month) || Number(month) < 1 || Number(month) > 12)) return "Invalid CPI month code.";
  const series = query.get("series");
  if (series && !["Current", "Back"].includes(series)) return "Invalid CPI series.";
  const imputation = query.get("imputation_code");
  if (imputation && !["Y", "N"].includes(imputation)) return "Invalid CPI imputation code.";
  return null;
}

export async function GET(request: NextRequest) {
  const now = Date.now();
  for (const [window, count] of requests) if (window + 60_000 <= now) requests.delete(window);
  const window = Math.floor(now / 60_000) * 60_000;
  const count = requests.get(window) ?? 0;
  if (count >= 60) {
    return NextResponse.json({ success: false, error: "CPI request rate limit reached." }, {
      status: 429,
      headers: { "Retry-After": String(Math.ceil((window + 60_000 - now) / 1_000)) },
    });
  }
  requests.set(window, count + 1);

  const query = request.nextUrl.searchParams;
  const validationError = validate(query);
  if (validationError) return NextResponse.json({ success: false, error: validationError }, { status: 400 });

  const params: Record<string, string> = { base_year: "2024", page: "1", limit: "10" };
  for (const [key, value] of query.entries()) params[key] = value;
  const result = await fetchPublicCpiRecords(params);
  const body = result.data as { statusCode?: unknown; data?: unknown } | null;
  if (result.statusCode < 200 || result.statusCode >= 300 || body?.statusCode !== true || !Array.isArray(body.data)) {
    const status = result.statusCode === 429 ? 429 : 503;
    return NextResponse.json({ success: false, error: "The official CPI API did not return a valid response." }, { status });
  }
  return NextResponse.json(body, {
    headers: { "Cache-Control": "public, max-age=60, stale-while-revalidate=300" },
  });
}
