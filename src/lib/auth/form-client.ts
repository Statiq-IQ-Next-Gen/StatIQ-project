/** Read the actual submitted controls, including values filled by browser password managers. */
export function readLoginForm(data: FormData) {
  return {
    email: String(data.get("email") ?? "").trim().toLowerCase(),
    password: String(data.get("password") ?? ""),
  };
}

export function readSignupForm(data: FormData) {
  return {
    ...readLoginForm(data),
    name: String(data.get("name") ?? "").trim(),
    confirmPassword: String(data.get("confirmPassword") ?? ""),
  };
}

type AuthResponse = { ok: true; redirect?: string } | { ok: false; message: string };

export async function postAuth(
  endpoint: "/api/auth/login" | "/api/auth/register",
  fields: Record<string, string>,
  request: typeof fetch = fetch,
): Promise<AuthResponse> {
  try {
    const response = await request(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify(fields),
    });
    const data = await response.json().catch(() => null);
    if (!response.ok) {
      const message = typeof data?.error === "string" ? data.error : data?.error?.message;
      return { ok: false, message: typeof message === "string" ? message : response.status >= 500
        ? "Authentication is temporarily unavailable. Please try again."
        : "Check your details and try again." };
    }
    if (data?.success !== true || !data?.ok) {
      return { ok: false, message: "The server did not confirm the request. Please try signing in again." };
    }
    const redirect = data.redirect ?? data.data?.redirect;
    return { ok: true, redirect: typeof redirect === "string" ? redirect : undefined };
  } catch {
    return { ok: false, message: "Could not connect to StatIQ. Check your connection and try again." };
  }
}

export function dashboardRedirect(redirect: string | undefined): string | null {
  return redirect === "/learner" || redirect === "/trainer" || redirect === "/admin" ? redirect : null;
}
