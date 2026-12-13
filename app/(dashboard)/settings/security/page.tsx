"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { updatePassword, signOut } from "@/lib/auth/auth-client";
import { createClient } from "@/lib/supabase/client";
import { PasswordResetSchema } from "@/lib/validations/auth";

// =============================================================================
// BUILDCORE SOLUTIONS — Security Settings
//
// Client Component. Provides:
//   - Password change form (calls File 120's updatePassword via Supabase)
//   - Account protection status (email, email verification, session age)
//   - Sign out button (real — uses File 120's signOut)
//   - Link to account recovery (/forgot-password — File 124)
//   - Security guidance (static text)
//
// HONESTY CONTRACT:
//   * Active Sessions section: NOT implemented. Supabase's client SDK
//     cannot list sessions. Would require admin API + server action.
//     We show a factual message + a real sign-out button instead.
//   * Email verification status: fetched directly via supabase.auth.getUser()
//     on the client. No API endpoint needed.
//   * Password change: calls real Supabase API. On misconfiguration, shows
//     a real error, never a fake success.
//
// BLOCKERS (reported; not fixed here — scope):
//   * BC-AUTH-04 — Active sessions require admin API (not implemented)
//   * BC-AUTH-03 — Email verification is surfaced via direct client call,
//     not via a dedicated endpoint (functional, not ideal architecture)
//   * BC-AUTH-01 — Password update implemented, not runtime-tested
//   * BC-UI-01 — Dashboard layout protection is implemented; password and
//     email-state operations may still require live authentication verification.
//
// Palette: white / black / blue / grey-light / grey-medium / green / amber.
// No purple. No gradients. No glassmorphism.
// =============================================================================

// ---- Types ----

interface AuthUserInfo {
  id: string;
  email: string | null;
  emailConfirmed: boolean;
  emailConfirmedAt: string | null;
  lastSignInAt: string | null;
  createdAt: string;
}

type PageState =
  | { kind: "loading" }
  | { kind: "loaded"; user: AuthUserInfo }
  | { kind: "unauthenticated" }
  | { kind: "error"; message: string };

type PasswordFormState =
  | { kind: "idle" }
  | { kind: "submitting" }
  | { kind: "success" }
  | { kind: "error"; message: string; fieldErrors: Record<string, string[]> };

type SignOutState =
  | { kind: "idle" }
  | { kind: "signing-out" }
  | { kind: "error"; message: string };

export default function SecuritySettingsPage() {
  const router = useRouter();
  const [state, setState] = React.useState<PageState>({ kind: "loading" });

  // ---- On mount: fetch current user info ----
  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const supabase = createClient();
        const { data, error } = await supabase.auth.getUser();

        if (cancelled) return;

        if (error || !data.user) {
          setState({ kind: "unauthenticated" });
          router.replace("/login?next=/settings/security");
          return;
        }

        const u = data.user;
        setState({
          kind: "loaded",
          user: {
            id: u.id,
            email: u.email ?? null,
            emailConfirmed: Boolean(u.email_confirmed_at),
            emailConfirmedAt: u.email_confirmed_at ?? null,
            lastSignInAt: u.last_sign_in_at ?? null,
            createdAt: u.created_at,
          },
        });
      } catch {
        if (!cancelled) {
          setState({
            kind: "error",
            message: "Could not load your security settings.",
          });
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [router]);

  // ---- Loading ----
  if (state.kind === "loading") {
    return (
      <main className="mx-auto max-w-3xl px-4 py-10">
        <div className="mb-8">
          <h1 className="text-[24px] font-semibold text-black">
            Security settings
          </h1>
          <p className="mt-1 text-[14px] text-grey-medium">
            Loading your account information…
          </p>
        </div>
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-10 animate-pulse rounded-[4px] bg-grey-light motion-reduce:animate-none"
            />
          ))}
        </div>
      </main>
    );
  }

  // ---- Error ----
  if (state.kind === "error") {
    return (
      <main className="mx-auto max-w-3xl px-4 py-10">
        <div className="mb-8">
          <h1 className="text-[24px] font-semibold text-black">
            Security settings
          </h1>
        </div>
        <div
          role="alert"
          className="rounded-[6px] border border-[#E6A23C]/30 bg-[#E6A23C]/5 p-6"
        >
          <p className="text-[14px] font-medium text-black">{state.message}</p>
        </div>
      </main>
    );
  }

  // ---- Unauthenticated ----
  if (state.kind === "unauthenticated") {
    return (
      <main className="mx-auto max-w-3xl px-4 py-10">
        <p className="text-[14px] text-grey-medium">Redirecting to login…</p>
      </main>
    );
  }

  // ---- Loaded ----
  const { user } = state;

  return (
    <main className="mx-auto max-w-3xl px-4 py-10">
      <div className="mb-8">
        <h1 className="text-[24px] font-semibold text-black">
          Security settings
        </h1>
        <p className="mt-1 text-[14px] text-grey-medium">
          Manage your account password and review your account security.
        </p>
      </div>

      {/* ============================================================ */}
      {/* A. Password Management                                        */}
      {/* ============================================================ */}
      <section className="mb-6">
        <h2 className="mb-3 px-1 text-[15px] font-semibold text-black">
          Change password
        </h2>
        <PasswordChangeForm />
      </section>

      {/* ============================================================ */}
      {/* B. Account Protection                                         */}
      {/* ============================================================ */}
      <Section title="Account protection">
        <div className="space-y-3">
          <InfoRow label="Email address" value={user.email ?? "Not set"} />
          <InfoRow
            label="Email verification"
            value={
              user.emailConfirmed ? (
                <span className="inline-flex items-center gap-1 text-[#16A36A]">
                  <CheckIcon />
                  Verified
                </span>
              ) : (
                <span className="text-[#E6A23C]">
                  Not verified
                </span>
              )
            }
          />
          {user.lastSignInAt && (
            <InfoRow
              label="Last sign-in"
              value={formatDate(user.lastSignInAt)}
            />
          )}
          <InfoRow
            label="Account created"
            value={formatDate(user.createdAt)}
          />
        </div>

        {!user.emailConfirmed && (
          <div className="mt-3 rounded-[4px] border border-[#E6A23C]/30 bg-[#E6A23C]/5 px-3 py-2 text-[13px] text-black">
            Your email address is not yet verified. Check your inbox for the
            confirmation link.
          </div>
        )}
      </Section>

      {/* ============================================================ */}
      {/* C. Active Sessions (truthful — not implemented)               */}
      {/* ============================================================ */}
      <Section title="Active sessions">
        <p className="text-[13px] leading-relaxed text-grey-medium">
          Session management across devices is not yet available in
          BuildCore. You can sign out of this device below.
        </p>
        <SignOutButton />
      </Section>

      {/* ============================================================ */}
      {/* D. Account Recovery                                           */}
      {/* ============================================================ */}
      <Section title="Account recovery">
        <p className="text-[13px] leading-relaxed text-grey-medium">
          Forgotten your password? You can request a reset link.
        </p>
        <Link
          href="/forgot-password"
          className="mt-3 inline-flex h-9 items-center justify-center rounded-[4px] border border-[#E4E7EC] bg-white px-3 text-[13px] font-medium text-black transition-colors duration-150 hover:bg-grey-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue focus-visible:ring-offset-2 motion-reduce:transition-none"
        >
          Reset password via email
        </Link>
      </Section>

      {/* ============================================================ */}
      {/* E. Security Guidance                                          */}
      {/* ============================================================ */}
      <Section title="Security guidance">
        <ul className="space-y-2 text-[13px] leading-relaxed text-grey-medium">
          <li className="flex gap-2">
            <span aria-hidden="true" className="text-black">•</span>
            Use a strong, unique password for BuildCore — never reuse a
            password from another site.
          </li>
          <li className="flex gap-2">
            <span aria-hidden="true" className="text-black">•</span>
            Keep your account recovery email address current so you can
            regain access if needed.
          </li>
          <li className="flex gap-2">
            <span aria-hidden="true" className="text-black">•</span>
            Do not share your password with anyone. BuildCore will never ask
            you for your password by email or phone.
          </li>
          <li className="flex gap-2">
            <span aria-hidden="true" className="text-black">•</span>
            If you notice unusual activity on your account, change your
            password immediately and contact support.
          </li>
        </ul>
      </Section>

      <p className="mt-10 text-[13px] text-grey-medium">
        <Link
          href="/settings"
          className="font-medium text-blue underline-offset-2 hover:underline"
        >
          Back to settings
        </Link>
      </p>
    </main>
  );
}

// -----------------------------------------------------------------------------
// Password Change Form
// -----------------------------------------------------------------------------
// Uses updatePassword() from File 120, which internally calls Supabase's
// auth.updateUser({ password }). Requires an active session — this page's
// mount check already established one.
//
// Note: Supabase's updateUser does NOT require the current password when
// a valid session exists. This is a session-based change, not a
// re-authentication change. For higher security, a re-auth flow would be
// added as a future enhancement.

function PasswordChangeForm() {
  const [values, setValues] = React.useState({
    password: "",
    confirmPassword: "",
  });
  const [showPassword, setShowPassword] = React.useState(false);
  const [state, setState] = React.useState<PasswordFormState>({
    kind: "idle",
  });

  const busy = state.kind === "submitting";

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (busy) return;
    setState({ kind: "submitting" });

    // Client-side pre-check — mirrors Zod schema server-side.
    // PasswordResetSchema is authoritative; this is UX.
    const parsed = PasswordResetSchema.safeParse(values);
    if (!parsed.success) {
      const fieldErrors: Record<string, string[]> = {};
      const flat = parsed.error.flatten().fieldErrors;
      for (const [key, value] of Object.entries(flat)) {
        if (value && value.length > 0) fieldErrors[key] = value;
      }
      setState({
        kind: "error",
        message: "Please check the form for errors.",
        fieldErrors,
      });
      return;
    }

    const result = await updatePassword({
      password: values.password,
      confirmPassword: values.confirmPassword,
    });

    if (result.success) {
      setValues({ password: "", confirmPassword: "" });
      setState({ kind: "success" });
      setTimeout(() => {
        setState((s) =>
          s.kind === "success" ? { kind: "idle" } : s
        );
      }, 3000);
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

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="rounded-[6px] border border-[#E4E7EC] bg-white p-5"
    >
      {state.kind === "error" &&
        !Object.keys(state.fieldErrors).length && (
          <div
            role="alert"
            className="mb-4 rounded-[4px] border border-[#E6A23C]/30 bg-[#E6A23C]/5 px-3 py-2 text-[13px] text-black"
          >
            {state.message}
          </div>
        )}

      {state.kind === "success" && (
        <div
          role="status"
          className="mb-4 rounded-[4px] border border-[#16A36A]/30 bg-[#16A36A]/5 px-3 py-2 text-[13px] text-black"
        >
          Your password has been updated.
        </div>
      )}

      <div className="space-y-4">
        <PasswordField
          id="password"
          label="New password"
          value={values.password}
          onChange={(v) =>
            setValues((prev) => ({ ...prev, password: v }))
          }
          show={showPassword}
          onToggleShow={() => setShowPassword((v) => !v)}
          error={fieldError("password")}
          hint="At least 8 characters."
          disabled={busy}
        />
        <PasswordField
          id="confirmPassword"
          label="Confirm new password"
          value={values.confirmPassword}
          onChange={(v) =>
            setValues((prev) => ({ ...prev, confirmPassword: v }))
          }
          show={showPassword}
          onToggleShow={() => setShowPassword((v) => !v)}
          error={fieldError("confirmPassword")}
          disabled={busy}
        />
      </div>

      <div className="mt-4 flex justify-end">
        <button
          type="submit"
          disabled={busy}
          className="inline-flex h-10 items-center justify-center rounded-[4px] bg-blue px-4 text-[14px] font-medium text-white transition-colors duration-150 hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none"
        >
          {busy ? "Updating…" : "Update password"}
        </button>
      </div>
    </form>
  );
}

// -----------------------------------------------------------------------------
// Sign Out Button
// -----------------------------------------------------------------------------

function SignOutButton() {
  const router = useRouter();
  const [state, setState] = React.useState<SignOutState>({ kind: "idle" });

  const handleSignOut = async () => {
    if (state.kind === "signing-out") return;
    setState({ kind: "signing-out" });

    const result = await signOut();

    if (result.success) {
      router.push("/login");
      router.refresh();
      return;
    }

    setState({
      kind: "error",
      message: result.message,
    });
  };

  return (
    <div className="mt-3">
      <button
        type="button"
        onClick={handleSignOut}
        disabled={state.kind === "signing-out"}
        className="inline-flex h-9 items-center justify-center rounded-[4px] border border-[#E4E7EC] bg-white px-3 text-[13px] font-medium text-black transition-colors duration-150 hover:bg-grey-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none"
      >
        {state.kind === "signing-out" ? "Signing out…" : "Sign out of this device"}
      </button>
      {state.kind === "error" && (
        <p role="alert" className="mt-2 text-[12px] text-black">
          {state.message}
        </p>
      )}
    </div>
  );
}

// -----------------------------------------------------------------------------
// Local helpers
// -----------------------------------------------------------------------------

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="mb-6 rounded-[6px] border border-[#E4E7EC] bg-white p-5">
      <h2 className="mb-4 text-[15px] font-semibold text-black">{title}</h2>
      <div>{children}</div>
    </section>
  );
}

function InfoRow({
  label,
  value,
}: {
  label: string;
  value: React.ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-4">
      <p className="text-[13px] text-grey-medium">{label}</p>
      <p className="text-right text-[13px] font-medium text-black">{value}</p>
    </div>
  );
}

function PasswordField({
  id,
  label,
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
          autoComplete="new-password"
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

function CheckIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-3.5 w-3.5"
      aria-hidden="true"
    >
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}

// -----------------------------------------------------------------------------
// Date formatting
// -----------------------------------------------------------------------------

function formatDate(iso: string): string {
  try {
    const d = new Date(iso);
    return new Intl.DateTimeFormat("en-KE", {
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(d);
  } catch {
    return iso;
  }
}