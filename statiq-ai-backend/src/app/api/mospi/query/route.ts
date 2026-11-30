import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import { queryMoSPI } from "@/lib/integrations/mospi-mcp/query-service";
import { z } from "zod";
import { readJsonBody } from "@/lib/http/read-json-body";

const bodySchema = z.object({ query: z.string().trim().min(1).max(8_000) });

export async function POST(req: NextRequest) {
  const user = await getSession(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = await readJsonBody(req, 16 * 1024);
    if (!body.ok) return NextResponse.json({ error: body.error }, { status: body.status });
    const parsed = bodySchema.safeParse(body.value);
    if (!parsed.success) {
      return NextResponse.json({ error: "Missing query" }, { status: 400 });
    }

    const result = await queryMoSPI(parsed.data.query);
    return NextResponse.json(result);
  } catch (error: any) {
    console.error("Query Error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
