import { NextResponse } from "next/server";
import { getSession, canAccess } from "@/lib/auth/session";
import { db } from "@/db/store";
import {
  generateCertificateForLearner,
  bulkGenerateCertificates,
} from "@/lib/services/certification-service";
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
  const search = searchParams.get("search")?.toLowerCase().trim();

  let certs = db.listCertificates({
    employeeId,
    cohortId,
    courseId,
    status,
    type,
  });

  if (search) {
    certs = certs.filter(
      (c) =>
        c.certificateNumber.toLowerCase().includes(search) ||
        c.learnerName.toLowerCase().includes(search) ||
        c.title.toLowerCase().includes(search) ||
        c.verificationReference.toLowerCase().includes(search) ||
        (c.courseTitle && c.courseTitle.toLowerCase().includes(search)) ||
        (c.cohortName && c.cohortName.toLowerCase().includes(search))
    );
  }

  return NextResponse.json({ certificates: certs });
}

export async function POST(request: Request) {
  const session = await getSession();
  if (!session || !canAccess(session.role, "trainer")) {
    return NextResponse.json({ error: "Unauthorized access" }, { status: 403 });
  }

  try {
    const body = await request.json();
    const actor = {
      id: session.id || "usr-trainer",
      name: session.name || "Dr. Rajeshwar Rao",
      role: session.role,
    };

    if (body.bulk) {
      if (!body.cohortId) {
        return NextResponse.json({ error: "cohortId is required for bulk generation" }, { status: 400 });
      }

      const result = bulkGenerateCertificates({
        cohortId: body.cohortId,
        courseId: body.courseId,
        programmeId: body.programmeId,
        templateId: body.templateId,
        actor,
      });

      return NextResponse.json(result, { status: 201 });
    }

    if (!body.employeeId) {
      return NextResponse.json({ error: "employeeId is required" }, { status: 400 });
    }

    const cert = generateCertificateForLearner({
      employeeId: body.employeeId,
      courseId: body.courseId,
      programmeId: body.programmeId,
      cohortId: body.cohortId,
      templateId: body.templateId,
      allowOverride: Boolean(body.allowOverride),
      overrideReason: body.overrideReason,
      actor,
    });

    return NextResponse.json(cert, { status: 201 });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || "Failed to generate certificate" },
      { status: 400 }
    );
  }
}
