import { NextResponse } from "next/server";
import { hasDb } from "@/db/client";
import { getSession } from "@/lib/auth/session";
import { getLiveRecommendationsForLearner } from "@/lib/recommendations/live-service";

export async function GET(request: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (session.role !== "LEARNER") return NextResponse.json({ error: "Learner account required" }, { status: 403 });
  if (!hasDb()) return NextResponse.json({ error: "Recommendation data is unavailable" }, { status: 503 });

  const url = new URL(request.url);
  const requestedLimit = Number(url.searchParams.get("limit") ?? 5);
  try {
    const result = await getLiveRecommendationsForLearner(session.id, requestedLimit);
    return NextResponse.json(result.ok ? result.data : { error: result.error }, { status: result.status });
  } catch {
    console.error("NextGen live recommendation API failed");
    return NextResponse.json({ error: "Could not load personalized recommendations" }, { status: 500 });
  }
}
