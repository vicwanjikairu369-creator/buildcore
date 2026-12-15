"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { signIn, signInWithGoogle } from "@/lib/auth/auth-client";
import { useTranslation } from "@/lib/i18n/use-locale";
import { safeRedirectPath } from "@/lib/auth/redirects";

// =============================================================================
// BUILDCORE SOLUTIONS — Login Page
//
// Client Component (form state). Mirrors /register visual conventions.
//
// Behavior:
//   - Validates via File 119 (LoginSchema) — executed inside signIn().
//   - Calls File 120's signIn() — never touches Supabase directly.
//   - On success, redirects to `next` query param (validated) or "/".
//   - Show/hide password toggle is purely local UX — never affects
//     what is submitted to Supabase.
//
// Security:
//   - No role logic. No permission logic. Successful login ≠ authorized.
//   - `next` parameter is validated as an origin-relative path
//     (rejects open-redirect attempts like "//evil.com").
//   - Passwords are never logged, never stored, never echoed in errors.
//
// Palette: white / black / blue / grey-light / grey-medium / green / amber.
// No purple. No gradients. No glassmorphism.
// =============================================================================

type FormState =
  | { kind: "idle" }
  | { kind: "submitting" }
  | { kind: "error"; message: string; fieldErrors: Record<string, string[]> };

/**
 * Rejects unsafe redirect destinations. Matches the rules in File 121's
 * auth callback handler:
 *   - Must be origin-relative (starts with "/").
 *   - Cannot start with "//" (protocol-relative).
 *   - Cannot contain backslashes (browser normalization risk).
 *   - Cannot contain control characters (header injection).
 */
function LoginPageContent() {
  const { locale, t } = useTranslation();
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextParam = searchParams.get("next");
  const rawDestination = safeRedirectPath(nextParam) ?? "/";
  const destination =
    rawDestination === "/" || /^\/(?:en|sw|fr|ar|pt|es)(?:\/|$)/.test(rawDestination)
      ? rawDestination
      : `/${locale}${rawDestination}`;

  const [state, setState] = React.useState<FormState>({ kind: "idle" });
  const [values, setValues] = React.useState({
    email: "",
    password: "",
  });
  const [showPassword, setShowPassword] = React.useState(false);

  const updateField = <K extends keyof typeof values>(
    key: K,
    value: (typeof values)[K]
  ) => {
    setValues((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (state.kind === "submitting") return;
    setState({ kind: "submitting" });

    const result = await signIn(values);

    if (result.success) {
      if (nextParam) {
        router.push(destination);
      } else {
        try {
          const response = await fetch("/api/auth/workspace", { cache: "no-store" });
          const payload = await response.json() as {
            ok?: boolean;
            code?: string;
            data?: { destination?: string };
          };
          if (payload.data?.destination && (response.ok || payload.code === "account_restricted" || payload.code === "account_setup_required")) {
            router.push(payload.data.destination);
          } else {
            const message = payload.code === "workspace_unavailable"
              ? "Your account is signed in, but workspace details are temporarily unavailable. Contact support if this continues."
              : payload.code === "unauthenticated"
                ? "Your session could not be established. Please sign in again."
                : "We could not resolve your workspace. Contact support for help.";
            setState({ kind: "error", message, fieldErrors: {} });
            return;
          }
        } catch {
          setState({
            kind: "error",
            message: "Your account is signed in, but workspace details could not be loaded. Please try again later or contact support.",
            fieldErrors: {},
          });
          return;
        }
      }
      router.refresh();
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

  const fieldError = (name: string) =>
    state.kind === "error" ? state.fieldErrors[name]?.[0] : undefined;

  const isSubmitting = state.kind === "submitting";

  return (
    <main className="flex min-h-screen items-center justify-center bg-white px-4 py-12">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-grey-medium">
            BuildCore Solutions
          </p>
          <h1 className="mt-2 text-[24px] font-semibold text-black">
            {t("authentication.login")}
          </h1>
          <p className="mt-2 text-[14px] text-grey-medium">
            {t("authentication.welcomeBack")}
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          noValidate
          className="rounded-[6px] border border-[#E4E7EC] bg-white p-6"
        >
          {/* Form-level error (non-field) */}
          {state.kind === "error" && !Object.keys(state.fieldErrors).length && (
            <div
              role="alert"
              className="mb-5 rounded-[4px] border border-[#E6A23C]/30 bg-[#E6A23C]/5 px-3 py-2 text-[13px] text-black"
            >
              {state.message}
            </div>
          )}

          <div className="space-y-4">
            {/* Email */}
            <div>
              <label
                htmlFor="email"
                className="block text-[13px] font-medium text-black"
              >
                {t("authentication.emailAddress")}
              </label>
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                value={values.email}
                onChange={(e) => updateField("email", e.target.value)}
                disabled={isSubmitting}
                aria-invalid={fieldError("email") ? "true" : undefined}
                aria-describedby={
                  fieldError("email") ? "email-desc" : undefined
                }
                className="mt-1.5 h-10 w-full rounded-[4px] border border-[#C9CDD3] bg-white px-3 text-[14px] text-black placeholder:text-grey-medium transition-colors duration-150 focus:border-blue focus:outline-none focus:ring-2 focus:ring-blue focus:ring-offset-1 disabled:cursor-not-allowed disabled:bg-grey-light disabled:text-grey-medium/60 motion-reduce:transition-none"
              />
              {fieldError("email") && (
                <p
                  id="email-desc"
                  className="mt-1 text-[12px] text-black"
                  role="alert"
                >
                  {fieldError("email")}
                </p>
              )}
            </div>

            {/* Password with show/hide toggle */}
            <div>
              <label
                htmlFor="password"
                className="block text-[13px] font-medium text-black"
              >
                {t("authentication.password")}
              </label>
              <div className="relative mt-1.5">
                <input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  value={values.password}
                  onChange={(e) => updateField("password", e.target.value)}
                  disabled={isSubmitting}
                  aria-invalid={fieldError("password") ? "true" : undefined}
                  aria-describedby={
                    fieldError("password") ? "password-desc" : undefined
                  }
                  className="h-10 w-full rounded-[4px] border border-[#C9CDD3] bg-white pl-3 pr-16 text-[14px] text-black transition-colors duration-150 focus:border-blue focus:outline-none focus:ring-2 focus:ring-blue focus:ring-offset-1 disabled:cursor-not-allowed disabled:bg-grey-light disabled:text-grey-medium/60 motion-reduce:transition-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  disabled={isSubmitting}
                  aria-label={showPassword ? t("authentication.hidePassword") : t("authentication.showPassword")}
                  aria-pressed={showPassword}
                  tabIndex={-1}
                  className="absolute inset-y-0 right-2 my-auto flex h-7 items-center rounded-[3px] px-2 text-[12px] font-medium text-grey-medium transition-colors duration-150 hover:text-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none"
                >
                  {showPassword ? t("authentication.hide") : t("authentication.show")}
                </button>
              </div>
              {fieldError("password") && (
                <p
                  id="password-desc"
                  className="mt-1 text-[12px] text-black"
                  role="alert"
                >
                  {fieldError("password")}
                </p>
              )}
            </div>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="mt-6 inline-flex h-10 w-full items-center justify-center rounded-[4px] bg-blue px-4 text-[14px] font-medium text-white transition-colors duration-150 hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none"
          >
            {isSubmitting ? t("authentication.loggingIn") : t("authentication.login")}
          </button>
        </form>

        <button
          type="button"
          onClick={async () => {
            setState({ kind: "submitting" });
            const result = await signInWithGoogle(destination);
            if (!result.success) {
              setState({ kind: "error", message: result.message, fieldErrors: {} });
            }
          }}
          disabled={isSubmitting}
          className="mt-4 inline-flex h-11 w-full items-center justify-center gap-3 rounded-[4px] border border-[#C9CDD3] bg-white px-4 text-[14px] font-medium text-[#171717] transition-colors hover:bg-[#F2F4F7] disabled:cursor-not-allowed disabled:opacity-60"
        >
          <span aria-hidden="true" className="text-base font-bold text-[#4285F4]">G</span>
          Continue with Google
        </button>

        <p className="mt-6 text-center text-[13px] text-grey-medium">
          {t("authentication.noAccount")}{" "}
          <Link
            href="/register"
            className="font-medium text-blue underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue rounded-sm"
          >
            {t("authentication.createAccount")}
          </Link>
        </p>
      </div>
    </main>
  );
}

export default function LoginPage() {
  const { t } = useTranslation();
  return (
    <React.Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-white">
          <p className="text-[14px] text-grey-medium">{t("common.loading")}</p>
        </main>
      }
    >
      <LoginPageContent />
    </React.Suspense>
  );
}