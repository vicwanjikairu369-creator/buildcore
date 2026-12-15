"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ProfileVisibilitySettings } from "@/components/profiles/ProfileVisibilitySettings";
import type {
  UserProfile,
  ProfileVisibility,
} from "@/lib/profiles/profile-types";

// =============================================================================
// BUILDCORE SOLUTIONS — Privacy Settings
//
// Client Component. Provides:
//   A. Profile Visibility  — Reuses ProfileVisibilitySettings (File 141)
//   B. Personal Information — Link to /settings/profile
//   C. Data & Privacy       — Marked "Planned" (no fake controls)
//   D. Privacy Information  — Inline text + factual disclosure
//
// HONESTY CONTRACT:
//   * Profile Visibility reuses the same component as /settings/profile.
//     Both entry points write to the same field via PATCH /api/profile.
//     No duplicate control — same Zod validation, same RLS enforcement.
//   * Data export / account deletion / consent management are explicitly
//     marked "Planned" — no fake buttons, no fake flows.
//   * Privacy explanation text is factual. Does not claim regulatory
//     compliance. Does not link to /privacy unless that route exists.
//
// BLOCKERS (reported; not fixed here — scope):
//   * BC-PROFILE-04 — Visibility enforcement blocked by missing
//     `profiles_select_public` RLS policy. Disclosed via component caveats.
//   * BC-PRIVACY-03 — No data export / account deletion endpoints exist.
//   * BC-DB-02 — `profiles_select_public` policy missing.
//   * BC-UI-01 — Dashboard layout protection is now implemented; remaining
//     blockers concern profile visibility RLS and data-management flows.
//   * Duplication note — ProfileVisibilitySettings is also on
//     /settings/profile. Single removal deferred to File 151.
//
// Palette: white / black / blue / grey-light / grey-medium / green / amber.
// No purple. No gradients. No glassmorphism.
// =============================================================================

// ---- Types ----

type ApiResponse<T> =
  | { ok: true; data: T }
  | {
      ok: false;
      error: {
        code: string;
        message: string;
        fieldErrors?: Record<string, string[]>;
      };
    };

type LoadState =
  | { kind: "loading" }
  | { kind: "loaded"; profile: UserProfile }
  | { kind: "error"; message: string }
  | { kind: "unauthenticated" };

export default function PrivacySettingsPage() {
  const router = useRouter();
  const [state, setState] = React.useState<LoadState>({ kind: "loading" });

  // ---- On mount: fetch profile for visibility control ----
  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/profile", {
          method: "GET",
          headers: { Accept: "application/json" },
        });
        if (cancelled) return;

        if (res.status === 401) {
          setState({ kind: "unauthenticated" });
          router.replace("/login?next=/settings/privacy");
          return;
        }

        const json = (await res.json()) as ApiResponse<UserProfile>;
        if (!json.ok) {
          setState({ kind: "error", message: json.error.message });
          return;
        }

        setState({ kind: "loaded", profile: json.data });
      } catch {
        if (!cancelled) {
          setState({
            kind: "error",
            message: "Could not load your privacy settings. Please try again.",
          });
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [router]);

  // ---- Visibility save handler (mirrors File 145) ----
  const handleSaveVisibility = async (
    value: ProfileVisibility
  ): Promise<{ ok: true } | { ok: false; message: string }> => {
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({ profileVisibility: value }),
      });

      if (res.status === 401) {
        router.replace("/login?next=/settings/privacy");
        return { ok: false, message: "Your session has expired." };
      }

      const json = (await res.json()) as ApiResponse<UserProfile>;
      if (!json.ok) {
        return { ok: false, message: json.error.message };
      }

      setState({ kind: "loaded", profile: json.data });
      return { ok: true };
    } catch {
      return {
        ok: false,
        message: "Could not save your preference. Check your connection.",
      };
    }
  };

  // ---- Loading ----
  if (state.kind === "loading") {
    return (
      <main className="mx-auto max-w-3xl px-4 py-10">
        <div className="mb-8">
          <h1 className="text-[24px] font-semibold text-black">
            Privacy settings
          </h1>
          <p className="mt-1 text-[14px] text-grey-medium">
            Loading your privacy preferences…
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
            Privacy settings
          </h1>
        </div>
        <div
          role="alert"
          className="rounded-[6px] border border-[#E6A23C]/30 bg-[#E6A23C]/5 p-6"
        >
          <p className="text-[14px] font-medium text-black">{state.message}</p>
          <p className="mt-2 text-[13px] text-grey-medium">
            Please refresh the page to try again.
          </p>
        </div>
      </main>
    );
  }

  // ---- Unauthenticated (redirect in flight) ----
  if (state.kind === "unauthenticated") {
    return (
      <main className="mx-auto max-w-3xl px-4 py-10">
        <p className="text-[14px] text-grey-medium">Redirecting to login…</p>
      </main>
    );
  }

  // ---- Loaded ----
  const { profile } = state;

  return (
    <main className="mx-auto max-w-3xl px-4 py-10">
      <div className="mb-8">
        <h1 className="text-[24px] font-semibold text-black">
          Privacy settings
        </h1>
        <p className="mt-1 text-[14px] text-grey-medium">
          Review and control who can see your profile.
        </p>
      </div>

      {/* ============================================================ */}
      {/* A. Profile Visibility                                         */}
      {/* ============================================================ */}
      <div className="mb-6">
        <ProfileVisibilitySettings
          currentValue={profile.profileVisibility}
          onSave={handleSaveVisibility}
        />
      </div>

      {/* ============================================================ */}
      {/* B. Personal Information                                       */}
      {/* ============================================================ */}
      <Section title="Personal information">
        <p className="text-[13px] leading-relaxed text-grey-medium">
          Your personal information is stored in your profile and used to
          help others recognise you across BuildCore.
        </p>
        <div className="mt-3">
          <Link
            href="/settings/profile"
            className="inline-flex h-9 items-center justify-center rounded-[4px] border border-[#E4E7EC] bg-white px-3 text-[13px] font-medium text-black transition-colors duration-150 hover:bg-grey-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue focus-visible:ring-offset-2 motion-reduce:transition-none"
          >
            Manage your profile information
          </Link>
        </div>
      </Section>

      {/* ============================================================ */}
      {/* C. Data & Privacy Preferences                                 */}
      {/* ============================================================ */}
      <Section title="Data & privacy preferences">
        <div className="space-y-3">
          <div className="rounded-[4px] border border-[#E4E7EC] p-3">
            <p className="text-[13px] font-medium text-black">Cookie preferences</p>
            <p className="mt-1 text-[12px] leading-relaxed text-[#65676B]">
              Manage necessary and optional cookie categories. Optional analytics and marketing categories are not enabled.
            </p>
            <button
              type="button"
              onClick={() => window.dispatchEvent(new Event("buildcore-open-cookie-preferences"))}
              className="mt-3 h-9 rounded-[4px] border border-[#C9CDD3] px-3 text-[13px] font-medium text-[#171717]"
            >
              Open cookie preferences
            </button>
          </div>
          <PlannedItem
            title="Download my data"
            description="Export a copy of your profile, account information, and communication history. This feature is not yet available."
          />
          <PlannedItem
            title="Delete my account"
            description="Permanently delete your BuildCore account and all associated data. Account deletion is not yet available."
          />
          <PlannedItem
            title="Communication preferences"
            description="Control which emails and notifications you receive. Notification preferences are not yet available."
          />
        </div>
      </Section>

      {/* ============================================================ */}
      {/* D. Privacy information                                        */}
      {/* ============================================================ */}
      <Section title="How BuildCore handles your information">
        <div className="space-y-3 text-[13px] leading-relaxed text-grey-medium">
          <p>
            BuildCore collects the information you provide in your profile
            (such as your name, photo, and bio) and uses it to help other
            users recognise you and interact with you across the platform.
          </p>
          <p>
            Your email address and phone number are treated as private
            account information. They are never shared with other users,
            regardless of your profile visibility setting.
          </p>
          <p>
            Your profile visibility setting controls whether other users
            can view your public profile information. It does not affect
            your account information, which remains private at all times.
          </p>
          <p>
            To ask a question about how your information is handled, contact
            our support team through the{" "}
            <Link
              href="/settings"
              className="font-medium text-blue underline-offset-2 hover:underline"
            >
              settings home page
            </Link>
            .
          </p>
        </div>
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

function PlannedItem({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div
      aria-disabled="true"
      className="rounded-[4px] border border-dashed border-[#E4E7EC] bg-white p-3 opacity-70"
    >
      <div className="flex items-center gap-2">
        <p className="text-[13px] font-medium text-black">{title}</p>
        <span className="inline-flex items-center rounded-full bg-grey-light px-2 py-0.5 text-[11px] font-medium text-grey-medium">
          Planned
        </span>
      </div>
      <p className="mt-1 text-[12px] leading-relaxed text-grey-medium">
        {description}
      </p>
    </div>
  );
}