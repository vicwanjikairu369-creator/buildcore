// =============================================================================
// BUILDCORE SOLUTIONS — Profile Types (Canonical Source)
//
// This file is the CANONICAL TYPE SOURCE for the profile system.
//
// Background / conflict resolution:
//   Before this file existed, "profile" was defined three places:
//     1. lib/auth/get-user-context.ts → `UserProfile` (File 116 fields only)
//     2. lib/profiles/profile-service.ts → `Profile` (File 116 + 127 fields)
//     3. lib/profiles/profile-validation.ts → inputs + Zod-inferred types
//
//   This file consolidates them into one canonical set. Follow-up tasks
//   (reported in the completion report) should replace the local copies
//   in Files 117 and 128 with imports from here.
//
// Design principles:
//   * Distinguish row shape (UserProfile) from input shape
//     (UserProfileCreateInput, UserProfileUpdateInput).
//   * Distinguish private (self-view) from public (other-view).
//   * Never expose privileged fields (role, permissions, verification)
//     through profile types. Those belong to lib/auth/roles.ts and
//     lib/auth/permissions.ts.
//   * Multiple roles support is explicit — a profile does NOT carry role
//     information. Role assignment lives in `user_roles` (migration 0002).
//     This keeps the profile type orthogonal to authorization.
//
// Compatibility:
//   * Field names are camelCase (matches Supabase client's `.select()` results
//     after transformation, or in our case the raw snake_case DB columns are
//     mapped by `rowToProfile()` in the service — this file describes the
//     post-mapping shape).
//   * Nullability matches the DB: `NOT NULL` columns → non-nullable;
//     nullable columns → `| null`.
// =============================================================================

import type {
  ProfileCreateInput,
  ProfileUpdateInput,
  ProfileVisibility,
} from '@/lib/profiles/profile-validation'

// Re-export the canonical validation-inferred types so consumers can
// import everything profile-related from one place.
export type { ProfileCreateInput, ProfileUpdateInput, ProfileVisibility }

// =============================================================================
// UserProfile — full profile record (self-view)
// =============================================================================
// The complete shape a user sees about themselves. Includes all editable
// columns from migrations 0002 and 0003.
//
// Never returned to OTHER users. For other users, use `PublicUserProfile`.

export interface UserProfile {
  // ---- Primary key ----
  /** UUID. Matches auth.users(id). Immutable. */
  readonly id: string

  // ---- Migration 0002 columns ----
  /** Non-empty, ≤ 120 chars. */
  displayName: string
  /** Lowercase alphanumeric + underscore, 3–30 chars, or null when unset. */
  username: string | null
  /** Full URL ≤ 500 chars, or null. */
  avatarUrl: string | null
  /** Free-form, ≤ 500 chars, or null. */
  bio: string | null
  /** Free-form country name, ≤ 80 chars, or null. */
  country: string | null
  /** Free-form city name, ≤ 120 chars, or null. */
  city: string | null

  // ---- Migration 0003 columns ----
  /** Optional given name, ≤ 80 chars, or null. */
  firstName: string | null
  /** Optional family name, ≤ 80 chars, or null. */
  lastName: string | null
  /** Optional E.164-formatted phone, or null when not provided. */
  phoneNumber: string | null
  /** BCP-47 language tag. Defaults to 'en'. */
  preferredLanguage: string
  /** IANA timezone name. Defaults to 'Africa/Nairobi'. */
  timezone: string
  /** Visibility control. See `ProfileVisibility`. */
  profileVisibility: ProfileVisibility
  /** True once the user has finished the onboarding flow. */
  onboardingCompleted: boolean

  // ---- Audit timestamps ----
  /** ISO 8601 string. Immutable. */
  readonly createdAt: string
  /** ISO 8601 string. Updated by trigger on every UPDATE. */
  updatedAt: string
}

// =============================================================================
// PublicUserProfile — what OTHER users see
// =============================================================================
// Deliberately narrower than UserProfile. Sensitive or private fields are
// excluded at the TYPE level — no runtime filtering can accidentally leak them
// because they don't exist on this type.
//
// Excluded:
//   * phoneNumber         — private contact info
//   * preferredLanguage   — private preference
//   * timezone            — private preference
//   * profileVisibility   — internal control, not user-facing
//   * onboardingCompleted — internal flag, not user-facing
//   * updatedAt           — audit metadata, not user-facing
//
// Note: A user with `profileVisibility === 'private'` returns `forbidden`
// from the service before any PublicUserProfile is ever constructed.

export interface PublicUserProfile {
  readonly id: string
  displayName: string
  username: string | null
  avatarUrl: string | null
  bio: string | null
  country: string | null
  city: string | null
  firstName: string | null
  lastName: string | null
  readonly createdAt: string
}

// =============================================================================
// PrivateUserProfile — alias for self-view
// =============================================================================
// The task's spec lists both `PublicUserProfile` and `PrivateUserProfile`.
// `PrivateUserProfile` is a semantic alias for `UserProfile` — the user's
// own view. Having both names is useful for documentation (callsites can
// say "I need the private view" and get type-checking help), but they are
// the same type. Consumers can import either name.

export type PrivateUserProfile = UserProfile

// =============================================================================
// ProfileCreateInput / ProfileUpdateInput
// =============================================================================
// Re-exported above from File 129. Documented here so the completion
// report is not confusing — these are the canonical input types, inferred
// from Zod schemas in `profile-validation.ts`.
//
//   ProfileCreateInput  — full creation payload (admin/import flows)
//   ProfileUpdateInput  — partial update payload (PATCH semantics)
//
// Both are `.strict()` — no privileged fields (role, permissions,
// verification status) can be present without TypeScript erroring.

// =============================================================================
// ProfileServiceResult — discriminated union for service return values
// =============================================================================
// The shape every profile service function returns. Discriminated on
// `status` so callers can pattern-match exhaustively.
//
// Mirrors File 128's `ProfileResult` — but declared here so the whole
// codebase agrees on the shape.

export type ProfileServiceResult<T = UserProfile> =
  | { status: 'ok'; profile: T }
  | { status: 'not_found' }
  | { status: 'forbidden' }
  | { status: 'invalid_input'; fieldErrors: Record<string, string[]> }
  | { status: 'error'; message: string; code?: ProfileErrorCode }

// =============================================================================
// ProfileErrorCode — machine-readable error codes for UI branching
// =============================================================================
// Optional `code` field on the `error` variant above. Lets the UI show
// different messages ("username taken" vs. "network error") without
// pattern-matching on English strings.
//
// Deliberately kept small. Add codes only when the UI needs to branch.

export type ProfileErrorCode =
  | 'username_taken' // 23505 on profiles_username_unique constraint
  | 'validation_failed' // caller skipped schema, hit DB CHECK
  | 'permission_denied' // RLS rejection
  | 'network_error'
  | 'unknown'

// =============================================================================
// ProfileCompleteness — derived completeness info
// =============================================================================
// NOT stored in the database. Computed on demand from a UserProfile.
// Used by onboarding flows to show "your profile is 40% complete."

export interface ProfileCompleteness {
  /** 0–100 integer. */
  percent: number
  /** Fields still missing (camelCase names matching UserProfile keys). */
  missingFields: ReadonlyArray<keyof UserProfile>
  /** True when every "core" field is filled. */
  isComplete: boolean
}

// =============================================================================
// Multiple-role compatibility
// =============================================================================
// A UserProfile does NOT contain role information. This is deliberate:
//   * Roles live in the `user_roles` table (migration 0002).
//   * Permissions live in `lib/auth/permissions.ts` (File 114).
//   * Authorization flows live in `lib/auth/authorization.ts` and
//     `lib/auth/guards.ts` (Files 115, 118).
//
// To know if a user is a professional, contractor, supplier, etc., call
// `getUserAuthorizationContext()` from File 117 — it joins `profiles`
// AND `user_roles`. There is no `role` field on the profile type because
// a user can have zero or many roles, and roles are not profile data.
//
// This separation prevents the most common authorization bug: treating
// "role" as a profile attribute that can be edited via the profile
// update flow.

// =============================================================================
// Reserved for future extensions
// =============================================================================
// The following type names are intentionally NOT defined here to avoid
// premature abstraction. Add them when a real use case exists:
//
//   * ProfileWithRoles       — UserProfile + UserRole[] (belongs in
//                              get-user-context.ts, not here)
//   * ProfileWithMetadata    — arbitrary metadata blob (not in schema)
//   * AdminUserProfile       — profile + admin-only fields (belongs
//                              in lib/admin/, not here)