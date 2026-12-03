"use client";

import * as React from "react";
import Link from "next/link";
import type { UserProfile, ProfileCompleteness } from "@/lib/profiles/profile-types";
import type { UserRole } from "@/lib/auth/roles";

// =============================================================================
// BUILDCORE SOLUTIONS — Profile Completion Card
//
// Shows the user how complete their profile is and what's missing. Purely
// presentational — receives a `UserProfile` and computes completion from
// it. Does not fetch, does not persist.
//
// Design decisions (documented — see completion report):
//   * Completion is ADVISORY. A profile at 40% is fully functional.
//   * Every field either has a value or it doesn't. No partial credit,
//     no "quality" scoring, no fake statistics.
//   * `onboardingCompleted` is NOT counted (would let users game the
//     percentage by toggling a flag).
//   * Verification status is NOT counted (admin action, not user profile).
//   * Role-specific fields count only if the caller passes `roles`.
//     Without roles, those fields are treated as optional.
//
// Palette: white / black / blue / grey-light / grey-medium / green.
// No purple. No gradients. No glassmorphism.
// =============================================================================

// -----------------------------------------------------------------------------
// Field definitions
// -----------------------------------------------------------------------------

interface FieldDefinition {
  key: keyof UserProfile;
  label: string;
  /** Short hint describing the field's role. */
  hint: string;
  /** A field is "complete" if it has a non-empty value. */
  isComplete: (profile: UserProfile) => boolean;
  /** True if this field only matters for certain roles. */
  appliesToRoles?: readonly UserRole[];
}

/** Treats null, undefined, empty string, and whitespace-only as "empty". */
function hasValue(v: unknown): boolean {
  if (v === null || v === undefined) return false;
  if (typeof v === "string") return v.trim().length > 0;
  if (typeof v === "boolean") return v === true; // Not used here but handled
  return true;
}

const ALL_ROLES: readonly UserRole[] = [
  "customer",
  "professional",
  "contractor",
  "supplier",
  "property_owner",
  "property_agent",
  "student",
  "trainer",
  "administrator",
] as const;

const FIELDS: readonly FieldDefinition[] = [
  // ---- Base fields (every role) ----
  {
    key: "displayName",
    label: "Display name",
    hint: "Required — how your name appears across BuildCore",
    isComplete: (p) => hasValue(p.displayName),
  },
  {
    key: "avatarUrl",
    label: "Profile photo",
    hint: "Helps people recognize you",
    isComplete: (p) => hasValue(p.avatarUrl),
  },
  {
    key: "bio",
    label: "Short bio",
    hint: "A sentence or two about you",
    isComplete: (p) => hasValue(p.bio),
  },
  {
    key: "country",
    label: "Country",
    hint: "Where you're based",
    isComplete: (p) => hasValue(p.country),
  },
  {
    key: "preferredLanguage",
    label: "Preferred language",
    hint: "Language for emails and notifications",
    // Every profile has a default ("en") — count as complete only if the
    // user has actively diverged from or explicitly set it? No — the default
    // is valid. Count it complete.
    isComplete: (p) => hasValue(p.preferredLanguage),
  },
  {
    key: "timezone",
    label: "Timezone",
    hint: "For scheduling and reminders",
    isComplete: (p) => hasValue(p.timezone),
  },

  // ---- Professional fields (roles: professional, contractor, supplier,
  // property_agent, trainer — anyone who transacts with other users) ----
  {
    key: "firstName",
    label: "First name",
    hint: "For professional interactions",
    isComplete: (p) => hasValue(p.firstName),
    appliesToRoles: ["professional", "contractor", "supplier", "property_agent", "trainer"],
  },
  {
    key: "lastName",
    label: "Last name",
    hint: "For professional interactions",
    isComplete: (p) => hasValue(p.lastName),
    appliesToRoles: ["professional", "contractor", "supplier", "property_agent", "trainer"],
  },
  {
    key: "phoneNumber",
    label: "Phone number",
    hint: "So clients can reach you",
    isComplete: (p) => hasValue(p.phoneNumber),
    appliesToRoles: ["professional", "contractor", "supplier", "property_agent", "property_owner"],
  },
  {
    key: "username",
    label: "Username",
    hint: "A memorable handle for your public profile",
    isComplete: (p) => hasValue(p.username),
    appliesToRoles: ["professional", "contractor", "supplier", "property_agent", "trainer"],
  },
];

// -----------------------------------------------------------------------------
// Completion calculation
// -----------------------------------------------------------------------------

/**
 * Computes profile completeness.
 *
 * Input:
 *   - `profile`: the user's current profile.
 *   - `roles`: optional list of roles the user holds. When provided,
 *     role-specific fields count toward completion. When not provided,
 *     all fields count — because we cannot determine which to exclude.
 *
 * Output: `ProfileCompleteness` from File 130.
 */
export function calculateProfileCompleteness(
  profile: UserProfile,
  roles?: readonly UserRole[]
): ProfileCompleteness {
  // Determine which fields apply. If `roles` is provided, filter role-specific
  // fields. If not, include all (fail-open — assume user is professional).
  const applicableFields = FIELDS.filter((field) => {
    if (!field.appliesToRoles) return true; // Base field — always applies
    if (!roles || roles.length === 0) return true; // Unknown roles → all apply
    return field.appliesToRoles.some((r) => roles.includes(r));
  });

  const missingFields: Array<keyof UserProfile> = [];
  let completeCount = 0;

  for (const field of applicableFields) {
    if (field.isComplete(profile)) {
      completeCount++;
    } else {
      missingFields.push(field.key);
    }
  }

  const percent =
    applicableFields.length === 0
      ? 100
      : Math.round((completeCount / applicableFields.length) * 100);

  return {
    percent,
    missingFields,
    isComplete: missingFields.length === 0,
  };
}

// -----------------------------------------------------------------------------
// Component
// -----------------------------------------------------------------------------

export interface ProfileCompletionCardProps {
  profile: UserProfile;
  /**
   * Optional list of roles the user holds. When provided, role-specific
   * fields only count if they apply. When omitted, all fields count.
   *
   * Parent components that have this data (from `getUserAuthorizationContext`)
   * should pass it. Parent components that don't should omit it.
   */
  roles?: readonly UserRole[];
  /** Where the "Complete your profile" CTA links to. */
  settingsHref?: string;
  /** Optional extra className. */
  className?: string;
}

export function ProfileCompletionCard({
  profile,
  roles,
  settingsHref = "/settings/profile",
  className = "",
}: ProfileCompletionCardProps) {
  const completeness = React.useMemo(
    () => calculateProfileCompleteness(profile, roles),
    [profile, roles]
  );

  const { percent, missingFields, isComplete } = completeness;

  // ---- Complete state ----
  if (isComplete) {
    return (
      <section
        className={`rounded-[6px] border border-[#E4E7EC] bg-white p-5 ${className}`.trim()}
      >
        <div className="flex items-start gap-3">
          <div
            aria-hidden="true"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#16A36A]/10 text-[#16A36A]"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-5 w-5"
            >
              <path d="M20 6 9 17l-5-5" />
            </svg>
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="text-[15px] font-semibold text-black">
              Your profile is complete
            </h2>
            <p className="mt-1 text-[13px] text-grey-medium">
              You&apos;re all set. Nothing to fill in.
            </p>
          </div>
        </div>
      </section>
    );
  }

  // ---- Incomplete state ----
  const applicableCount = FIELDS.filter((f) => {
    if (!f.appliesToRoles) return true;
    if (!roles || roles.length === 0) return true;
    return f.appliesToRoles.some((r) => roles.includes(r));
  }).length;

  const completedCount = applicableCount - missingFields.length;

  // Map missing field keys back to their definitions for labels.
  const missingDefinitions = FIELDS.filter((f) =>
    missingFields.includes(f.key)
  );

  return (
    <section
      className={`rounded-[6px] border border-[#E4E7EC] bg-white p-5 ${className}`.trim()}
    >
      <div className="flex items-start gap-3">
        <div
          aria-hidden="true"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-grey-light text-grey-medium"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.5}
            strokeLinecap="round"
            strokeLinejoin="round"
            className="h-5 w-5"
          >
            <circle cx="12" cy="8" r="4" />
            <path d="M4 20c0-4 3.6-6 8-6s8 2 8 6" />
          </svg>
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="text-[15px] font-semibold text-black">
            Complete your profile
          </h2>
          <p className="mt-1 text-[13px] text-grey-medium">
            {missingFields.length} of {applicableCount}{" "}
            {applicableCount === 1 ? "field" : "fields"} left
          </p>
        </div>
      </div>

      {/* Progress bar */}
      <div className="mt-4">
        <div
          role="progressbar"
          aria-valuenow={percent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={`Profile completion: ${percent} percent`}
          className="h-2 w-full overflow-hidden rounded-full bg-grey-light"
        >
          <div
            className="h-full rounded-full bg-blue transition-[width] duration-300 motion-reduce:transition-none"
            style={{ width: `${percent}%` }}
          />
        </div>
        <div className="mt-1.5 flex items-center justify-between">
          <span className="text-[12px] font-medium text-black tabular-nums">
            {percent}% complete
          </span>
          <span className="text-[12px] text-grey-medium tabular-nums">
            {completedCount} / {applicableCount}
          </span>
        </div>
      </div>

      {/* Missing fields list */}
      <div className="mt-4">
        <p className="text-[12px] font-medium uppercase tracking-[0.06em] text-grey-medium">
          Missing
        </p>
        <ul className="mt-2 space-y-2">
          {missingDefinitions.map((field) => (
            <li key={field.key} className="flex items-start gap-2">
              <span
                aria-hidden="true"
                className="mt-1.5 inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-[#E6A23C]"
              />
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-medium text-black">
                  {field.label}
                </p>
                <p className="text-[12px] text-grey-medium">{field.hint}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>

      {/* CTA */}
      <div className="mt-4">
        <Link
          href={settingsHref}
          className="inline-flex h-9 items-center justify-center rounded-[4px] bg-blue px-3 text-[13px] font-medium text-white transition-colors duration-150 hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue focus-visible:ring-offset-2 motion-reduce:transition-none"
        >
          Complete your profile
        </Link>
      </div>
    </section>
  );
}