import { afterEach, describe, expect, it, vi } from "vitest";
import { getMacroIndicators } from "./macro-indicators";

afterEach(() => vi.unstubAllGlobals());

describe("official MoSPI CPI API client", () => {
  it("retrieves documented public guest CPI records and preserves provenance", async () => {
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) => new Response(JSON.stringify({
      statusCode: true,
      msg: "Data fetched successfully",
      data: [{ base_year: "2024", year: "2026", month: "October", index: "110.73", inflation: "6.63" }],
      meta_data: { page: 1, totalRecords: 1, totalPages: 1, recordPerPage: 10 },
    }), { status: 200, headers: { "content-type": "application/json" } }));
    vi.stubGlobal("fetch", fetchMock);

    const result = await getMacroIndicators();

    expect(result).toMatchObject({
      available: true,
      status: "guest_access",
      authenticated: false,
      accessLevel: "public_guest",
      source: "MoSPI CPI API",
      records: [{ year: "2026", month: "October", index: "110.73", inflation: "6.63" }],
    });
    expect(result.retrievedAt).toBeTruthy();
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toContain("/api/mospi/cpi/public?base_year=2024&page=1&limit=10");
    expect(init).toMatchObject({ method: "GET", redirect: "error" });
    expect(new Headers(init?.headers).has("Authorization")).toBe(false);
  });

  it("rejects unsupported filters without contacting the upstream service", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const result = await getMacroIndicators({ base_year: "2024", year: "1999" });

    expect(result.status).toBe("invalid_query");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("treats malformed or non-JSON upstream replies as unavailable", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("not json", {
      status: 200,
      headers: { "content-type": "text/plain" },
    })));

    await expect(getMacroIndicators()).resolves.toMatchObject({
      available: false,
      status: "provider_unavailable",
      authenticated: false,
    });
  });

  it("requires level for legacy base-year queries", async () => {
    const result = await getMacroIndicators({ base_year: "2012" });
    expect(result.status).toBe("invalid_query");
  });
});
