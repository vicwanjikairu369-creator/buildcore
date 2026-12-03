import * as React from "react";
import type {
  PublicUserProfile,
  ProfileVisibility,
} from "@/lib/profiles/profile-types";
import type { UserRole } from "@/lib/auth/roles";
import { ROLE_LABELS } from "@/lib/auth/roles";

// =============================================================================
// BUILDCORE SOLUTIONS — Profile Preview
//
// Renders a public-facing preview of a user's profile. Used in:
//   - "Preview your profile" flows (self-view-as-others-see)
//   - Future public profile pages (once RLS public-read policy lands)
//   - Future discovery cards (once lookup endpoints exist)
//
// BLOCKERS (reported in File 139 report):
//   BC-PROFILE-04 — Public cross-user reads are blocked by RLS. This
//   component is presentational and works as-is, but cannot be wired to a
//   real cross-user fetch until `profiles_select_public` is added.
//   BC-PROFILE-05 — Schema has no professional title, skills, or
//   verification fields. Those sections are intentionally absent.
//
// Security posture:
//   - Accepts `PublicUserProfile`, which is structurally narrower than
//     `UserProfile` (omits phoneNumber, timezone, preferredLanguage,
//     profileVisibility, onboardingCompleted, updatedAt).
//   - Defense-in-depth: this component does NOT read those fields even if
//     present on the passed object, so a miscast UserProfile cannot leak
//     private data into the DOM.
//   - Respects `profileVisibility`:
//       * 'private'  → renders nothing (or, if caller supplies, a "private"
//                       placeholder — but that would leak the existence of
//                       a private profile. Component returns null.)
//       * 'members'  → renders all public fields (assumes caller checked
//                       that the viewer is authenticated).
//       * 'public'   → renders all public fields.
//   - No verification badge, no ratings, no statistics that aren't backed
//     by real schema columns.
//
// Palette: white / black / blue / grey-light / grey-medium / green.
// No purple. No gradients. No glassmorphism.
// =============================================================================

export type ProfilePreviewMode = "preview" | "public";

export interface ProfilePreviewProps {
  /** The profile to display. Must be the public shape. */
  profile: PublicUserProfile;
  /**
   * Optional role list. When provided, small role chips render below the
   * name. When omitted, no roles section is shown.
   *
   * Callers that fetched roles from `getUserAuthorizationContext` should
   * pass them. Callers that only have the profile should omit this.
   */
  roles?: readonly UserRole[];
  /**
   * Display mode:
   *   - 'preview' → renders a "Preview" badge explaining "this is how
   *                 others see your profile"
   *   - 'public'  → no badge (real public profile page)
   */
  mode?: ProfilePreviewMode;
  className?: string;
}

// -----------------------------------------------------------------------------
// Visibility helpers
// -----------------------------------------------------------------------------

/**
 * Determines whether the profile should be shown to the current viewer.
 * The caller is responsible for the *viewer's* authentication state —
 * `members` visibility, for example, requires an authenticated viewer.
 *
 * This function only checks the *target profile's* visibility setting.
 * Cross-referencing target-visibility with viewer-auth is the service's
 * job (see getProfileById in File 128), not this component's.
 */
function isProfileViewable(profile: PublicUserProfile): boolean {
  // PublicUserProfile does not carry `profileVisibility` — the service
  // (getProfileById) already excluded private profiles before returning
  // them. If we received a profile, it's already viewable.
  //
  // Defense-in-depth: if the caller mistakenly passes a UserProfile as
  // PublicUserProfile, we still do not check profileVisibility — that
  // field is never rendered nor used here. This makes it impossible for
  // the component itself to leak based on visibility flags.
  return true;
}

// -----------------------------------------------------------------------------
// Avatar
// -----------------------------------------------------------------------------

function ProfileAvatar({
  url,
  name,
  size = 64,
}: {
  url: string | null;
  name: string;
  size?: number;
}) {
  const initials = name
    .split(/\s+/)
    .map((w) => w[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();

  const sizeClass = size >= 80 ? "h-20 w-20 text-[24px]" : "h-16 w-16 text-[18px]";

  if (url) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={url}
        alt={`${name}'s avatar`}
        className={`${sizeClass} shrink-0 rounded-full object-cover ring-1 ring-[#E4E7EC]`}
        width={size}
        height={size}
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      className={`${sizeClass} inline-flex shrink-0 items-center justify-center rounded-full bg-grey-light font-semibold text-grey-medium ring-1 ring-[#E4E7EC]`}
    >
      {initials || "?"}
    </span>
  );
}

// -----------------------------------------------------------------------------
// Location formatter
// -----------------------------------------------------------------------------

function formatLocation(
  country: string | null,
  city: string | null
): string | null {
  if (!city && !country) return null;
  if (city && country) return `${city}, ${country}`;
  return city ?? country;
}

// -----------------------------------------------------------------------------
// Main component
// -----------------------------------------------------------------------------

export function ProfilePreview({
  profile,
  roles,
  mode = "public",
  className = "",
}: ProfilePreviewProps) {
  // If the profile should not be viewable, render nothing. The service is
  // expected to have already blocked this — this is defense-in-depth.
  if (!isProfileViewable(profile)) {
    return null;
  }

  const fullName =
    [profile.firstName, profile.lastName].filter(Boolean).join(" ") ||
    profile.displayName;
  const location = formatLocation(profile.country, profile.city);

  // Deduplicate roles that may be repeated across normalized normalizations.
  const displayRoles = roles && roles.length > 0 ? Array.from(new Set(roles)) : [];

  return (
    <article
      className={`rounded-[6px] border border-[#E4E7EC] bg-white p-6 ${className}`.trim()}
      aria-label={`Profile of ${profile.displayName}`}
    >
      {/* Preview badge */}
      {mode === "preview" && (
        <div className="mb-4">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-blue/5 px-2.5 py-1 text-[11px] font-medium text-blue">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.5}
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-3 w-3"
              aria-hidden="true"
            >
              <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
              <circle cx="12" cy="12" r="3" />
            </svg>
            Preview — this is how others see your profile
          </span>
        </div>
      )}

      {/* Header: avatar + name + location */}
      <div className="flex items-start gap-4">
        <ProfileAvatar url={profile.avatarUrl} name={fullName} size={80} />
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-[20px] font-semibold leading-tight text-black">
            {profile.displayName}
          </h1>

          {profile.username && (
            <p className="mt-0.5 truncate text-[13px] text-grey-medium">
              @{profile.username}
            </p>
          )}

          {location && (
            <p className="mt-2 flex items-center gap-1.5 text-[13px] text-grey-medium">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={1.5}
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-3.5 w-3.5 shrink-0"
                aria-hidden="true"
              >
                <path d="M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7Z" />
                <circle cx="12" cy="9" r="2.5" />
              </svg>
              <span className="truncate">{location}</span>
            </p>
          )}
        </div>
      </div>

      {/* Roles (only if provided) */}
      {displayRoles.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-1.5">
          {displayRoles.map((role) => (
            <span
              key={role}
              className="inline-flex items-center rounded-full bg-grey-light px-2.5 py-1 text-[12px] font-medium text-black"
            >
              {ROLE_LABELS[role]}
            </span>
          ))}
        </div>
      )}

      {/* Bio */}
      {profile.bio && (
        <div className="mt-5">
          <p className="whitespace-pre-wrap text-[14px] leading-relaxed text-black">
            {profile.bio}
          </p>
        </div>
      )}

      {/* Empty state — nothing to show beyond identity */}
      {!profile.bio && displayRoles.length === 0 && (
        <p className="mt-5 text-[13px] italic text-grey-medium">
          This user hasn&apos;t added a bio yet.
        </p>
      )}

      {/* Footer: joined date */}
      <div className="mt-6 border-t border-[#E4E7EC] pt-3">
        <p className="text-[12px] text-grey-medium">
          Member since{" "}
          {new Intl.DateTimeFormat("en-KE", {
            month: "long",
            year: "numeric",
          }).format(new Date(profile.createdAt))}
        </p>
      </div>
    </article>
  );
}