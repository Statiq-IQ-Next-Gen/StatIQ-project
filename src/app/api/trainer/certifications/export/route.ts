import { NextResponse } from "next/server";
import { getSession, canAccess } from "@/lib/auth/session";
import { exportCertificatesCsv } from "@/lib/services/certification-service";
import type { CertificateStatus, CertificateType } from "@/types/domain";

export async function GET(request: Request) {
  const session = await getSession();
  if (!session || !canAccess(session.role, "trainer")) {
    return NextResponse.json({ error: "Unauthorized access" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const employeeId = searchParams.get("employeeId") || undefined;
  const cohortId = searchParams.get("cohortId") || undefined;
  const courseId = searchParams.get("courseId") || undefined;
  const status = (searchParams.get("status") as CertificateStatus) || undefined;
  const type = (searchParams.get("type") as CertificateType) || undefined;

  const csvContent = exportCertificatesCsv({
    employeeId,
    cohortId,
    courseId,
    status,
    type,
  });

  const timestamp = new Date().toISOString().split("T")[0];
  const filename = `statiq_certificates_${timestamp}.csv`;

  return new Response(csvContent, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}
