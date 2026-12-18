import { describe, expect, it, vi } from "vitest";
import { dashboardRedirect, postAuth, readLoginForm, readSignupForm } from "./form-client";

describe("authentication forms", () => {
  it("reads submitted browser values and preserves password whitespace", () => {
    const form = new FormData();
    form.set("email", "  New.Learner@Example.com ");
    form.set("password", "  correct password  ");
    form.set("name", " Test Learner ");
    form.set("confirmPassword", "  correct password  ");
    expect(readLoginForm(form)).toEqual({ email: "new.learner@example.com", password: "  correct password  " });
    expect(readSignupForm(form)).toEqual({ email: "new.learner@example.com", password: "  correct password  ", name: "Test Learner", confirmPassword: "  correct password  " });
  });
  it("sends JSON and accepts a confirmed registration", async () => {
    const request = vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify({ success: true, ok: true, redirect: "/login?registered=1" }), { status: 201 }));
    const fields = { name: "Test", email: "test@example.com", password: "example test password" };
    expect(await postAuth("/api/auth/register", fields, request)).toEqual({ ok: true, redirect: "/login?registered=1" });
    expect(request).toHaveBeenCalledWith("/api/auth/register", expect.objectContaining({ method: "POST", credentials: "same-origin", body: JSON.stringify(fields) }));
  });
  it("does not interpret an HTML response as successful authentication", async () => {
    const request = vi.fn<typeof fetch>().mockResolvedValue(new Response("<html>Unexpected response</html>", { status: 200 }));
    expect((await postAuth("/api/auth/login", {}, request)).ok).toBe(false);
  });
  it("preserves server validation errors and handles unavailable services", async () => {
    const request = vi.fn<typeof fetch>().mockResolvedValueOnce(new Response(JSON.stringify({ error: { message: "Email and password are required." } }), { status: 400 }))
      .mockRejectedValueOnce(new Error("network failure"));
    expect(await postAuth("/api/auth/login", {}, request)).toEqual({ ok: false, message: "Email and password are required." });
    expect((await postAuth("/api/auth/login", {}, request)).ok).toBe(false);
  });
  it("only permits the existing role dashboard paths as redirect targets", () => {
    expect(dashboardRedirect("/learner")).toBe("/learner");
    expect(dashboardRedirect("/admin")).toBe("/admin");
    expect(dashboardRedirect("https://example.com")).toBeNull();
    expect(dashboardRedirect("//example.com")).toBeNull();
  });
});
