import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/auth/session";
import { syncEsankhyikiCatalogue, syncDatasetRecords } from "@/lib/integrations/mospi-mcp/sync";
import { z } from "zod";
import { readJsonBody } from "@/lib/http/read-json-body";

const bodySchema = z.object({
  action: z.enum(["catalogue", "records"]),
  dataset: z.string().min(1).max(255).optional(),
  filters: z.record(z.string(), z.unknown()).optional(),
}).superRefine((body, context) => {
  if (body.action === "records" && !body.dataset) {
    context.addIssue({ code: "custom", path: ["dataset"], message: "Dataset code is required for records sync." });
  }
  if (body.filters && Object.keys(body.filters).length > 100) {
    context.addIssue({ code: "custom", path: ["filters"], message: "Too many filters." });
  }
});

export async function POST(req: NextRequest) {
  const auth = await requireRole(req, ["SUPER_ADMIN", "ORG_ADMIN"]);
  if (!auth.ok) return auth.response;

  try {
    const body = await readJsonBody(req, 16 * 1024);
    if (!body.ok) return NextResponse.json({ error: body.error }, { status: body.status });
    const parsed = bodySchema.safeParse(body.value);
    if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    const { action, dataset, filters = {} } = parsed.data;

    if (action === "catalogue") {
      const result = await syncEsankhyikiCatalogue();
      return NextResponse.json(result);
    } else if (action === "records") {
      if (!dataset) {
        return NextResponse.json({ error: "Dataset code is required for records sync." }, { status: 400 });
      }
      const result = await syncDatasetRecords(dataset, filters);
      return NextResponse.json(result);
    } else {
      return NextResponse.json({ error: "Invalid action. Use 'catalogue' or 'records'." }, { status: 400 });
    }
  } catch (error: any) {
    console.error("Sync API Error:", error);
    return NextResponse.json({ error: error.message || "Failed to sync" }, { status: 500 });
  }
}
