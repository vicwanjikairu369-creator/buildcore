"use client";

import * as React from "react";
import Link from "next/link";
import { requestPasswordReset } from "@/lib/auth/auth-client";

// =============================================================================
// BUILDCORE SOLUTIONS — Forgot Password Page
//
// Client Component — the entire page is interactive form state.
//
// Behavior:
//   - Validates email via PasswordRecoverySchema (executed inside
//     requestPasswordReset() in File 120).
//   - Calls requestPasswordReset() with a redirect to /auth/callback,
//     which forwards to /reset-password after the recovery code is exchanged.
//   - Always shows the same success message, whether or not the email
//     exists in our system (email enumeration protection).
//
// Security:
//   - Never reveals whether an email is registered.
//   - No token generation. Supabase handles it.
//   - No secrets exposed.
//   - Generic confirmation message on every "successful" attempt.
//
// Palette: white / black / blue / grey-light / grey-medium / green / amber.
// No purple. No gradients. No glassmorphism.
// =============================================================================

type FormState =
  | { kind: "idle" }
  | { kind: "submitting" }
  | { kind: "sent" }
  | { kind: "error"; message: string; fieldErrors: Record<string, string[]> };

export default function ForgotPasswordPage() {
  const [state, setState] = React.useState<FormState>({ kind: "idle" });
  const [email, setEmail] = React.useState("");

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (state.kind === "submitting") return;
    setState({ kind: "submitting" });

    // Redirect destination after Supabase verifies the reset code.
    // The callback exchanges the code, then safely redirects to the reset page.
    // Falls back to `undefined` if window is somehow unavailable.
    const redirectTo =
      typeof window !== "undefined"
        ? `${window.location.origin}/auth/callback?next=%2Freset-password`
        : undefined;

    const result = await requestPasswordReset({ email }, redirectTo);

    if (result.success) {
      setState({ kind: "sent" });
      return;
    }

    if (result.code === "validation_error" && result.fieldErrors) {
      setState({
        kind: "error",
        message: result.message,
        fieldErrors: result.fieldErrors,
      });
      return;
    }

    setState({
      kind: "error",
      message: result.message,
      fieldErrors: {},
    });
  };

  const isSubmitting = state.kind === "submitting";
  const emailError =
    state.kind === "error" ? state.fieldErrors["email"]?.[0] : undefined;

  // ---- Success state ----
  if (state.kind === "sent") {
    return (
      <main className="flex min-h-screen items-center justify-center bg-white px-4 py-12">
        <div className="w-full max-w-md">
          <div className="mb-8 text-center">
            <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-grey-medium">
              BuildCore Solutions
            </p>
            <h1 className="mt-2 text-[24px] font-semibold text-black">
              Check your email
            </h1>
          </div>
          <div className="rounded-[6px] border border-[#E4E7EC] bg-white p-6">
            <p className="text-[14px] leading-relaxed text-black">
              If an account exists for{" "}
              <span className="font-medium">{email}</span>, we&apos;ve sent a
              link to reset your password.
            </p>
            <p className="mt-3 text-[13px] leading-relaxed text-grey-medium">
              Click the link in the email to set a new password. If you
              don&apos;t see it, check your spam folder.
            </p>
            <div className="mt-6">
              <Link
                href="/login"
                className="inline-flex h-10 items-center justify-center rounded-[4px] border border-[#E4E7EC] bg-white px-4 text-[13px] font-medium text-black transition-colors duration-150 hover:bg-grey-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue focus-visible:ring-offset-2 motion-reduce:transition-none"
              >
                Back to login
              </Link>
            </div>
          </div>
        </div>
      </main>
    );
  }

  // ---- Form state ----
  return (
    <main className="flex min-h-screen items-center justify-center bg-white px-4 py-12">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-grey-medium">
            BuildCore Solutions
          </p>
          <h1 className="mt-2 text-[24px] font-semibold text-black">
            Forgot your password?
          </h1>
          <p className="mt-2 text-[14px] text-grey-medium">
            Enter your email and we&apos;ll send you a link to reset it.
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          noValidate
          className="rounded-[6px] border border-[#E4E7EC] bg-white p-6"
        >
          {state.kind === "error" && !Object.keys(state.fieldErrors).length && (
            <div
              role="alert"
              className="mb-5 rounded-[4px] border border-[#E6A23C]/30 bg-[#E6A23C]/5 px-3 py-2 text-[13px] text-black"
            >
              {state.message}
            </div>
          )}

          <div>
            <label
              htmlFor="email"
              className="block text-[13px] font-medium text-black"
            >
              Email
            </label>
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={isSubmitting}
              aria-invalid={emailError ? "true" : undefined}
              aria-describedby={emailError ? "email-desc" : undefined}
              className="mt-1.5 h-10 w-full rounded-[4px] border border-[#C9CDD3] bg-white px-3 text-[14px] text-black placeholder:text-grey-medium transition-colors duration-150 focus:border-blue focus:outline-none focus:ring-2 focus:ring-blue focus:ring-offset-1 disabled:cursor-not-allowed disabled:bg-grey-light disabled:text-grey-medium/60 motion-reduce:transition-none"
            />
            {emailError && (
              <p id="email-desc" className="mt-1 text-[12px] text-black" role="alert">
                {emailError}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="mt-6 inline-flex h-10 w-full items-center justify-center rounded-[4px] bg-blue px-4 text-[14px] font-medium text-white transition-colors duration-150 hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none"
          >
            {isSubmitting ? "Sending…" : "Send reset link"}
          </button>
        </form>

        <p className="mt-6 text-center text-[13px] text-grey-medium">
          Remembered your password?{" "}
          <Link
            href="/login"
            className="font-medium text-blue underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue rounded-sm"
          >
            Back to login
          </Link>
        </p>
      </div>
    </main>
  );
}