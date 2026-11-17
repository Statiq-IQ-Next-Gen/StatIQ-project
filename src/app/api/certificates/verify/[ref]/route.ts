import { NextResponse } from "next/server";
import { verifyCertificatePublic } from "@/lib/services/certification-service";

export async function GET(
  request: Request,
  context: { params: Promise<{ ref: string }> }
) {
  const { ref } = await context.params;

  if (!ref) {
    return NextResponse.json({ error: "Verification reference is required" }, { status: 400 });
  }

  // Extract client IP and user agent for audit logging
  const ipAddress =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "127.0.0.1";
  const userAgent = request.headers.get("user-agent") || "Web Browser";

  const result = verifyCertificatePublic(ref, { ipAddress, userAgent });

  return NextResponse.json(result, {
    status: result.status === "NOT_FOUND" ? 404 : 200,
  });
}
