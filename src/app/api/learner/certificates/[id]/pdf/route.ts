import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import { db } from "@/db/store";
import { generateCertificatePdf } from "@/lib/services/pdf-generator";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const cert = db.getCertificate(id);

  if (!cert) {
    return NextResponse.json({ error: "Certificate not found" }, { status: 404 });
  }

  // IDOR Protection: Verify learner owns this certificate or is a trainer/admin
  const learnerEmployeeId = session.employeeId || "emp-ananya";
  if (session.role === "LEARNER" && cert.employeeId !== learnerEmployeeId) {
    return NextResponse.json(
      { error: "Forbidden: You cannot access certificates belonging to another officer." },
      { status: 403 }
    );
  }

  const template = db.getCertificateTemplate(cert.templateId);

  const pdfBytes = generateCertificatePdf({
    certificateNumber: cert.certificateNumber,
    verificationReference: cert.verificationReference,
    learnerName: cert.learnerName,
    learnerDesignation: cert.learnerDesignation || "Statistical Officer",
    courseTitle: cert.courseTitle || cert.title,
    cohortName: cert.cohortName || "National Statistical Systems Training",
    completionDate: cert.completionDate,
    trainingDuration: cert.trainingDuration || "30 Training Hours",
    issuingOrganization: cert.issuingOrganization,
    trainerName: cert.trainerName,
    approverName: cert.approverName || "Director General, NSSTA",
    template,
  });

  const filename = `${cert.certificateNumber.replace(/[^a-zA-Z0-9-]/g, "_")}.pdf`;

  return new Response(Buffer.from(pdfBytes), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Content-Length": pdfBytes.byteLength.toString(),
      "Cache-Control": "private, max-age=3600",
    },
  });
}
