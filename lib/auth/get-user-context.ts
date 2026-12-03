// =============================================================================
// BUILDCORE SOLUTIONS — Authenticated User Context Loader
//
// Server-only. Loads the currently authenticated user, their profile, and
// their trusted role assignments from Supabase, and produces a typed
// AuthContext compatible with File 115.
//
// HONEST LIMITATION (reported to the architect, not fabricated):
//   File 115's VerifiedAuthContext declares `permissions: Permission[]`.
//   File 116 stores only roles. No role → permission mapping exists yet.
//   This loader therefore returns `permissions: []` and sets
//   `permissionsResolved: false` on the result. Callers MUST check this
//   flag before treating permission checks as meaningful.
//
// When the role → permission mapping is decided (Options A/B/C from the
// File 115 report), the only change needed here is:
//   1. Resolve `roles` → `permissions` via the chosen mechanism.
//   2. Pass the resolved array into `createVerifiedContext`.
//   3. Set `permissionsResolved: true`.
// No caller code needs to change.
// =============================================================================

import 'server-only'

import { createClient } from '@/lib/supabase/server'
import {
  type UserRole,
  normalizeRoles,
} from '@/lib/auth/roles'
import {
  type AuthContext,
  createVerifiedContext,
} from '@/lib/auth/authorization'

// -----------------------------------------------------------------------------
// Profile shape — matches supabase/migrations/0002_identity_and_roles.sql
// -----------------------------------------------------------------------------
export interface UserProfile {
  id: string
  displayName: string
  username: string | null
  avatarUrl: string | null
  bio: string | null
  country: string | null
  city: string | null
  createdAt: string
  updatedAt: string
}

// -----------------------------------------------------------------------------
// Result types — discriminated by `status` for exhaustive handling
// -----------------------------------------------------------------------------

/** Authenticated, profile + roles loaded successfully. */
export interface AuthenticatedUserContext {
  status: 'authenticated'
  userId: string
  email: string | null
  profile: UserProfile
  roles: readonly UserRole[]
  /**
   * False until the role → permission mapping is implemented.
   * Callers MUST check this before treating permission checks as
   * meaningful. Do not remove this flag silently.
   */
  permissionsResolved: false
  /** AuthContext for File 115's authorization engine. */
  authContext: AuthContext
}

/** No valid Supabase session. */
export interface UnauthenticatedUserContext {
  status: 'unauthenticated'
  reason: 'no-session'
}

/** Authenticated, but no profile row exists (e.g. signup trigger failed). */
export interface MissingProfileUserContext {
  status: 'missing-profile'
  userId: string
  email: string | null
  reason: 'profile-not-found'
}

/** Database or configuration error occurred during loading. */
export interface UserContextError {
  status: 'error'
  reason: 'database-error' | 'config-error'
  message: string
}

export type UserContextResult =
  | AuthenticatedUserContext
  | UnauthenticatedUserContext
  | MissingProfileUserContext
  | UserContextError

// -----------------------------------------------------------------------------
// Loader
// -----------------------------------------------------------------------------

/**
 * Loads the current user's identity, profile, and roles.
 *
 * MUST be called from a Server Component, Server Action, or Route Handler.
 * MUST NOT be called from a Client Component — `createClient` uses
 * `next/headers` cookies and will throw in the browser.
 *
 * Safe defaults:
 *   - No session → `unauthenticated`.
 *   - Session but no profile → `missing-profile` (never fabricates one).
 *   - DB failure → `error` (never throws, so callers can render).
 *
 * Does NOT:
 *   - Trust any user-supplied IDs or roles.
 *   - Assign default roles.
 *   - Grant administrator.
 *   - Resolve permissions (see HONEST LIMITATION above).
 */
export async function getUserAuthorizationContext(): Promise<UserContextResult> {
  let supabase
  try {
    supabase = await createClient()
  } catch (err) {
    return {
      status: 'error',
      reason: 'config-error',
      message: err instanceof Error ? err.message : 'Supabase client failed',
    }
  }

  // ---- 1. Verify authentication via the server-verified API ----
  // auth.getUser() validates the JWT against Supabase Auth — it does
  // not trust the cookie contents alone.
  const { data: authData, error: authError } = await supabase.auth.getUser()

  if (authError && authError.status !== 400 && authError.status !== 401) {
    // Auth service itself failed (network, 5xx). This is an infrastructure
    // error, not "unauthenticated".
    return {
      status: 'error',
      reason: 'database-error',
      message: `Auth verification failed: ${authError.message}`,
    }
  }

  if (!authData?.user) {
    return { status: 'unauthenticated', reason: 'no-session' }
  }

  const userId = authData.user.id
  const email = authData.user.email ?? null

  // ---- 2. Load profile ----
  const { data: profileRow, error: profileError } = await supabase
    .from('profiles')
    .select(
      'id, display_name, username, avatar_url, bio, country, city, created_at, updated_at'
    )
    .eq('id', userId)
    .maybeSingle()

  if (profileError) {
    return {
      status: 'error',
      reason: 'database-error',
      message: `Profile load failed: ${profileError.message}`,
    }
  }

  if (!profileRow) {
    // Authenticated but no profile row. Not an error — but caller must
    // handle it (e.g. show onboarding or "profile missing" state).
    return {
      status: 'missing-profile',
      userId,
      email,
      reason: 'profile-not-found',
    }
  }

  const profile: UserProfile = {
    id: profileRow.id,
    displayName: profileRow.display_name,
    username: profileRow.username,
    avatarUrl: profileRow.avatar_url,
    bio: profileRow.bio,
    country: profileRow.country,
    city: profileRow.city,
    createdAt: profileRow.created_at,
    updatedAt: profileRow.updated_at,
  }

  // ---- 3. Load role assignments ----
  const { data: roleRows, error: roleError } = await supabase
    .from('user_roles')
    .select('role')
    .eq('user_id', userId)

  if (roleError) {
    return {
      status: 'error',
      reason: 'database-error',
      message: `Role load failed: ${roleError.message}`,
    }
  }

  // normalizeRoles validates each value against UserRole and drops
  // invalid ones. This is defensive: if the DB somehow contains a role
  // not yet in lib/auth/roles.ts (schema drift), we drop it rather than
  // crash, and we still produce a valid (but reduced) role set.
  const rawRoles = (roleRows ?? []).map((r) => r.role)
  const roles: UserRole[] = normalizeRoles(rawRoles)

  // ---- 4. Build AuthContext ----
  // Permissions are an empty array — see HONEST LIMITATION at top of file.
  // File 115's createVerifiedContext requires this argument; passing an
  // empty array is the honest representation of "no permissions assigned".
  const authContext = createVerifiedContext({
    userId,
    roles,
    permissions: [], // explicitly empty until role → permission mapping exists
  })

  return {
    status: 'authenticated',
    userId,
    email,
    profile,
    roles,
    permissionsResolved: false,
    authContext,
  }
}