"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { updatePassword } from "@/lib/auth/auth-client";
import { createClient } from "@/lib/supabase/client";

// =============================================================================
// BUILDCORE SOLUTIONS — Reset Password Completion Page
//
// Client Component — interactive form + session verification on mount.
//
// Behavior:
//   - On mount, verifies an authenticated session exists (set by /auth/callback
//     after the user clicked the recovery email link).
//   - If no session → shows "link expired" state with a link back to
//     /forgot-password.
//   - If session exists → shows the form.
//   - On submit, calls updatePassword() from File 120.
//   - On success, signs out (clean state) and redirects to /login.
//
// Security:
//   - Password update goes through Supabase Auth via updateUser().
//     No custom token handling, no manual session manipulation.
//   - Session is verified client-side via getSession() — this is the
//     same session the SSR middleware set. If it's missing, we do not
//     attempt any workaround.
//   - Password is never stored in localStorage/sessionStorage/cookies.
//   - No raw tokens in the URL are read or logged by this page.
//
// Palette: white / black / blue / grey-light / grey-medium / green / amber.
// No purple. No gradients. No glassmorphism.
// =============================================================================

type PageState =
  | { kind: "checking-session" }
  | { kind: "no-session" }
  | { kind: "form" }
  | { kind: "submitting" }
  | { kind: "success" }
  | { kind: "error"; message: string; fieldErrors: Record<string, string[]> };

export default function ResetPasswordPage() {
  const router = useRouter();
  const [state, setState] = React.useState<PageState>({
    kind: "checking-session",
  });
  const [values, setValues] = React.useState({
    password: "",
    confirmPassword: "",
  });
  const [showPassword, setShowPassword] = React.useState(false);
  const [showConfirm, setShowConfirm] = React.useState(false);

  // ---- On mount: verify a recovery session exists ----
  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const supabase = createClient();
        const { data, error } = await supabase.auth.getSession();
        if (cancelled) return;
        if (error || !data.session) {
          setState({ kind: "no-session" });
          return;
        }
        setState({ kind: "form" });
      } catch {
        if (!cancelled) setState({ kind: "no-session" });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const updateField = <K extends keyof typeof values>(
    key: K,
    value: (typeof values)[K]
  ) => {
    setValues((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (state.kind !== "form") return;
    setState({ kind: "submitting" });

    const result = await updatePassword(values);

    if (result.success) {
      // Sign out so the user logs in fresh with the new password.
      // This is a security best practice: it proves the user knows the
      // new password and clears any lingering recovery-session state.
      try {
        const supabase = createClient();
        await supabase.auth.signOut();
      } catch {
        // Non-fatal — if signout fails, the user can still log in on
        // next request. We proceed to redirect regardless.
      }
      setState({ kind: "success" });
      setTimeout(() => router.push("/login"), 1500);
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

    // Session expired between page load and submit (race condition).
    if (result.code === "session_expired") {
      setState({ kind: "no-session" });
      return;
    }

    setState({
      kind: "error",
      message: result.message,
      fieldErrors: {},
    });
  };

  const fieldError = (name: string) =>
    state.kind === "error" ? state.fieldErrors[name]?.[0] : undefined;

  const isSubmitting = state.kind === "submitting";

  // ---- Checking session state ----
  if (state.kind === "checking-session") {
    return (
      <main className="flex min-h-screen items-center justify-center bg-white px-4 py-12">
        <div className="w-full max-w-md">
          <div className="rounded-[6px] border border-[#E4E7EC] bg-white p-8 text-center">
            <div className="mx-auto h-6 w-6 animate-spin rounded-full border-2 border-[#E4E7EC] border-t-blue motion-reduce:animate-none" />
            <p className="mt-4 text-[13px] text-grey-medium">
              Verifying your reset link…
            </p>
          </div>
        </div>
      </main>
    );
  }

  // ---- No-session / expired state ----
  if (state.kind === "no-session") {
    return (
      <main className="flex min-h-screen items-center justify-center bg-white px-4 py-12">
        <div className="w-full max-w-md">
          <div className="mb-8 text-center">
            <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-grey-medium">
              BuildCore Solutions
            </p>
            <h1 className="mt-2 text-[24px] font-semibold text-black">
              Link expired
            </h1>
          </div>
          <div className="rounded-[6px] border border-[#E4E7EC] bg-white p-6">
            <p className="text-[14px] leading-relaxed text-black">
              This password reset link is invalid or has expired.
            </p>
            <p className="mt-3 text-[13px] leading-relaxed text-grey-medium">
              Request a new link to continue.
            </p>
            <div className="mt-6 flex flex-col gap-2 sm:flex-row">
              <Link
                href="/forgot-password"
                className="inline-flex h-10 items-center justify-center rounded-[4px] bg-blue px-4 text-[13px] font-medium text-white transition-colors duration-150 hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue focus-visible:ring-offset-2 motion-reduce:transition-none"
              >
                Request new link
              </Link>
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

  // ---- Success state ----
  if (state.kind === "success") {
    return (
      <main className="flex min-h-screen items-center justify-center bg-white px-4 py-12">
        <div className="w-full max-w-md">
          <div className="mb-8 text-center">
            <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-grey-medium">
              BuildCore Solutions
            </p>
            <h1 className="mt-2 text-[24px] font-semibold text-black">
              Password updated
            </h1>
          </div>
          <div className="rounded-[6px] border border-[#E4E7EC] bg-white p-6">
            <p className="text-[14px] leading-relaxed text-black">
              Your password has been successfully changed.
            </p>
            <p className="mt-3 text-[13px] leading-relaxed text-grey-medium">
              Redirecting you to login…
            </p>
            <div className="mt-6">
              <Link
                href="/login"
                className="inline-flex h-10 items-center justify-center rounded-[4px] bg-blue px-4 text-[13px] font-medium text-white transition-colors duration-150 hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue focus-visible:ring-offset-2 motion-reduce:transition-none"
              >
                Go to login
              </Link>
            </div>
          </div>
        </div>
      </main>
    );
  }

  // ---- Form state (form or submitting or error) ----
  return (
    <main className="flex min-h-screen items-center justify-center bg-white px-4 py-12">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-grey-medium">
            BuildCore Solutions
          </p>
          <h1 className="mt-2 text-[24px] font-semibold text-black">
            Set a new password
          </h1>
          <p className="mt-2 text-[14px] text-grey-medium">
            Choose a strong password for your account.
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

          <div className="space-y-4">
            {/* New password */}
            <PasswordField
              id="password"
              label="New password"
              autoComplete="new-password"
              value={values.password}
              onChange={(v) => updateField("password", v)}
              show={showPassword}
              onToggleShow={() => setShowPassword((v) => !v)}
              error={fieldError("password")}
              hint="At least 8 characters."
              disabled={isSubmitting}
            />

            {/* Confirm password */}
            <PasswordField
              id="confirmPassword"
              label="Confirm new password"
              autoComplete="new-password"
              value={values.confirmPassword}
              onChange={(v) => updateField("confirmPassword", v)}
              show={showConfirm}
              onToggleShow={() => setShowConfirm((v) => !v)}
              error={fieldError("confirmPassword")}
              disabled={isSubmitting}
            />
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="mt-6 inline-flex h-10 w-full items-center justify-center rounded-[4px] bg-blue px-4 text-[14px] font-medium text-white transition-colors duration-150 hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none"
          >
            {isSubmitting ? "Updating…" : "Update password"}
          </button>
        </form>

        <p className="mt-6 text-center text-[13px] text-grey-medium">
          Remembered it after all?{" "}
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

// -----------------------------------------------------------------------------
// PasswordField — reusable input with show/hide toggle.
// Kept inline (only used in this file) matching the pattern from File 123.
// -----------------------------------------------------------------------------

function PasswordField({
  id,
  label,
  autoComplete,
  value,
  onChange,
  show,
  onToggleShow,
  error,
  hint,
  disabled,
}: {
  id: string;
  label: string;
  autoComplete: string;
  value: string;
  onChange: (value: string) => void;
  show: boolean;
  onToggleShow: () => void;
  error?: string;
  hint?: string;
  disabled?: boolean;
}) {
  const describedById = `${id}-desc`;
  return (
    <div>
      <label
        htmlFor={id}
        className="block text-[13px] font-medium text-black"
      >
        {label}
      </label>
      <div className="relative mt-1.5">
        <input
          id={id}
          name={id}
          type={show ? "text" : "password"}
          autoComplete={autoComplete}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          disabled={disabled}
          aria-invalid={error ? "true" : undefined}
          aria-describedby={error || hint ? describedById : undefined}
          className="h-10 w-full rounded-[4px] border border-[#C9CDD3] bg-white pl-3 pr-16 text-[14px] text-black transition-colors duration-150 focus:border-blue focus:outline-none focus:ring-2 focus:ring-blue focus:ring-offset-1 disabled:cursor-not-allowed disabled:bg-grey-light disabled:text-grey-medium/60 motion-reduce:transition-none"
        />
        <button
          type="button"
          onClick={onToggleShow}
          disabled={disabled}
          aria-label={show ? "Hide password" : "Show password"}
          aria-pressed={show}
          tabIndex={-1}
          className="absolute inset-y-0 right-2 my-auto flex h-7 items-center rounded-[3px] px-2 text-[12px] font-medium text-grey-medium transition-colors duration-150 hover:text-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none"
        >
          {show ? "Hide" : "Show"}
        </button>
      </div>
      {(error || hint) && (
        <p
          id={describedById}
          className={`mt-1 text-[12px] ${
            error ? "text-black" : "text-grey-medium"
          }`}
          role={error ? "alert" : undefined}
        >
          {error || hint}
        </p>
      )}
    </div>
  );
}