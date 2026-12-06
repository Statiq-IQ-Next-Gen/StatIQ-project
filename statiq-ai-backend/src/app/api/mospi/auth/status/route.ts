import { NextRequest, NextResponse } from 'next/server';
import { getMospiAuthStatus } from '@/lib/integrations/mospi/mospiAuthService';
import { requireRole } from '@/lib/auth/session';

export async function GET(request: NextRequest) {
  const authorization = await requireRole(request, ["SUPER_ADMIN", "ORG_ADMIN"]);
  if (!authorization.ok) return authorization.response;
  const status = getMospiAuthStatus();
  return NextResponse.json(status);
}
