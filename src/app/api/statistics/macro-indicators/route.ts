import { NextRequest, NextResponse } from "next/server";
import { getMacroIndicators } from "@/lib/integrations/esankhyiki";
import { consumeRateLimit } from "@/lib/http/rate-limit";

export const revalidate = 300;

const allowedQuery = new Set([
  "base_year", "level", "series", "year", "month_code", "state_code", "sector_code",
  "division_code", "group_code", "class_code", "sub_class_code", "item_code",
  "imputation_code", "page", "limit",
]);

export async function GET(request: NextRequest) {
  const rate = consumeRateLimit("public-mospi-cpi", 60, 60_000);
  if (!rate.allowed) {
    return NextResponse.json({ success: false, error: "Please wait before requesting CPI data again." }, {
      status: 429,
      headers: { "Retry-After": String(rate.retryAfterSeconds) },
    });
  }
  for (const key of request.nextUrl.searchParams.keys()) {
    if (!allowedQuery.has(key)) {
      return NextResponse.json({ success: false, error: "Unsupported CPI query parameter." }, { status: 400 });
    }
  }
  const query = Object.fromEntries(request.nextUrl.searchParams.entries());
  const result = await getMacroIndicators(query);
  if (result.status === "invalid_query") {
    return NextResponse.json({ success: false, data: result }, { status: 400 });
  }
  if (result.status === "provider_unavailable") {
    return NextResponse.json({ success: false, data: result }, { status: 503 });
  }
  return NextResponse.json({ success: true, data: result }, {
    headers: { "Cache-Control": "public, max-age=60, stale-while-revalidate=300" },
  });
}
