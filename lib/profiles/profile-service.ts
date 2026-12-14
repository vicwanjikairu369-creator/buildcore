import 'server-only'

import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'


// =============================================================================
// BUILDCORE SOLUTIONS — Profile Service (Server-Only)
//
// Central service for reading and updating user profiles.
//
// BLOCKERS (reported to architect):
//   1. Migration 0003 applied status unconfirmed — columns first_name,
//      last_name, phone_number, preferred_language, timezone,
//      profile_visibility, onboarding_completed may not exist yet.
//      If not applied, any operation that touches them will throw at
//      runtime. All such fields are typed as optional to let the service
//      compile without a migration dependency.
//   2. File 119's ProfileUpdateSchema does NOT validate the new fields.
//      A local `ProfileUpdateExtendedSchema` is defined below as a
//      TEMPORARY workaround. It must eventually be merged into File 119.
//   3. File 117 (get-user-context.ts) does not return the new fields.
//      This service returns the full Profile shape. Until File 117 is
//      patched, its `UserProfile` interface and this service's `Profile`
//      interface will diverge.
//
// Scope of this file:
//   - Read authenticated user's profile.
//   - Read another user's profile IF profile_visibility allows.
//   - Update authenticated user's own editable fields.
//   - Check profile existence.
//   - Never create profiles — the `handle_new_user` trigger does that.
//
// Security:
//   - All private operations use the server client (File 109) with the
//     request's authenticated session. RLS is the enforcement boundary.
//   - User id for private operations comes from `auth.uid()` in the DB,
//     NOT from caller-supplied arguments.
//   - Public profile reads honor `profile_visibility`.
// =============================================================================

// -----------------------------------------------------------------------------
// Types
// -----------------------------------------------------------------------------

export type ProfileVisibility = 'private' | 'members' | 'public'

export interface Profile {
  id: string
  displayName: string
  username: string | null
  avatarUrl: string | null
  bio: string | null
  country: string | null
  city: string | null
  // File 127 columns — optional until migration confirmed applied.
  firstName: string | null
  lastName: string | null
  phoneNumber: string | null
  preferredLanguage: string
  timezone: string
  profileVisibility: ProfileVisibility
  onboardingCompleted: boolean
  createdAt: string
  updatedAt: string
}

export interface ProfileUpdateInput {
  displayName?: string
  username?: string | null
  bio?: string | null
  avatarUrl?: string | null
  // File 127 fields — optional, only accepted after File 119 schema extension.
  firstName?: string | null
  lastName?: string | null
  phoneNumber?: string | null
  preferredLanguage?: string
  timezone?: string
  profileVisibility?: ProfileVisibility
  onboardingCompleted?: boolean
}

export type ProfileResult =
  | { status: 'ok'; profile: Profile }
  | { status: 'not_found' }
  | { status: 'forbidden' }
  | { status: 'invalid_input'; fieldErrors: Record<string, string[]> }
  | { status: 'error'; message: string }

// -----------------------------------------------------------------------------
// TEMPORARY — profile update validation
// -----------------------------------------------------------------------------
// This duplicates part of File 119 because File 119 does not yet cover
// the File 127 fields. When File 119 is extended, delete this and import
// `ProfileUpdateExtendedSchema` from '@/lib/validations/auth' instead.
//
// NOTE: This MUST stay in sync with:
//   - migration 0003 constraints (length caps, format regexes)
//   - File 119's existing ProfileUpdateSchema (displayName, username, bio,
//     avatarUrl rules are duplicated exactly)
// -----------------------------------------------------------------------------

const ProfileUpdateExtendedSchema = z
  .object({
    displayName: z
      .string()
      .trim()
      .min(1, 'Display name is required.')
      .max(120, 'Display name must be 120 characters or fewer.')
      .optional(),
    username: z
      .string()
      .trim()
      .min(3, 'Username must be at least 3 characters.')
      .max(30, 'Username must be 30 characters or fewer.')
      .regex(
        /^[a-zA-Z0-9_]+$/,
        'Username can only contain letters, numbers, and underscores.'
      )
      .nullable()
      .optional(),
    bio: z
      .string()
      .trim()
      .max(500, 'Bio must be 500 characters or fewer.')
      .nullable()
      .optional(),
    avatarUrl: z
      .string()
      .trim()
      .url('Please enter a valid URL.')
      .max(500, 'Avatar URL is too long.')
      .nullable()
      .optional(),
    firstName: z
      .string()
      .trim()
      .max(80, 'First name must be 80 characters or fewer.')
      .nullable()
      .optional(),
    lastName: z
      .string()
      .trim()
      .max(80, 'Last name must be 80 characters or fewer.')
      .nullable()
      .optional(),
    phoneNumber: z
      .string()
      .trim()
      .regex(/^\+[1-9]\d{1,14}$/, 'Phone must be in E.164 format (e.g. +254712345678).')
      .nullable()
      .optional(),
    preferredLanguage: z
      .string()
      .trim()
      .regex(/^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$/, 'Invalid language tag.')
      .optional(),
    timezone: z
      .string()
      .trim()
      .max(64, 'Timezone name too long.')
      .optional(),
    profileVisibility: z
      .enum(['private', 'members', 'public'])
      .optional(),
    onboardingCompleted: z.boolean().optional(),
  })
  .strict()

// -----------------------------------------------------------------------------
// Row → Profile mapper
// -----------------------------------------------------------------------------
// The database returns snake_case. This maps to camelCase for the app.
// All File 127 columns are optional in the row type — if the migration
// wasn't applied, Supabase will return `null` for missing columns rather
// than throw (since we use `.select('*')`, not an explicit column list
// including them).
// -----------------------------------------------------------------------------

interface ProfileRow {
  id: string
  display_name: string
  username: string | null
  avatar_url: string | null
  bio: string | null
  country: string | null
  city: string | null
  first_name?: string | null
  last_name?: string | null
  phone_number?: string | null
  preferred_language?: string
  timezone?: string
  profile_visibility?: string
  onboarding_completed?: boolean
  created_at: string
  updated_at: string
}

function rowToProfile(row: ProfileRow): Profile {
  return {
    id: row.id,
    displayName: row.display_name,
    username: row.username,
    avatarUrl: row.avatar_url,
    bio: row.bio,
    country: row.country,
    city: row.city,
    firstName: row.first_name ?? null,
    lastName: row.last_name ?? null,
    phoneNumber: row.phone_number ?? null,
    preferredLanguage: row.preferred_language ?? 'en',
    timezone: row.timezone ?? 'Africa/Nairobi',
    profileVisibility: (row.profile_visibility as ProfileVisibility) ?? 'members',
    onboardingCompleted: row.onboarding_completed ?? false,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

// -----------------------------------------------------------------------------
// getOwnProfile — authenticated user's own profile
// -----------------------------------------------------------------------------

/**
 * Retrieves the currently authenticated user's profile.
 *
 * Uses `auth.getUser()` — the server-verified identity — never a
 * caller-supplied user id.
 *
 * RLS: `profiles_select_self` policy allows the user to read their own row.
 */
export async function getOwnProfile(): Promise<ProfileResult> {
  const supabase = await createClient()

  const { data: authData, error: authError } = await supabase.auth.getUser()
  if (authError && authError.status !== 400 && authError.status !== 401) {
    return { status: 'error', message: 'Authentication service unavailable.' }
  }
  if (!authData?.user) {
    return { status: 'forbidden' }
  }

  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', authData.user.id)
    .maybeSingle()

  if (error) {
    return { status: 'error', message: 'Profile data could not be loaded.' }
  }
  if (!data) {
    return { status: 'not_found' }
  }

  return { status: 'ok', profile: rowToProfile(data as ProfileRow) }
}

// -----------------------------------------------------------------------------
// getProfileById — another user's profile (public view)
// -----------------------------------------------------------------------------

/**
 * Retrieves another user's profile, subject to visibility rules.
 *
 * Behavior:
 *   - If the caller IS the target user → returns full profile (self view).
 *   - Otherwise → returns `forbidden` unless the target's visibility is
 *     `public` OR (`members` AND the caller is authenticated).
 *
 * Note: this function performs the visibility check in application code
 * because the current RLS policy (`profiles_select_self`) is stricter
 * than "public profiles are readable by anyone." When you later add a
 * broader RLS policy like `profiles_select_public`, this application
 * check becomes redundant — but it remains a defensive layer.
 *
 * BLOCKER: Until a public-read RLS policy exists, this function will
 * return `forbidden` for every cross-user read, because RLS itself
 * blocks the row before our application check runs.
 */
export async function getProfileById(userId: string): Promise<ProfileResult> {
  if (!userId) {
    return { status: 'forbidden' }
  }

  const supabase = await createClient()

  const { data: authData } = await supabase.auth.getUser()
  const currentUserId = authData?.user?.id ?? null

  // Self-read is always allowed — reuse the RLS-permitted query.
  if (currentUserId === userId) {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle()

    if (error) return { status: 'error', message: 'Profile data could not be loaded.' }
    if (!data) return { status: 'not_found' }
    return { status: 'ok', profile: rowToProfile(data as ProfileRow) }
  }

  // Cross-user read — currently blocked by RLS (see docblock).
  // Once a public-read policy exists, this query will succeed and the
  // application-level visibility check below will gate the result.
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle()

  if (error) {
    // PGRST116 = "0 rows" (expected for RLS-blocked reads). Treat as forbidden.
    if (error.code === 'PGRST116' || error.code === 'PGRST301') {
      return { status: 'forbidden' }
    }
    return { status: 'error', message: 'Profile data could not be loaded.' }
  }

  if (!data) {
    return { status: 'forbidden' } // RLS blocked or row doesn't exist
  }

  const profile = rowToProfile(data as ProfileRow)

  // Application-level visibility gate (redundant with RLS, but defensive).
  if (profile.profileVisibility === 'private') {
    return { status: 'forbidden' }
  }
  if (profile.profileVisibility === 'members' && !currentUserId) {
    return { status: 'forbidden' }
  }

  return { status: 'ok', profile }
}

// -----------------------------------------------------------------------------
// profileExists — lightweight existence check
// -----------------------------------------------------------------------------

/**
 * Returns true if a profile row exists for the given user id.
 * Does NOT enforce visibility — intended for internal checks
 * (e.g. "should we redirect to onboarding?"), not for user-facing
 * authorization decisions.
 */
export async function profileExists(userId: string): Promise<boolean> {
  if (!userId) return false
  const supabase = await createClient()

  const { count, error } = await supabase
    .from('profiles')
    .select('id', { count: 'exact', head: true })
    .eq('id', userId)

  if (error) return false
  return (count ?? 0) > 0
}

// -----------------------------------------------------------------------------
// updateOwnProfile — authenticated user updates own profile
// -----------------------------------------------------------------------------

/**
 * Updates the current user's profile with validated input.
 *
 * Security:
 *   - Target id comes from `auth.getUser()`, never from arguments.
 *   - Only fields listed in `ProfileUpdateExtendedSchema` are accepted —
 *     `.strict()` rejects extras (e.g. `id`, `created_at`, or `role`).
 *   - RLS `profiles_update_self` enforces at the DB level that only the
 *     user's own row can be updated.
 *
 * Rejects:
 *   - Unauthenticated callers.
 *   - Invalid input (returns field errors).
 *   - Attempts to modify privileged fields (blocked by `.strict()`).
 */
export async function updateOwnProfile(
  input: unknown
): Promise<ProfileResult> {
  const supabase = await createClient()

  const { data: authData } = await supabase.auth.getUser()
  const userId = authData?.user?.id
  if (!userId) {
    return { status: 'forbidden' }
  }

  const parsed = ProfileUpdateExtendedSchema.safeParse(input)
  if (!parsed.success) {
    const fieldErrors: Record<string, string[]> = {}
    const flat = parsed.error.flatten().fieldErrors
    for (const [key, value] of Object.entries(flat)) {
      if (value && value.length > 0) fieldErrors[key] = value
    }
    return { status: 'invalid_input', fieldErrors }
  }

  // Map camelCase input to snake_case database columns.
  // Only include keys the caller actually supplied (undefined = skip).
  const update: Record<string, unknown> = {}
  const d = parsed.data
  if (d.displayName !== undefined) update.display_name = d.displayName
  if (d.username !== undefined) update.username = d.username
  if (d.bio !== undefined) update.bio = d.bio
  if (d.avatarUrl !== undefined) update.avatar_url = d.avatarUrl
  if (d.firstName !== undefined) update.first_name = d.firstName
  if (d.lastName !== undefined) update.last_name = d.lastName
  if (d.phoneNumber !== undefined) update.phone_number = d.phoneNumber
  if (d.preferredLanguage !== undefined) update.preferred_language = d.preferredLanguage
  if (d.timezone !== undefined) update.timezone = d.timezone
  if (d.profileVisibility !== undefined) update.profile_visibility = d.profileVisibility
  if (d.onboardingCompleted !== undefined) update.onboarding_completed = d.onboardingCompleted

  if (Object.keys(update).length === 0) {
    // No-op update — return current profile.
    return getOwnProfile()
  }

  const { data, error } = await supabase
    .from('profiles')
    .update(update)
    .eq('id', userId)
    .select('*')
    .single()

  if (error) {
    return { status: 'error', message: 'Profile data could not be loaded.' }
  }
  if (!data) {
    return { status: 'not_found' }
  }

  return { status: 'ok', profile: rowToProfile(data as ProfileRow) }
}