import { describe, expect, it } from "vitest";
import { readJsonBody } from "./read-json-body";

describe("readJsonBody", () => {
  it("accepts bounded JSON objects", async () => {
    const request = new Request("http://localhost", { method: "POST", body: JSON.stringify({ question: "hello" }) });
    await expect(readJsonBody(request)).resolves.toEqual({ ok: true, value: { question: "hello" } });
  });

  it("rejects oversized streamed bodies and non-object JSON", async () => {
    const oversized = new Request("http://localhost", { method: "POST", body: JSON.stringify({ text: "0123456789" }) });
    await expect(readJsonBody(oversized, 5)).resolves.toMatchObject({ ok: false, status: 413 });
    const array = new Request("http://localhost", { method: "POST", body: "[]" });
    await expect(readJsonBody(array)).resolves.toMatchObject({ ok: false, status: 400 });
  });
});
