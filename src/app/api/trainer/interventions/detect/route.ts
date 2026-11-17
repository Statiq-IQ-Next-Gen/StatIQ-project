import { NextResponse } from "next/server";
import { getSession, canAccess } from "@/lib/auth/session";
import { detectLearnersNeedingRemediation } from "@/lib/services/intervention-service";

export async function GET(request: Request) {
  const session = await getSession();
  if (!session || !canAccess(session.role, "trainer")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const detectedGaps = detectLearnersNeedingRemediation();

  const priorityCounts = {
    CRITICAL: 0,
    HIGH: 0,
    MEDIUM: 0,
    LOW: 0,
  };

  detectedGaps.forEach((gap) => {
    if (priorityCounts[gap.priority] !== undefined) {
      priorityCounts[gap.priority]++;
    }
  });

  return NextResponse.json({
    totalDetected: detectedGaps.length,
    priorityCounts,
    detectedGaps,
  });
}
