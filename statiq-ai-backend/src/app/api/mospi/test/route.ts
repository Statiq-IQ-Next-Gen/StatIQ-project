import { NextRequest, NextResponse } from 'next/server';
import { fetchWpiRecords } from '@/lib/integrations/mospi/mospiService';
import { getMospiAuthStatus } from '@/lib/integrations/mospi/mospiAuthService';
import { requireRole } from '@/lib/auth/session';

export async function GET(req: NextRequest) {
  const authorization = await requireRole(req, ["SUPER_ADMIN", "ORG_ADMIN"]);
  if (!authorization.ok) return authorization.response;
  try {
    const authStatus = getMospiAuthStatus();
    const res = await fetchWpiRecords({ year: 2024, month: 1 }); // Testing with a known parameter if needed

    if (res.statusCode >= 400 || !res.data) {
      return NextResponse.json({
        success: false,
        source: res.source,
        statusCode: res.statusCode,
        error: res.statusCode === 401 || res.statusCode === 403
          ? "MoSPI rejected the configured token. Generate a fresh token through Postman and update MOSPI_API_TOKEN in Railway."
          : "MoSPI protected request failed.",
        diagnostics: {
          authStatus,
        }
      }, { status: res.statusCode });
    }

    if (!authStatus.authenticated) {
      return NextResponse.json({
        success: false,
        source: res.source,
        statusCode: res.statusCode,
        error: "TOKEN_NOT_VERIFIED",
        message: "The endpoint responded, but no configured token has been accepted by a protected request.",
        diagnostics: { authStatus },
      }, { status: 200 });
    }

    const records = res.data.records || res.data.data || res.data;
    const isArray = Array.isArray(records);

    return NextResponse.json({
      success: true,
      source: res.source,
      dataset: 'WPI',
      endpoint: '/api/wpi/getWpiRecords',
      statusCode: res.statusCode,
      recordCount: isArray ? records.length : 0,
      sample: isArray ? records.slice(0, 3) : [],
      tokenStatus: 'valid',
      diagnostics: {
        authStatus
      }
    });
  } catch (error: any) {
    return NextResponse.json({
      success: false,
      source: 'MoSPI API',
      statusCode: 500,
      error: "MoSPI protected request failed.",
      diagnostics: {
        authStatus: getMospiAuthStatus(),
      }
    }, { status: 500 });
  }
}
