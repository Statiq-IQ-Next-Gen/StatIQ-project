import { describe, expect, it } from "vitest";
import { readJsonBody } from "../../../statiq-ai-backend/src/lib/http/read-json-body";

describe("readJsonBody", () => {
  it("parses JSON within the configured byte limit", async () => {
    const request = new Request("http://localhost/api", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ question: "hello" }),
    });
    await expect(readJsonBody(request, 100)).resolves.toEqual({ ok: true, value: { question: "hello" } });
  });

  it("rejects an oversized declared Content-Length before reading the body", async () => {
    const request = new Request("http://localhost/api", {
      method: "POST",
      headers: { "content-length": "1000" },
      body: "{}",
    });
    await expect(readJsonBody(request, 10)).resolves.toEqual({
      ok: false,
      status: 413,
      error: "Request body is too large.",
    });
  });

  it("limits streamed bodies even when Content-Length is absent", async () => {
    const request = new Request("http://localhost/api", {
      method: "POST",
      body: JSON.stringify({ message: "larger than limit" }),
    });
    await expect(readJsonBody(request, 5)).resolves.toMatchObject({ ok: false, status: 413 });
  });

  it("rejects malformed JSON and invalid byte limits", async () => {
    const request = new Request("http://localhost/api", { method: "POST", body: "{" });
    await expect(readJsonBody(request)).resolves.toEqual({
      ok: false,
      status: 400,
      error: "Request body must contain valid JSON.",
    });
    await expect(readJsonBody(request, 0)).rejects.toThrow(/positive safe integer/);
  });
});
