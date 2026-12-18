"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { ArrowLeft, KeyRound, ShieldCheck } from "lucide-react";

export default function ResetPasswordPage() {
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setError("");
    const fields = new FormData(event.currentTarget);
    const email = String(fields.get("email") ?? "").trim().toLowerCase();
    const currentPassword = String(fields.get("currentPassword") ?? "");
    const newPassword = String(fields.get("newPassword") ?? "");
    const confirmPassword = String(fields.get("confirmPassword") ?? "");
    if (newPassword.length < 12 || new TextEncoder().encode(newPassword).length > 72) {
      setError("Use at least 12 characters and at most 72 UTF-8 bytes.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("The new passwords do not match.");
      return;
    }

    setPending(true);
    try {
      const response = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ email, currentPassword, newPassword }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || result.success !== true) {
        setError(result.error?.message ?? "Password reset could not be completed.");
        return;
      }
      setDone(true);
    } catch {
      setError("Could not reach the account service. Try again later.");
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="min-h-screen bg-background px-4 py-12 text-on-surface">
      <section className="mx-auto w-full max-w-md rounded-2xl border border-outline-variant/30 bg-surface-container-low p-6 shadow-sm sm:p-8">
        <Link href="/login" className="mb-8 inline-flex items-center gap-2 text-sm text-on-surface-variant hover:text-on-surface">
          <ArrowLeft size={16} aria-hidden="true" /> Back to sign in
        </Link>
        <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-xl bg-primary-container/15 text-primary-container">
          <KeyRound size={22} aria-hidden="true" />
        </div>
        <h1 className="text-2xl font-bold">Reset your password</h1>
        <p className="mt-2 text-sm leading-6 text-on-surface-variant">
          Verify your email and current password, then choose a new password. If you have forgotten your current password, contact your organization administrator for account recovery.
        </p>

        {done ? (
          <div className="mt-6 rounded-xl border border-primary-container/30 bg-primary-container/10 p-4" role="status">
            <p className="flex items-center gap-2 font-semibold"><ShieldCheck size={18} aria-hidden="true" /> Password updated</p>
            <p className="mt-1 text-sm text-on-surface-variant">All existing sessions were signed out. Sign in again with your new password.</p>
            <Link href="/login" className="mt-4 inline-flex rounded-lg bg-primary-container px-4 py-2 font-semibold text-on-primary-container">Continue to sign in</Link>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-6 space-y-4">
            <label className="block text-sm font-medium" htmlFor="reset-email">Account email</label>
            <input id="reset-email" name="email" type="email" autoComplete="username" required maxLength={255} className="w-full rounded-lg border border-outline-variant bg-surface px-3 py-2.5 text-on-surface outline-none focus:ring-2 focus:ring-primary-container" />

            <label className="block text-sm font-medium" htmlFor="current-password">Current password</label>
            <input id="current-password" name="currentPassword" type="password" autoComplete="current-password" required maxLength={256} className="w-full rounded-lg border border-outline-variant bg-surface px-3 py-2.5 text-on-surface outline-none focus:ring-2 focus:ring-primary-container" />

            <label className="block text-sm font-medium" htmlFor="new-password">New password</label>
            <input id="new-password" name="newPassword" type="password" autoComplete="new-password" required minLength={12} maxLength={72} className="w-full rounded-lg border border-outline-variant bg-surface px-3 py-2.5 text-on-surface outline-none focus:ring-2 focus:ring-primary-container" />
            <p className="-mt-2 text-xs text-on-surface-variant">Use at least 12 characters and at most 72 UTF-8 bytes, and avoid reusing your current password.</p>

            <label className="block text-sm font-medium" htmlFor="confirm-password">Confirm new password</label>
            <input id="confirm-password" name="confirmPassword" type="password" autoComplete="new-password" required minLength={12} maxLength={72} className="w-full rounded-lg border border-outline-variant bg-surface px-3 py-2.5 text-on-surface outline-none focus:ring-2 focus:ring-primary-container" />

            {error && <p role="alert" className="rounded-lg bg-error/10 p-3 text-sm text-error">{error}</p>}
            <button type="submit" disabled={pending} className="w-full rounded-lg bg-primary-container px-4 py-3 font-semibold text-on-primary-container disabled:cursor-not-allowed disabled:opacity-60">
              {pending ? "Updating password…" : "Update password"}
            </button>
          </form>
        )}
      </section>
    </main>
  );
}
