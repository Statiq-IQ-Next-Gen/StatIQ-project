import { afterEach, describe, expect, it, vi } from "vitest";
import { createCompletion } from "./nextgen-client";

describe("self-hosted Qwen request identity", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("requires an authenticated user before contacting NextGen", async () => {
    vi.stubEnv("NEXTGEN_ENGINE_URL", "http://engine.railway.internal");
    vi.stubEnv("NEXTGEN_ENGINE_TOKEN", "test-engine-token");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    await expect(createCompletion([{ role: "user", content: "hello" }])).rejects.toThrow("AUTHENTICATED_USER_REQUIRED");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("forwards only a one-way user key for server-side cost limits", async () => {
    vi.stubEnv("NEXTGEN_ENGINE_URL", "http://engine.railway.internal");
    vi.stubEnv("NEXTGEN_ENGINE_TOKEN", "test-engine-token");
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      choices: [{ message: { content: "A real-model response." }, finish_reason: "length" }],
      model: "qwen3.5:0.8b-q8_0",
      usage: { prompt_tokens: 100, completion_tokens: 900, total_tokens: 1000 },
    }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    const result = await createCompletion([{ role: "user", content: "hello" }], { userId: "learner-123", max_tokens: 900 });
    const [, request] = fetchMock.mock.calls[0] as [string, RequestInit];
    const headers = new Headers(request.headers);
    expect(headers.get("X-StatIQ-User-Key")).toMatch(/^[a-f0-9]{64}$/);
    expect(headers.get("X-StatIQ-User-Key")).not.toBe("learner-123");
    expect(String(request.body)).not.toContain("learner-123");
    expect(JSON.parse(String(request.body)).max_tokens).toBe(900);
    expect(result.finishReason).toBe("length");
    expect(result.usage?.completion_tokens).toBe(900);
  });

  it("uses a 768-token default and clamps detailed requests at 1024", async () => {
    vi.stubEnv("NEXTGEN_ENGINE_URL", "http://engine.railway.internal");
    vi.stubEnv("NEXTGEN_ENGINE_TOKEN", "test-engine-token");
    const fetchMock = vi.fn().mockImplementation(async () => new Response(JSON.stringify({ choices: [{ message: { content: "Answer." }, finish_reason: "stop" }] }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    await createCompletion([{ role: "user", content: "hello" }], { userId: "learner-123" });
    expect(JSON.parse(String((fetchMock.mock.calls[0][1] as RequestInit).body)).max_tokens).toBe(768);
    await createCompletion([{ role: "user", content: "explain in detail" }], { userId: "learner-123", max_tokens: 4096 });
    expect(JSON.parse(String((fetchMock.mock.calls[1][1] as RequestInit).body)).max_tokens).toBe(1024);
  });
});
