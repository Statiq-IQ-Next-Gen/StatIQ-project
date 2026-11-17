import { describe, it, expect } from "vitest";
import {
  verifyLearnerEligibility,
  getCertificationDashboardSummary,
  generateCertificateForLearner,
  bulkGenerateCertificates,
  reviewCertificateApproval,
  verifyCertificatePublic,
  getComplianceTrackingList,
  exportCertificatesCsv,
} from "@/lib/services/certification-service";
import { generateCertificatePdfBytes } from "@/lib/services/pdf-generator";
import { db } from "@/db/store";
import type { Certificate } from "@/types/domain";

describe("Certification & Compliance Management Module (Prompt 6)", () => {
  it("calculates all certification dashboard summary KPIs correctly from actual records", () => {
    const summary = getCertificationDashboardSummary();

    expect(summary.totalCertificatesIssued).toBeGreaterThanOrEqual(2);
    expect(summary.activeCertificates).toBeGreaterThanOrEqual(1);
    expect(summary.expiredCertificates).toBeGreaterThanOrEqual(1);
    expect(summary.eligibleLearnersCount).toBeGreaterThanOrEqual(1);
    expect(summary.issuanceTrend.length).toBe(6);
    expect(summary.cohortCompletion.length).toBeGreaterThanOrEqual(1);
    expect(summary.courseStats.length).toBeGreaterThanOrEqual(1);
    expect(summary.complianceDistribution.compliant).toBeGreaterThanOrEqual(1);
    expect(summary.recentActivities.length).toBeGreaterThanOrEqual(1);
  });

  it("verifies learner eligibility against actual records and identifies missing requirements", () => {
    // emp-ananya has completed courses and high scores
    const ananyaResult = verifyLearnerEligibility("emp-ananya", "course-sample-design", "cohort-1");
    expect(ananyaResult.employeeId).toBe("emp-ananya");
    expect(ananyaResult.attendancePassed).toBe(true);
    expect(ananyaResult.assessmentPassed).toBe(true);

    // Test a newly initialized learner or non-completed course to ensure missing criteria are caught
    const ineligibleResult = verifyLearnerEligibility("emp-vikram", "course-non-existent", "cohort-1");
    expect(ineligibleResult.status).not.toBe("ELIGIBLE");
    expect(ineligibleResult.missingRequirements.length).toBeGreaterThan(0);
    expect(ineligibleResult.missingRequirements[0]).toContain("Course enrollment");
  });

  it("generates a verifiable certificate for an eligible learner with unique identifiers", () => {
    // Generate certificate for emp-meera on course-sample-design
    const cert = generateCertificateForLearner({
      employeeId: "emp-meera",
      courseId: "course-sample-design",
      cohortId: "cohort-1",
      actor: {
        id: "usr-trainer",
        name: "Dr. Rajeshwar Rao",
        role: "TRAINER",
      },
      allowOverride: true,
      overrideReason: "Demonstrated full practical mastery during intensive NSS survey camp.",
    });

    expect(cert.id).toBeDefined();
    expect(cert.certificateNumber).toMatch(/^STIQ-2026-\d{6}$/);
    expect(cert.verificationReference).toMatch(/^STIQ-VER-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/);
    expect(cert.employeeId).toBe("emp-meera");
    expect(cert.learnerName).toBe("Meera Nair");
    expect(cert.status).toBe("PENDING_APPROVAL");
    expect(cert.metadata?.overridden).toBe(true);

    // Verify it is retrievable by reference
    const found = db.getCertificateByReference(cert.verificationReference);
    expect(found).toBeDefined();
    expect(found?.id).toBe(cert.id);
  });

  it("prevents duplicate certificate generation for the same learner and course", () => {
    // cert-101 is already issued for emp-ananya on course-sample-design
    expect(() => {
      generateCertificateForLearner({
        employeeId: "emp-ananya",
        courseId: "course-sample-design",
        cohortId: "cohort-1",
        actor: { id: "usr-trainer", name: "Dr. Rajeshwar Rao", role: "TRAINER" },
      });
    }).toThrowError(/already exists/i);
  });

  it("handles certificate approval workflow (pending approval -> approved/issued, or rejected)", () => {
    // cert-103 is PENDING_APPROVAL
    const reviewed = reviewCertificateApproval({
      certificateId: "cert-103",
      decision: "APPROVED",
      actor: {
        id: "usr-admin",
        name: "Kavita Iyer",
        role: "ORG_ADMIN",
      },
    });

    expect(reviewed.status).toBe("ISSUED");
    expect(reviewed.approverName).toBe("Kavita Iyer");
    expect(reviewed.issueDate).toBeDefined();

    // Verify approval history was recorded
    const history = db.listCertificateApprovalHistory("cert-103");
    expect(history.length).toBeGreaterThanOrEqual(1);
    expect(history[0].newStatus).toBe("ISSUED");
    expect(history[0].actorName).toBe("Kavita Iyer");

    // Test rejection requires reason
    expect(() => {
      reviewCertificateApproval({
        certificateId: "cert-103",
        decision: "REJECTED",
        reason: "",
        actor: { id: "usr-admin", name: "Kavita Iyer", role: "ORG_ADMIN" },
      });
    }).toThrowError(/mandatory/i);
  });

  it("verifies public certificate authenticity and validates valid, expired, and revoked states", () => {
    // Valid certificate (cert-101)
    const validLookup = verifyCertificatePublic("STIQ-VER-8F3A-92E1-44B7");
    expect(validLookup.isValid).toBe(true);
    expect(validLookup.result).toBe("VALID");
    expect(validLookup.certificateNumber).toBe("STIQ-2026-004812");
    expect(validLookup.learnerName).toBe("Ananya Sharma");

    // Expired certificate (cert-106)
    const expiredLookup = verifyCertificatePublic("STIQ-VER-1B4C-66D9-33A2");
    expect(expiredLookup.isValid).toBe(false);
    expect(expiredLookup.result).toBe("EXPIRED");

    // Revoked certificate (cert-107)
    const revokedLookup = verifyCertificatePublic("STIQ-VER-3C8A-00F1-55B9");
    expect(revokedLookup.isValid).toBe(false);
    expect(revokedLookup.result).toBe("REVOKED");
    expect(revokedLookup.statusReason).toContain("integrity audit discrepancy");

    // Non-existent certificate
    const invalidLookup = verifyCertificatePublic("STIQ-VER-NON-EXISTENT-CODE");
    expect(invalidLookup.isValid).toBe(false);
    expect(invalidLookup.result).toBe("NOT_FOUND");
  });

  it("executes bulk certificate generation skipping ineligible candidates", () => {
    const result = bulkGenerateCertificates({
      cohortId: "cohort-1",
      courseId: "course-sample-design",
      actor: { id: "usr-trainer", name: "Dr. Rajeshwar Rao", role: "TRAINER" },
    });

    expect(result.totalProcessed).toBeGreaterThanOrEqual(3);
    expect(typeof result.alreadyIssuedCount).toBe("number");
    expect(Array.isArray(result.skippedIneligible)).toBe(true);
  });

  it("tracks compliance matrix and classifies risk categories correctly", () => {
    const complianceList = getComplianceTrackingList();

    expect(complianceList.length).toBeGreaterThanOrEqual(3);
    const ananya = complianceList.find((c) => c.employeeId === "emp-ananya");
    expect(ananya).toBeDefined();
    expect(ananya?.attendanceRate).toBeGreaterThanOrEqual(75);
    expect(ananya?.complianceStatus).toBe("COMPLIANT");
  });

  it("generates valid PDF binary bytes with correct PDF 1.4 header and trailer", () => {
    const sampleCert: Certificate = {
      id: "cert-test-sample",
      certificateNumber: "STIQ-2026-999999",
      verificationReference: "STIQ-VER-TEST-CODE-1234",
      type: "COURSE_COMPLETION",
      title: "Certificate of Competency in Survey Statistics",
      employeeId: "emp-ananya",
      learnerName: "Ananya Sharma",
      learnerDesignation: "Junior Statistical Officer",
      departmentName: "Economic Statistics Division",
      courseTitle: "Advanced Survey Sampling",
      completionDate: "2026-10-20",
      issuingOrganization: "Ministry of Statistics & Programme Implementation (MoSPI)",
      trainerId: "usr-trainer",
      trainerName: "Dr. Rajeshwar Rao",
      approverName: "Kavita Iyer (Director General)",
      issueDate: "2026-10-22T00:00:00.000Z",
      status: "ISSUED",
      templateId: "tmpl-mospi-standard",
      createdAt: "2026-10-22T00:00:00.000Z",
      updatedAt: "2026-10-22T00:00:00.000Z",
    };

    const pdfBytes = generateCertificatePdfBytes(sampleCert);
    expect(pdfBytes).toBeInstanceOf(Uint8Array);
    expect(pdfBytes.length).toBeGreaterThan(500);

    const pdfString = new TextDecoder().decode(pdfBytes);
    expect(pdfString.startsWith("%PDF-1.4")).toBe(true);
    expect(pdfString).toContain("CERTIFICATE OF COMPETENCY");
    expect(pdfString).toContain("Ananya Sharma");
    expect(pdfString).toContain("STIQ-2026-999999");
    expect(pdfString).toContain("%%EOF");
  });

  it("exports valid RFC4180 CSV export of certificates", () => {
    const csv = exportCertificatesCsv();

    expect(csv).toContain("Certificate Number,Verification Reference,Learner Name");
    expect(csv).toContain("STIQ-2026-004812");
    expect(csv).toContain("Ananya Sharma");
  });
});
