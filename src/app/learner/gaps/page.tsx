import { redirect } from "next/navigation";
import { getAppBaseUrl } from "@/lib/app-base-url";
import { getSession } from "@/lib/auth/session";
import { backendJson } from "@/lib/backend";
import { db } from "@/db/store";
import { learnerSnapshot } from "@/lib/services/intelligence";
import { LearnerGapsView } from "@/components/learner/learner-gaps-view";
import { headers } from "next/headers";

export default async function GapsPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  const employee = db.resolveEmployeeForSession(session);

  let gaps = [];
  let explanation = "";

  try {
    const requestHeaders = await headers();
    const cookieHeader = requestHeaders.get("cookie") || "";
    const baseUrl = getAppBaseUrl();
    const res = await fetch(`${baseUrl}/api/nextgen/skill-gaps`, {
      headers: { cookie: cookieHeader },
      cache: "no-store",
    });

    if (res.ok) {
      const data = await res.json();
      if (data.success) {
        gaps = data.gaps;
        explanation = data.explanation;
      }
    }
  } catch (err) {
    console.error("Next Gen skill-gaps API failed:", err);
  }

  if (!gaps || gaps.length === 0) {
    const data = await backendJson<any>(`/api/skill-gap?employeeId=${session.employeeId}&jobRoleId=${employee.targetRoleId}`).catch(() => null);
    
    gaps = data?.gaps || [];
    explanation = data?.explanation || "Next Gen intelligence temporarily unavailable. Showing application competency data.";

    if (!gaps || gaps.length === 0) {
      const snap = learnerSnapshot(employee);
      gaps = snap.gaps.map((g: any) => ({
        competencyId: g.competencyId,
        name: g.competencyName,
        domain: g.categoryName || "Official Statistics",
        currentScore: Math.round(g.currentScore),
        targetScore: Math.round(g.requiredScore),
        gap: Math.max(0, Math.round(g.requiredScore - g.currentScore)),
        priority: g.severity === "critical" ? 3 : g.severity === "moderate" ? 2 : 1,
      }));
    }
  }

  return (
    <LearnerGapsView
      currentRoleName={db.getRole(employee.jobRoleId)?.name || "Statistical Officer"}
      targetRoleId={employee.targetRoleId}
      roles={db.listRoles().slice(0, 8).map((r) => ({ id: r.id, name: r.name }))}
      gaps={gaps}
      explanation={explanation}
    />
  );
}
