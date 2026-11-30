import { NextResponse } from 'next/server';

export async function POST() {
  return NextResponse.json({
    success: false,
    error: {
      type: "MANUAL_TOKEN_REQUIRED",
      message: "Generate a fresh token through Postman and update MOSPI_API_TOKEN in Railway. The service does not log in or refresh tokens.",
    },
  }, { status: 409 });
}
