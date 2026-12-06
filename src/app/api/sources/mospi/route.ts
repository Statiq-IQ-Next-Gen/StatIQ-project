import { NextResponse } from 'next/server';
import { getBackendUrl } from "@/lib/backend-url";

const BACKEND_URL = getBackendUrl();

export async function GET() {
  try {
    const res = await fetch(`${BACKEND_URL}/api/sources/mospi`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(10_000),
    });
    const data = await res.json();
    return NextResponse.json(data, { status: res.status === 200 ? 200 : res.status });
  } catch (error: any) {
    return NextResponse.json({
        source: "mospi",
        name: "MoSPI API Platform",
        status: "backend_unreachable",
        reachable: false,
        authenticated: false,
        latencyMs: 0,
        sourceOfTruth: "official",
        fallback: false,
        message: "BACKEND UNAVAILABLE: StatIQ backend could not be reached"
    }, { status: 502 });
  }
}
