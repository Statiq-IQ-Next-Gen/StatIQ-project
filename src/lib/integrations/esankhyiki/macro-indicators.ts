import { getBackendUrl } from "@/lib/backend-url";

const CPI_ENDPOINT = "https://api.mospi.gov.in/api/cpi/getCPIData";
const MAX_RESPONSE_BYTES = 2_000_000;
const MAX_PAGE = 1_000;

const FILTERS = [
  "base_year",
  "level",
  "series",
  "year",
  "month_code",
  "state_code",
  "sector_code",
  "division_code",
  "group_code",
  "class_code",
  "sub_class_code",
  "item_code",
  "imputation_code",
] as const;

export type CpiQuery = Partial<Record<(typeof FILTERS)[number], string>> & {
  page?: string;
  limit?: string;
};

type MacroIndicatorsResult = {
  available: boolean;
  status: "guest_access" | "no_records" | "invalid_query" | "provider_unavailable";
  authenticated: false;
  accessLevel: "public_guest";
  source: "MoSPI CPI API";
  sourceUrl: string;
  retrievedAt?: string;
  query?: Record<string, string>;
  records?: Record<string, unknown>[];
  metadata?: Record<string, unknown>;
  warning?: string;
  error?: string;
};

function validateQuery(query: CpiQuery): { params: URLSearchParams; error?: string } {
  const params = new URLSearchParams();
  const baseYear = query.base_year ?? "2024";
  if (!(["2010", "2012", "2024"] as const).includes(baseYear as "2010" | "2012" | "2024")) {
    return { params, error: "Choose a supported CPI base year (2010, 2012, or 2024)." };
  }
  params.set("base_year", baseYear);

  for (const name of FILTERS) {
    if (name === "base_year") continue;
    const value = query[name]?.trim();
    if (!value) continue;
    if (value.length > 120 || !/^[A-Za-z0-9._,-]+$/.test(value)) {
      return { params, error: `Invalid value for ${name}.` };
    }
    if (name === "level" && value !== "Group" && value !== "Item") {
      return { params, error: "CPI level must be Group or Item." };
    }
    if (name === "series" && !["Current", "Back"].includes(value)) {
      return { params, error: "CPI series must be Current or Back." };
    }
    if (name === "month_code" && (!/^\d{1,2}$/.test(value) || Number(value) < 1 || Number(value) > 12)) {
      return { params, error: "Month code must be between 1 and 12." };
    }
    if (name === "year") {
      const year = Number(value);
      const minimum = baseYear === "2010" ? 2011 : baseYear === "2012" ? 2011 : 2013;
      const maximum = baseYear === "2010" ? 2014 : baseYear === "2012" ? 2025 : 2026;
      if (!/^\d{4}$/.test(value) || year < minimum || year > maximum) {
        return { params, error: `Year is outside the documented range for base year ${baseYear}.` };
      }
    }
    if (name === "imputation_code" && !["Y", "N"].includes(value)) {
      return { params, error: "Imputation code must be Y or N." };
    }
    params.set(name, value);
  }

  if (baseYear !== "2024" && !query.level) {
    return { params, error: "A Group or Item level is required for base years 2010 and 2012." };
  }
  const page = query.page ?? "1";
  const limit = query.limit ?? "10";
  if (!/^\d+$/.test(page) || Number(page) < 1 || Number(page) > MAX_PAGE) {
    return { params, error: `Page must be between 1 and ${MAX_PAGE}.` };
  }
  if (!/^\d+$/.test(limit) || Number(limit) < 10 || Number(limit) > 100) {
    return { params, error: "Page size must be between 10 and 100." };
  }
  params.set("page", page);
  params.set("limit", limit);
  return { params };
}

async function readBoundedBody(response: Response) {
  const reader = response.body?.getReader();
  if (!reader) return "";
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_RESPONSE_BYTES) {
      await reader.cancel();
      throw new Error("response_too_large");
    }
    chunks.push(value);
  }
  const body = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(body);
}

export async function getMacroIndicators(query: CpiQuery = {}): Promise<MacroIndicatorsResult> {
  const validated = validateQuery(query);
  if (validated.error) {
    return {
      available: false,
      status: "invalid_query",
      authenticated: false,
      accessLevel: "public_guest",
      source: "MoSPI CPI API",
      sourceUrl: CPI_ENDPOINT,
      error: validated.error,
    };
  }

  try {
    const response = await fetch(`${getBackendUrl()}/api/mospi/cpi/public?${validated.params.toString()}`, {
      method: "GET",
      redirect: "error",
      cache: "force-cache",
      signal: AbortSignal.timeout(10_000),
      next: { revalidate: 300 },
    });
    const declaredLength = Number(response.headers.get("content-length") ?? 0);
    if (declaredLength > MAX_RESPONSE_BYTES) throw new Error("response_too_large");
    const body = await readBoundedBody(response);
    if (!response.ok || !response.headers.get("content-type")?.toLowerCase().includes("application/json")) {
      throw new Error("provider_response_invalid");
    }

    const payload = JSON.parse(body) as {
      statusCode?: unknown;
      msg?: unknown;
      data?: unknown;
      meta_data?: unknown;
    };
    if (payload.statusCode !== true || !Array.isArray(payload.data)) {
      throw new Error("provider_response_invalid");
    }
    const records = payload.data.filter(
      (record): record is Record<string, unknown> => Boolean(record) && typeof record === "object" && !Array.isArray(record),
    );
    const params = Object.fromEntries(validated.params.entries());
    const common = {
      authenticated: false as const,
      accessLevel: "public_guest" as const,
      source: "MoSPI CPI API" as const,
      sourceUrl: CPI_ENDPOINT,
      retrievedAt: new Date().toISOString(),
      query: params,
      records,
      ...(payload.meta_data && typeof payload.meta_data === "object" && !Array.isArray(payload.meta_data)
        ? { metadata: payload.meta_data as Record<string, unknown> }
        : {}),
    };
    return records.length
      ? { ...common, available: true, status: "guest_access", warning: "Official CPI records retrieved using public guest access; protected-token access was not tested." }
      : { ...common, available: true, status: "no_records", warning: "The official API responded, but no records matched these filters." };
  } catch {
    return {
      available: false,
      status: "provider_unavailable",
      authenticated: false,
      accessLevel: "public_guest",
      source: "MoSPI CPI API",
      sourceUrl: CPI_ENDPOINT,
      error: "Official CPI data could not be retrieved right now. Retry later; no synthetic values are shown.",
    };
  }
}
