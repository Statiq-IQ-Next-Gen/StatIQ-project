import { verifyCertificatePublic } from "@/lib/services/certification-service";
import { PublicCertificateVerifyView } from "@/components/public-certificate-verify-view";
import { headers } from "next/headers";

export const dynamic = "force-dynamic";

export default async function PublicVerifyPage({
  params,
}: {
  params: Promise<{ reference: string }>;
}) {
  const { reference } = await params;
  const headerList = await headers();
  const ipAddress =
    headerList.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    headerList.get("x-real-ip") ||
    "127.0.0.1";
  const userAgent = headerList.get("user-agent") || "Web Browser";

  const verificationResult = verifyCertificatePublic(reference, {
    ipAddress,
    userAgent,
  });

  return (
    <PublicCertificateVerifyView
      reference={reference}
      result={verificationResult}
    />
  );
}
