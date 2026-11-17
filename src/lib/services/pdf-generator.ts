/**
 * StatIQ AI — Native Pure-TypeScript PDF 1.4 Generator
 * Generates official high-resolution landscape A4 (842 x 595 pt) certificates
 * without requiring native binary or external library dependencies.
 */

import type { Certificate } from "@/types/domain";

function escapePdfText(text: string): string {
  return text.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
}

export function generateCertificatePdfBytes(cert: any): Uint8Array {
  // Landscape A4: 842 x 595 points
  const width = 842;
  const height = 595;

  const certNumber = cert.certificateNumber || "STIQ-CERT-OFFICIAL";
  const verifRef = cert.verificationReference || "STIQ-VER-SAMPLE";
  const recipientName = cert.learnerName || "Statistical Officer";
  const designation = cert.learnerDesignation || "Officer, Indian Statistical Service / SSS";
  const department = cert.departmentName || "Ministry of Statistics and Programme Implementation";
  const courseTitle = cert.courseTitle || cert.title || "Statistical Methodology & Analysis";
  const completionDate = cert.completionDate || "October 2026";
  const issueDate = cert.issueDate ? cert.issueDate.split("T")[0] : completionDate;
  const duration = cert.trainingDuration || "40 Hours Intensive";
  const issuingOrg = cert.issuingOrganization || "Ministry of Statistics and Programme Implementation (MoSPI) / NSSTA";
  const trainerName = cert.trainerName || "Dr. Rajeshwar Rao (Senior Faculty)";
  const approverName = cert.approverName || "Kavita Iyer (Director General, CSO)";

  // Content Stream assembly (PDF text and vector commands)
  const streamLines: string[] = [
    // Outer Background Tint
    "q",
    "0.98 0.99 0.97 rg",
    `0 0 ${width} ${height} re`,
    "f",
    "Q",

    // Outer Emerald Border (width 6pt)
    "q",
    "0.0 0.42 0.31 RG", // Emerald Green #006A4E
    "6 w",
    `24 24 ${width - 48} ${height - 48} re`,
    "S",
    "Q",

    // Inner Gold Decorative Border (width 2pt)
    "q",
    "0.83 0.69 0.22 RG", // Gold #D4AF37
    "2 w",
    `32 32 ${width - 64} ${height - 64} re`,
    "S",
    "Q",

    // Thin inner pinstripe
    "q",
    "0.83 0.69 0.22 RG",
    "0.75 w",
    `36 36 ${width - 72} ${height - 72} re`,
    "S",
    "Q",

    // Top Header Banner
    "BT",
    "/F2 11 Tf",
    "0.4 0.4 0.4 rg",
    `1 0 0 1 ${width / 2 - 180} 535 Tm`,
    "(GOVERNMENT OF INDIA  *  MINISTRY OF STATISTICS & PROGRAMME IMPLEMENTATION) Tj",
    "ET",

    "BT",
    "/F2 12 Tf",
    "0.0 0.42 0.31 rg",
    `1 0 0 1 ${width / 2 - 210} 516 Tm`,
    "(NATIONAL STATISTICAL SYSTEMS TRAINING ACADEMY (NSSTA), GREATER NOIDA) Tj",
    "ET",

    // Decorative Separator
    "q",
    "0.83 0.69 0.22 RG",
    "1.5 w",
    `${width / 2 - 150} 505 m ${width / 2 + 150} 505 l`,
    "S",
    "Q",

    // Certificate Main Heading
    "BT",
    "/F3 26 Tf",
    "0.05 0.15 0.12 rg",
    `1 0 0 1 ${width / 2 - 240} 465 Tm`,
    "(CERTIFICATE OF COMPETENCY & EXCELLENCE) Tj",
    "ET",

    // Subtitle
    "BT",
    "/F1 11 Tf",
    "0.35 0.35 0.35 rg",
    `1 0 0 1 ${width / 2 - 130} 435 Tm`,
    "(This is to officially certify that statistical officer) Tj",
    "ET",

    // Recipient Name (Bold Large)
    "BT",
    "/F2 24 Tf",
    "0.0 0.42 0.31 rg",
    `1 0 0 1 ${width / 2 - (recipientName.length * 6)} 400 Tm`,
    `(${escapePdfText(recipientName)}) Tj`,
    "ET",

    // Designation and Department
    "BT",
    "/F1 12 Tf",
    "0.25 0.25 0.25 rg",
    `1 0 0 1 ${width / 2 - ((designation.length + department.length) * 3)} 378 Tm`,
    `(${escapePdfText(designation)}  -  ${escapePdfText(department)}) Tj`,
    "ET",

    // Body Text
    "BT",
    "/F1 11 Tf",
    "0.35 0.35 0.35 rg",
    `1 0 0 1 ${width / 2 - 275} 345 Tm`,
    "(has successfully completed all rigorous curriculum modules, official examinations, practical evaluations) Tj",
    "ET",

    "BT",
    "/F1 11 Tf",
    "0.35 0.35 0.35 rg",
    `1 0 0 1 ${width / 2 - 260} 330 Tm`,
    "(and mandatory attendance criteria aligned with the National Training Policy for Statistical Officers in) Tj",
    "ET",

    // Course Title (Bold Highlight)
    "BT",
    "/F2 16 Tf",
    "0.08 0.18 0.35 rg",
    `1 0 0 1 ${width / 2 - (courseTitle.length * 4.2)} 298 Tm`,
    `(${escapePdfText(courseTitle)}) Tj`,
    "ET",

    // Duration & Completion Info
    "BT",
    "/F1 10.5 Tf",
    "0.4 0.4 0.4 rg",
    `1 0 0 1 ${width / 2 - 150} 272 Tm`,
    `(${escapePdfText(`Duration: ${duration}  |  Completed: ${completionDate}  |  Issued: ${issueDate}`)}) Tj`,
    "ET",

    // Security Verification Bar Box
    "q",
    "0.94 0.96 0.95 rg",
    "0.8 0.85 0.82 RG",
    "0.75 w",
    `${width / 2 - 250} 210 500 34 re`,
    "B",
    "Q",

    "BT",
    "/F2 9.5 Tf",
    "0.1 0.3 0.2 rg",
    `1 0 0 1 ${width / 2 - 230} 228 Tm`,
    `(${escapePdfText(`Certificate No: ${certNumber}    |    Verification Ref: ${verifRef}`)}) Tj`,
    "ET",

    "BT",
    "/F1 8.5 Tf",
    "0.4 0.45 0.42 rg",
    `1 0 0 1 ${width / 2 - 230} 217 Tm`,
    `(${escapePdfText(`Tamper-evident verification available online at /verify/${verifRef}`)}) Tj`,
    "ET",

    // Signatures Section
    // Trainer Signature Line
    "q",
    "0.3 0.3 0.3 RG",
    "1 w",
    `100 125 m 300 125 l`,
    "S",
    "Q",

    "BT",
    "/F2 10.5 Tf",
    "0.1 0.1 0.1 rg",
    `1 0 0 1 100 110 Tm`,
    `(${escapePdfText(trainerName)}) Tj`,
    "ET",

    "BT",
    "/F1 9 Tf",
    "0.4 0.4 0.4 rg",
    `1 0 0 1 100 97 Tm`,
    "(Course Director & Senior Faculty Trainer) Tj",
    "ET",

    "BT",
    "/F1 8.5 Tf",
    "0.5 0.5 0.5 rg",
    `1 0 0 1 100 85 Tm`,
    "(National Statistical Systems Training Academy) Tj",
    "ET",

    // Official Seal Emblem in Center
    "q",
    "0.83 0.69 0.22 RG",
    "0.0 0.42 0.31 rg",
    "1.5 w",
    `${width / 2} 115 28 0 360 arc`,
    "B",
    "Q",

    "BT",
    "/F2 8 Tf",
    "1 1 1 rg",
    `1 0 0 1 ${width / 2 - 16} 117 Tm`,
    "(OFFICIAL) Tj",
    "ET",

    "BT",
    "/F2 7.5 Tf",
    "1 1 1 rg",
    `1 0 0 1 ${width / 2 - 13} 107 Tm`,
    "(SEAL) Tj",
    "ET",

    // Approver Signature Line
    "q",
    "0.3 0.3 0.3 RG",
    "1 w",
    `542 125 m 742 125 l`,
    "S",
    "Q",

    "BT",
    "/F2 10.5 Tf",
    "0.1 0.1 0.1 rg",
    `1 0 0 1 542 110 Tm`,
    `(${escapePdfText(approverName)}) Tj`,
    "ET",

    "BT",
    "/F1 9 Tf",
    "0.4 0.4 0.4 rg",
    `1 0 0 1 542 97 Tm`,
    "(Competency Certification Authority) Tj",
    "ET",

    "BT",
    "/F1 8.5 Tf",
    "0.5 0.5 0.5 rg",
    `1 0 0 1 542 85 Tm`,
    `(${escapePdfText(issuingOrg)}) Tj`,
    "ET",

    // Bottom Footer Accreditation Line
    "BT",
    "/F1 8 Tf",
    "0.55 0.55 0.55 rg",
    `1 0 0 1 ${width / 2 - 200} 46 Tm`,
    "(StatIQ AI Autonomous Workforce Competency Engine * Verifiable Digital Record * Ministry of Statistics & PI) Tj",
    "ET",
  ];

  const streamContent = streamLines.join("\n");
  const streamLength = Buffer.byteLength(streamContent, "utf-8");

  // Construct standard PDF 1.4 objects
  const objects: string[] = [];

  // 1: Catalog
  objects.push(`1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n`);

  // 2: Pages Tree
  objects.push(`2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n`);

  // 3: Page Object
  objects.push(
    `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${width} ${height}] /Contents 4 0 R /Resources << /Font << /F1 5 0 R /F2 6 0 R /F3 7 0 R >> >> >>\nendobj\n`
  );

  // 4: Content Stream
  objects.push(`4 0 obj\n<< /Length ${streamLength} >>\nstream\n${streamContent}\nendstream\nendobj\n`);

  // 5: Font F1 (Helvetica)
  objects.push(`5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n`);

  // 6: Font F2 (Helvetica-Bold)
  objects.push(`6 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n`);

  // 7: Font F3 (Times-Bold)
  objects.push(`7 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Times-Bold >>\nendobj\n`);

  // Build XREF table
  let pdfHeader = "%PDF-1.4\n%\xE2\xE3\xCF\xD3\n";
  let offset = Buffer.byteLength(pdfHeader, "utf-8");
  const xrefOffsets: number[] = [0];

  let body = "";
  for (let i = 0; i < objects.length; i++) {
    xrefOffsets.push(offset);
    body += objects[i];
    offset += Buffer.byteLength(objects[i], "utf-8");
  }

  const xrefStart = offset;
  let xref = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    const oStr = String(xrefOffsets[i]).padStart(10, "0");
    xref += `${oStr} 00000 n \n`;
  }

  const trailer = `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;

  const fullPdfString = pdfHeader + body + xref + trailer;
  return new TextEncoder().encode(fullPdfString);
}

export const generateCertificatePdf = generateCertificatePdfBytes;

