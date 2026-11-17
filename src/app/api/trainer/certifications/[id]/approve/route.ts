import { NextResponse } from "next/server";
import { getSession, canAccess } from "@/lib/auth/session";
import { reviewCertificateApproval } from "@/lib/services/certification-service";
import type { CertificateStatus } from "@/types/domain";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session || !canAccess(session.role, "trainer")) {
    return NextResponse.json({ error: "Unauthorized access" }, { status: 403 });
  }

  const { id } = await context.params;

  try {
    const body = await request.json();
    const decision = body.decision as "APPROVED" | "REJECTED" | "REQUIRES_CORRECTION" | "REVOKED";
    const reason = body.reason;

    if (!decision) {
      return NextResponse.json({ error: "decision is required" }, { status: 400 });
    }

    const updated = reviewCertificateApproval({
      certificateId: id,
      decision,
      reason,
      actor: {
        id: session.id || "usr-trainer",
        name: session.name || "Dr. Rajeshwar Rao",
        role: session.role,
      },
    });

    return NextResponse.json(updated);
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || "Failed to process certificate approval" },
      { status: 400 }
    );
  }
}
