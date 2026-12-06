import { afterEach, describe, expect, it, vi } from "vitest";
import { getSourcePayload } from "@/lib/integrations/catalog";

afterEach(() => vi.unstubAllGlobals());

describe("eSankhyiki CPI access status", () => {
  it("reports an official guest API result without claiming authenticated access", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({
      statusCode: true,
      msg: "Data fetched successfully",
      data: [{ base_year: "2024", year: "2026", month: "October", state: "All India", index: "110.73", inflation: "6.63" }],
      meta_data: { page: 1, totalRecords: 12, totalPages: 2, recordPerPage: 10 },
    }), { status: 200, headers: { "content-type": "application/json" } })));

    const payload = await getSourcePayload("esankhyiki");

    expect(payload).toMatchObject({
      accessStatus: "public_data_retrieved",
      apiAccess: "guest_access_verified",
      datasets: [{ code: "CPI", accessLevel: "public_guest", recordCount: 1 }],
      cpi: { available: true, authenticated: false, status: "guest_access" },
    });
    expect(fetch).toHaveBeenCalledOnce();
    expect(String(vi.mocked(fetch).mock.calls[0][0])).toContain("/api/mospi/cpi/public");
  });

  it("does not claim a live API result when the provider cannot be parsed", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("<html>unavailable</html>", {
      status: 200,
      headers: { "content-type": "text/html" },
    })));

    const payload = await getSourcePayload("esankhyiki");
    expect(payload).toMatchObject({
      accessStatus: "portal_only",
      apiAccess: "unavailable",
      datasets: [],
    });
  });
});
