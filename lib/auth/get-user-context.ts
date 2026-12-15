// =============================================================================
// BUILDCORE SOLUTIONS — Authenticated User Context Loader
//
// Server-only. Loads the currently authenticated user, their profile, and
// their trusted role assignments from Supabase, and produces a typed
// AuthContext compatible with File 115.
//
// Permission resolution:
//   Roles come only from trusted auth + user_roles database reads.
//   The server-owned role-to-permission mapping is applied centrally
//   before an AuthContext is returned. Client data never supplies roles
//   or permissions.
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
import { resolvePermissionsFromRoles } from '@/lib/auth/permission-resolution'
import type { Permission } from '@/lib/auth/permissions'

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
  emailVerified: boolean
  accountPurpose: 'customer' | 'professional' | 'exploring' | null
  restrictionCode: string | null
  profile: UserProfile
  roles: readonly UserRole[]
  permissions: readonly Permission[]
  /** True because roles came from the trusted database and were resolved centrally. */
  permissionsResolved: boolean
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
 *   - Authenticated account → run the idempotent customer-only repair RPC
 *     before reading profile and role rows.
 *
 * Does NOT:
 *   - Trust any user-supplied IDs or roles.
 *   - Grant administrator.
 *   - Grant professional approval.
 *   - Trust client-supplied roles or permissions.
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
  const metadata = authData.user.user_metadata
  const accountPurpose =
    metadata?.account_purpose === 'customer' ||
    metadata?.account_purpose === 'professional' ||
    metadata?.account_purpose === 'exploring'
      ? metadata.account_purpose
      : null

  // The function derives the account id from auth.uid() and can only add the
  // ordinary customer role. It repairs profiles/roles created before the
  // provisioning trigger was installed; no browser-supplied role is accepted.
  const { error: provisioningError } = await supabase.rpc(
    'ensure_current_user_provisioned'
  )
  if (provisioningError) {
    return {
      status: 'error',
      reason: 'database-error',
      message: `Account provisioning failed: ${provisioningError.message}`,
    }
  }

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

  const { data: restriction, error: restrictionError } = await supabase
    .from('account_restrictions')
    .select('reason_code')
    .eq('user_id', userId)
    .maybeSingle()

  if (restrictionError) {
    return {
      status: 'error',
      reason: 'database-error',
      message: `Account restriction load failed: ${restrictionError.message}`,
    }
  }

  // normalizeRoles validates each value against UserRole and drops
  // invalid ones. This is defensive: if the DB somehow contains a role
  // not yet in lib/auth/roles.ts (schema drift), we drop it rather than
  // crash, and we still produce a valid (but reduced) role set.
  const rawRoles = (roleRows ?? []).map((r) => r.role)
  const roles: UserRole[] = normalizeRoles(rawRoles)

  // ---- 4. Resolve trusted role permissions ----
  const permissions = resolvePermissionsFromRoles(roles)

  // ---- 5. Build AuthContext ----
  const authContext = createVerifiedContext({
    userId,
    roles,
    permissions,
  })

  return {
    status: 'authenticated',
    userId,
    email,
    emailVerified: !email || Boolean(authData.user.email_confirmed_at),
    accountPurpose,
    restrictionCode: restriction?.reason_code ?? null,
    profile,
    roles,
    permissions,
    permissionsResolved: true,
    authContext,
  }
}