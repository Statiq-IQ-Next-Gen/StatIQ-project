import { NextResponse } from 'next/server';
import { fetchWpiRecords } from '@/lib/integrations/mospi/mospiService';
import { getMospiAuthStatus } from '@/lib/integrations/mospi/mospiAuthService';

export async function GET() {
  const start = Date.now();
  try {
    // Doing a real probe by fetching WPI records
    const res = await fetchWpiRecords({ year: 2024, month: 1 });
    const latencyMs = Date.now() - start;
    const authStatus = getMospiAuthStatus();

    if (res.statusCode === 200 && res.data && authStatus.authenticated) {
      return NextResponse.json({
        source: "mospi",
        name: "MoSPI API Platform",
        status: "live",
        reachable: true,
        authenticated: true,
        latencyMs,
        sourceOfTruth: "official",
        fallback: false,
        message: "Official MoSPI API responding"
      }, { status: 200 });
    } else if (res.statusCode === 401 || res.statusCode === 403) {
      return NextResponse.json({
        source: "mospi",
        name: "MoSPI API Platform",
        status: authStatus.state,
        reachable: true,
        authenticated: false,
        authStatus,
        latencyMs,
        sourceOfTruth: "official",
        fallback: false,
        message: authStatus.replacementInstructions ||
          (authStatus.state === "not_configured"
            ? "No manual MoSPI token is configured. Generate one through Postman and set MOSPI_API_TOKEN in Railway."
            : "MoSPI returned an authentication response; no active token has been verified.")
      }, { status: 200 }); // Sending 200 so frontend reads the sanitized integration state.
    } else if (res.statusCode === 200 && res.data) {
      return NextResponse.json({
        source: "mospi",
        name: "MoSPI API Platform",
        status: authStatus.state,
        reachable: true,
        authenticated: false,
        authStatus,
        latencyMs,
        sourceOfTruth: "official",
        fallback: false,
        message: "The endpoint responded, but this request did not verify a configured token."
      }, { status: 200 });
    } else {
      return NextResponse.json({
        source: "mospi",
        name: "MoSPI API Platform",
        status: "mospi_unreachable",
        reachable: false,
        authenticated: false,
        authStatus,
        latencyMs,
        sourceOfTruth: "official",
        fallback: false,
        message: "Official API could not be reached"
      }, { status: 200 });
    }
  } catch {
    return NextResponse.json({
      source: "mospi",
      name: "MoSPI API Platform",
      status: "mospi_unreachable",
      reachable: false,
      authenticated: false,
      latencyMs: Date.now() - start,
      sourceOfTruth: "official",
      fallback: false,
      message: "MoSPI integration request failed"
    }, { status: 200 });
  }
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204 });
}
