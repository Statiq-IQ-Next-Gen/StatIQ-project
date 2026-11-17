import { NextResponse } from "next/server";
import { getSession, canAccess } from "@/lib/auth/session";
import {
  getInterventionAnalytics,
  getInterventionsDashboardSummary,
} from "@/lib/services/intervention-service";

export async function GET(request: Request) {
  const session = await getSession();
  if (!session || !canAccess(session.role, "trainer")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const kpis = getInterventionsDashboardSummary();
  const analytics = getInterventionAnalytics();

  return NextResponse.json({
    kpis,
    ...analytics,
  });
}
