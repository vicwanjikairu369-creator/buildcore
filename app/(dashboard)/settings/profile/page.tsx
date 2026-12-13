"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AvatarUploader } from "@/components/profiles/AvatarUploader";
import { ProfileCompletionCard } from "@/components/profiles/ProfileCompletionCard";
import { ProfileForm } from "@/components/profiles/ProfileForm";
import { ProfilePreview } from "@/components/profiles/ProfilePreview";
import { ProfileVisibilitySettings } from "@/components/profiles/ProfileVisibilitySettings";
import type {
  UserProfile,
  PublicUserProfile,
  ProfileVisibility,
} from "@/lib/profiles/profile-types";

// =============================================================================
// BUILDCORE SOLUTIONS — Profile Settings Page
//
// Client Component. Fetches profile on mount, composes five reusable
// components into one settings experience.
//
// Sections:
//   A. Profile overview  — avatar + name + completion card
//   B. Profile photo     — AvatarUploader (upload/replace/remove)
//   C. Profile info      — ProfileForm (edit + save supported fields)
//   D. Visibility        — ProfileVisibilitySettings (own save flow)
//   E. Preview           — ProfilePreview (self-view, collapsed by default)
//
// State ownership:
//   * This page owns `load.profile` — the single source of truth.
//   * ProfileForm calls onSaved → page updates load.profile.
//   * AvatarUploader calls onAvatarChange → page updates load.profile.avatarUrl.
//   * ProfileVisibilitySettings calls onSave → page PATCHes + updates load.profile.
//   * ProfileCompletionCard + ProfilePreview re-render automatically when
//     load.profile changes.
//
// BLOCKERS (reported; not fixed here — scope):
//   * BC-UI-01 — Dashboard layout protection is implemented; remaining
//     profile and storage behavior still requires live Supabase verification.
//   * BC-PROFILE-04 — Public profile reads blocked by RLS. Visibility
//     setting stores correctly but has no cross-user effect until a
//     `profiles_select_public` policy is added. Disclosed by
//     ProfileVisibilitySettings' per-option caveat.
//   * BC-PROFILE-03 — `roles` not passed to ProfileCompletionCard. All
//     fields count for all users. Requires /api/auth/context.
//   * BC-STORAGE-02 — Signed URLs expire in 365 days. No refresh mechanism.
//   * BC-DB-01 — Migrations 0002/0003/0004 unverified as applied.
//
// Palette: white / black / blue / grey-light / grey-medium / green / amber.
// No purple. No gradients. No glassmorphism.
// =============================================================================

// ---- Local types ----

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
  | { kind: "unauthorized" };

// -----------------------------------------------------------------------------
// Build a PublicUserProfile from a UserProfile (explicit, no cast)
// -----------------------------------------------------------------------------
function toPublicProfile(profile: UserProfile): PublicUserProfile {
  return {
    id: profile.id,
    displayName: profile.displayName,
    username: profile.username,
    avatarUrl: profile.avatarUrl,
    bio: profile.bio,
    country: profile.country,
    city: profile.city,
    firstName: profile.firstName,
    lastName: profile.lastName,
    createdAt: profile.createdAt,
  };
}

// -----------------------------------------------------------------------------
// Visibility caption for the preview section
// -----------------------------------------------------------------------------
function visibilityCaption(v: ProfileVisibility): string {
  switch (v) {
    case "private":
      return "This is private. Only you can see this profile — change visibility to let others view it.";
    case "members":
      return "Signed-in BuildCore users can see this profile.";
    case "public":
      return "Anyone can see this profile.";
  }
}

export default function ProfileSettingsPage() {
  const router = useRouter();
  const [load, setLoad] = React.useState<LoadState>({ kind: "loading" });
  const [showPreview, setShowPreview] = React.useState(false);

  // ---- On mount: fetch profile ----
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
          setLoad({ kind: "unauthorized" });
          router.replace("/login?next=/settings/profile");
          return;
        }

        const json = (await res.json()) as ApiResponse<UserProfile>;
        if (!json.ok) {
          setLoad({ kind: "error", message: json.error.message });
          return;
        }

        setLoad({ kind: "loaded", profile: json.data });
      } catch {
        if (!cancelled) {
          setLoad({
            kind: "error",
            message: "Could not load your profile. Please try again.",
          });
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [router]);

  // ---- Handlers passed to child components ----

  /** AvatarUploader.onAvatarChange — targeted update, no refetch. */
  const handleAvatarChange = (newUrl: string | null) => {
    setLoad((prev) => {
      if (prev.kind !== "loaded") return prev;
      return {
        kind: "loaded",
        profile: { ...prev.profile, avatarUrl: newUrl },
      };
    });
  };

  /** ProfileForm.onSaved — receives the fresh profile from the server. */
  const handleProfileSaved = (updated: UserProfile) => {
    setLoad({ kind: "loaded", profile: updated });
  };

  /** ProfileVisibilitySettings.onSave — PATCHes only profileVisibility. */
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
        router.replace("/login?next=/settings/profile");
        return { ok: false, message: "Your session has expired." };
      }

      const json = (await res.json()) as ApiResponse<UserProfile>;
      if (!json.ok) {
        return { ok: false, message: json.error.message };
      }

      setLoad({ kind: "loaded", profile: json.data });
      return { ok: true };
    } catch {
      return {
        ok: false,
        message: "Could not save your preference. Check your connection.",
      };
    }
  };

  // ---- Loading ----
  if (load.kind === "loading") {
    return (
      <main className="mx-auto max-w-3xl px-4 py-10">
        <div className="mb-8">
          <h1 className="text-[24px] font-semibold text-black">
            Profile settings
          </h1>
          <p className="mt-1 text-[14px] text-grey-medium">
            Loading your profile…
          </p>
        </div>
        <div className="space-y-4">
          {[1, 2, 3, 4].map((i) => (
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
  if (load.kind === "error") {
    return (
      <main className="mx-auto max-w-3xl px-4 py-10">
        <div className="mb-8">
          <h1 className="text-[24px] font-semibold text-black">
            Profile settings
          </h1>
        </div>
        <div
          role="alert"
          className="rounded-[6px] border border-[#E6A23C]/30 bg-[#E6A23C]/5 p-6"
        >
          <p className="text-[14px] font-medium text-black">{load.message}</p>
          <p className="mt-2 text-[13px] text-grey-medium">
            Please refresh the page to try again.
          </p>
        </div>
      </main>
    );
  }

  // ---- Unauthorized (redirect in flight) ----
  if (load.kind === "unauthorized") {
    return (
      <main className="mx-auto max-w-3xl px-4 py-10">
        <p className="text-[14px] text-grey-medium">Redirecting to login…</p>
      </main>
    );
  }

  // ---- Loaded ----
  const profile = load.profile;
  const publicProfile = toPublicProfile(profile);

  return (
    <main className="mx-auto max-w-3xl px-4 py-10">
      <div className="mb-8">
        <h1 className="text-[24px] font-semibold text-black">Profile settings</h1>
        <p className="mt-1 text-[14px] text-grey-medium">
          Update how you appear across BuildCore.
        </p>
      </div>

      {/* ============================================================ */}
      {/* A. Profile overview                                           */}
      {/* ============================================================ */}
      <section className="mb-6 rounded-[6px] border border-[#E4E7EC] bg-white p-5">
        <div className="flex items-center gap-4">
          <OverviewAvatar url={profile.avatarUrl} name={profile.displayName} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[18px] font-semibold text-black">
              {profile.displayName || "Unnamed user"}
            </p>
            <p className="truncate text-[13px] text-grey-medium">
              {profile.username ? `@${profile.username}` : "No username set"}
            </p>
            {profile.bio && (
              <p className="mt-1 line-clamp-2 text-[13px] text-grey-medium">
                {profile.bio}
              </p>
            )}
          </div>
        </div>
      </section>

      {/* Completion card */}
      <div className="mb-6">
        <ProfileCompletionCard profile={profile} />
      </div>

      {/* ============================================================ */}
      {/* B. Profile photo                                              */}
      {/* ============================================================ */}
      <Section title="Profile photo">
        <AvatarUploader
          currentUrl={profile.avatarUrl}
          name={profile.displayName || "User"}
          onAvatarChange={handleAvatarChange}
        />
      </Section>

      {/* ============================================================ */}
      {/* C. Profile information                                        */}
      {/* ============================================================ */}
      <div className="mb-6">
        <h2 className="mb-3 px-1 text-[15px] font-semibold text-black">
          Profile information
        </h2>
        <ProfileForm profile={profile} onSaved={handleProfileSaved} />
      </div>

      {/* ============================================================ */}
      {/* D. Profile visibility                                         */}
      {/* ============================================================ */}
      <div className="mb-6">
        <ProfileVisibilitySettings
          currentValue={profile.profileVisibility}
          onSave={handleSaveVisibility}
        />
      </div>

      {/* ============================================================ */}
      {/* E. Preview                                                    */}
      {/* ============================================================ */}
      <section className="mb-6 rounded-[6px] border border-[#E4E7EC] bg-white p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-[15px] font-semibold text-black">
              Profile preview
            </h2>
            <p className="mt-1 text-[13px] text-grey-medium">
              {visibilityCaption(profile.profileVisibility)}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowPreview((v) => !v)}
            aria-expanded={showPreview}
            aria-controls="profile-preview-body"
            className="shrink-0 inline-flex h-9 items-center justify-center rounded-[4px] border border-[#E4E7EC] bg-white px-3 text-[13px] font-medium text-black transition-colors duration-150 hover:bg-grey-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue focus-visible:ring-offset-2 motion-reduce:transition-none"
          >
            {showPreview ? "Hide preview" : "Show preview"}
          </button>
        </div>

        {showPreview && (
          <div id="profile-preview-body" className="mt-4">
            <ProfilePreview profile={publicProfile} mode="preview" />
          </div>
        )}
      </section>

      <p className="text-[13px] text-grey-medium">
        Password and security settings are managed separately.{" "}
        <Link
          href="/settings/security"
          className="font-medium text-blue underline-offset-2 hover:underline"
        >
          Go to security settings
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
      <div className="space-y-4">{children}</div>
    </section>
  );
}

function OverviewAvatar({
  url,
  name,
}: {
  url: string | null;
  name: string;
}) {
  if (url) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={url}
        alt=""
        className="h-16 w-16 shrink-0 rounded-full object-cover ring-1 ring-[#E4E7EC]"
      />
    );
  }
  const initials = name
    .split(/\s+/)
    .map((w) => w[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();
  return (
    <span
      className="inline-flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-grey-light text-[20px] font-semibold text-grey-medium ring-1 ring-[#E4E7EC]"
      aria-hidden="true"
    >
      {initials || "?"}
    </span>
  );
}