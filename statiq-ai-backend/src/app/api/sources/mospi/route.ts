import { NextResponse } from 'next/server';

export async function GET() {
  return NextResponse.json({
    source: "mospi",
    name: "MoSPI API Platform",
    status: "protected_access_not_verified",
    reachable: null,
    authenticated: false,
    latencyMs: 0,
    sourceOfTruth: "official",
    fallback: false,
    message: "Protected MoSPI access is not tested during page loads. Authorized administrators can view token diagnostics; public CPI access is reported separately.",
  }, { status: 200 });
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204 });
}
