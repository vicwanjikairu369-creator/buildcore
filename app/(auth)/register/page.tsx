"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signInWithGoogle, signUp } from "@/lib/auth/auth-client";
import type { RegisterInput } from "@/lib/validations/auth";

// =============================================================================
// BUILDCORE SOLUTIONS — Registration Page
//
// Client Component because the entire page is interactive form state.
// This is a deliberate scope-respecting choice — see File 122 report.
//
// Behavior:
//   - Validates via File 119 (RegisterSchema) — executed inside signUp().
//   - Calls File 120's signUp() — never touches Supabase directly.
//   - On success with email confirmation: shows "check your email" state.
//   - On success without confirmation: routes the user to the selected onboarding flow.
//   - Never assigns roles. Never trusts client-side role input.
//
// Palette: white / black / blue / grey-light / grey-medium / green / amber.
// No purple. No gradients. No glassmorphism.
// =============================================================================

type FormState =
  | { kind: "idle" }
  | { kind: "submitting" }
  | { kind: "awaiting-email"; email: string }
  | { kind: "error"; message: string; fieldErrors: Record<string, string[]> };

export default function RegisterPage() {
  const router = useRouter();
  const [state, setState] = React.useState<FormState>({ kind: "idle" });
  const [values, setValues] = React.useState({
    fullName: "",
    email: "",
    password: "",
    confirmPassword: "",
    acceptTerms: false,
    accountPurpose: "customer" as "customer" | "professional" | "exploring",
  });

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

    const input: RegisterInput = {
      fullName: values.fullName,
      email: values.email,
      password: values.password,
      confirmPassword: values.confirmPassword,
      acceptTerms: values.acceptTerms as true,
      accountPurpose: values.accountPurpose,
    };

    const result = await signUp(input);

    if (result.success) {
      if (result.message && result.message.includes("check your email")) {
        setState({ kind: "awaiting-email", email: values.email });
        return;
      }
      // Email confirmation disabled — user is authenticated immediately.
      router.push(
        values.accountPurpose === "professional"
          ? "/onboarding/professional"
          : "/onboarding/customer"
      );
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

  // ---- Awaiting email confirmation state ----
  if (state.kind === "awaiting-email") {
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
              We&apos;ve sent a confirmation link to{" "}
              <span className="font-medium">{state.email}</span>.
            </p>
            <p className="mt-3 text-[13px] leading-relaxed text-grey-medium">
              Click the link in the email to confirm your account. If you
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
            Create your account
          </h1>
          <p className="mt-2 text-[14px] text-grey-medium">
            One ecosystem. Multiple industries. Connected expertise.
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
            {/* Full name */}
            <FormField
              id="fullName"
              label="Full name"
              type="text"
              autoComplete="name"
              value={values.fullName}
              onChange={(v) => updateField("fullName", v)}
              error={fieldError("fullName")}
              disabled={isSubmitting}
            />

            {/* Email */}
            <FormField
              id="email"
              label="Email"
              type="email"
              autoComplete="email"
              value={values.email}
              onChange={(v) => updateField("email", v)}
              error={fieldError("email")}
              disabled={isSubmitting}
            />

            {/* Password */}
            <FormField
              id="password"
              label="Password"
              type="password"
              autoComplete="new-password"
              value={values.password}
              onChange={(v) => updateField("password", v)}
              error={fieldError("password")}
              hint="At least 8 characters."
              disabled={isSubmitting}
            />

            {/* Confirm password */}
            <FormField
              id="confirmPassword"
              label="Confirm password"
              type="password"
              autoComplete="new-password"
              value={values.confirmPassword}
              onChange={(v) => updateField("confirmPassword", v)}
              error={fieldError("confirmPassword")}
              disabled={isSubmitting}
            />

            <fieldset>
              <legend className="text-[13px] font-medium text-black">What do you want to do first?</legend>
              <div className="mt-2 grid gap-2 sm:grid-cols-3">
                {([
                  ["customer", "Find services"],
                  ["professional", "Provide services"],
                  ["exploring", "Explore BuildCore"],
                ] as const).map(([value, label]) => (
                  <label key={value} className="flex min-h-11 items-center gap-2 rounded-[4px] border border-[#C9CDD3] px-3 text-[13px] text-[#171717]">
                    <input
                      type="radio"
                      name="accountPurpose"
                      value={value}
                      checked={values.accountPurpose === value}
                      onChange={() => updateField("accountPurpose", value)}
                      disabled={isSubmitting}
                    />
                    {label}
                  </label>
                ))}
              </div>
            </fieldset>

            {/* Terms */}
            <div>
              <label className="flex items-start gap-2 text-[13px] text-black">
                <input
                  type="checkbox"
                  checked={values.acceptTerms}
                  onChange={(e) =>
                    updateField("acceptTerms", e.target.checked)
                  }
                  disabled={isSubmitting}
                  className="mt-0.5 h-4 w-4 rounded-[3px] border-[#C9CDD3] text-blue focus:ring-2 focus:ring-blue focus:ring-offset-1 disabled:cursor-not-allowed"
                />
                <span>
                  I agree to the{" "}
                  <Link
                    href="/terms"
                    className="font-medium text-blue underline-offset-2 hover:underline"
                  >
                    Terms of Service
                  </Link>{" "}
                  and{" "}
                  <Link
                    href="/privacy"
                    className="font-medium text-blue underline-offset-2 hover:underline"
                  >
                    Privacy Policy
                  </Link>
                  .
                </span>
              </label>
              {fieldError("acceptTerms") && (
                <p className="mt-1 text-[12px] text-black" role="alert">
                  {fieldError("acceptTerms")}
                </p>
              )}
            </div>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="mt-6 inline-flex h-10 w-full items-center justify-center rounded-[4px] bg-blue px-4 text-[14px] font-medium text-white transition-colors duration-150 hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none"
          >
            {isSubmitting ? "Creating account…" : "Create account"}
          </button>
        </form>

        <button
          type="button"
          onClick={async () => {
            setState({ kind: "submitting" });
            const result = await signInWithGoogle(
              values.accountPurpose === "professional"
                ? "/onboarding/professional"
                : "/onboarding/customer"
            );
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
          Already have an account?{" "}
          <Link
            href="/login"
            className="font-medium text-blue underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue rounded-sm"
          >
            Log in
          </Link>
        </p>
      </div>
    </main>
  );
}

// -----------------------------------------------------------------------------
// FormField — small reusable input wrapper (kept inline, does not require
// a separate UI component file because it is only used here).
// -----------------------------------------------------------------------------

function FormField({
  id,
  label,
  type,
  autoComplete,
  value,
  onChange,
  error,
  hint,
  disabled,
}: {
  id: string;
  label: string;
  type: string;
  autoComplete: string;
  value: string;
  onChange: (value: string) => void;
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
      <input
        id={id}
        name={id}
        type={type}
        autoComplete={autoComplete}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        aria-invalid={error ? "true" : undefined}
        aria-describedby={error || hint ? describedById : undefined}
        className="mt-1.5 h-10 w-full rounded-[4px] border border-[#C9CDD3] bg-white px-3 text-[14px] text-black placeholder:text-grey-medium transition-colors duration-150 focus:border-blue focus:outline-none focus:ring-2 focus:ring-blue focus:ring-offset-1 disabled:cursor-not-allowed disabled:bg-grey-light disabled:text-grey-medium/60 motion-reduce:transition-none"
      />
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