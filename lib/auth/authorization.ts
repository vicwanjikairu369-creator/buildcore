// =============================================================================
// BUILDCORE SOLUTIONS — Authorization Engine
//
// Central, deterministic decision-maker for role and permission checks.
//
// Design principles:
//   1. Pure functions. No I/O, no database, no React. Fully testable.
//   2. Takes a *trusted* AuthorizationContext — never raw client input.
//   3. Fails closed. If the context is unverified, deny access.
//   4. Does NOT define role→permission mappings. That is a separate
//      architectural decision and must live in trusted server-side code.
//
// The ONLY way to obtain a trusted AuthorizationContext is:
//   - Via a server-side function that reads from Supabase auth + user_roles
//     (not built yet — see File 116 recommendation)
//   - NOT from cookies, query strings, request bodies, or localStorage.
// =============================================================================

import {
  type UserRole,
  isUserRole,
} from '@/lib/auth/roles'

import {
  type Permission,
  isPermission,
} from '@/lib/auth/permissions'

// -----------------------------------------------------------------------------
// Authorization context
// -----------------------------------------------------------------------------

/**
 * A trusted authorization context.
 * The `verified: true` discriminator is the single source of truth that the
 * caller has already authenticated the user server-side. The engine refuses
 * to authorize anything without it.
 */
export interface VerifiedAuthContext {
  readonly verified: true
  readonly userId: string
  readonly roles: readonly UserRole[]
  readonly permissions: readonly Permission[]
}

/**
 * Unverified/absence-of-context marker. Used to force callers to handle the
 * "we don't know who this is" case explicitly instead of accidentally
 * treating `undefined` as "has no restrictions".
 */
export interface UnverifiedAuthContext {
  readonly verified: false
  readonly reason: 'no-session' | 'invalid-input' | 'resolution-failed'
}

export type AuthContext = VerifiedAuthContext | UnverifiedAuthContext

/**
 * Builds a VerifiedAuthContext from *validated* primitives.
 * This function is the ONLY sanctioned way to construct a VerifiedAuthContext.
 * Callers must have already resolved userId, roles, and permissions from a
 * trusted source (Supabase session + database).
 *
 * Invalid role/permission strings are silently dropped (fail-safe): an invalid
 * identifier cannot grant access, so dropping it is the safe default.
 */
export function createVerifiedContext(input: {
  userId: string
  roles: unknown
  permissions: unknown
}): VerifiedAuthContext | UnverifiedAuthContext {
  if (!input.userId || typeof input.userId !== 'string') {
    return { verified: false, reason: 'invalid-input' }
  }

  const roles: UserRole[] = Array.isArray(input.roles)
    ? input.roles.filter(isUserRole)
    : []
  const permissions: Permission[] = Array.isArray(input.permissions)
    ? input.permissions.filter(isPermission)
    : []

  return {
    verified: true,
    userId: input.userId,
    roles,
    permissions,
  }
}

// -----------------------------------------------------------------------------
// Role checks
// -----------------------------------------------------------------------------

/** Returns true if the context is verified AND the user has the given role. */
export function hasRole(ctx: AuthContext, role: UserRole): boolean {
  if (!ctx.verified) return false
  return ctx.roles.includes(role)
}

/** Returns true if the context is verified AND the user has at least one of the given roles. */
export function hasAnyRole(
  ctx: AuthContext,
  required: readonly UserRole[]
): boolean {
  if (!ctx.verified) return false
  return required.some((r) => ctx.roles.includes(r))
}

/** Returns true if the context is verified AND the user has every given role. */
export function hasAllRoles(
  ctx: AuthContext,
  required: readonly UserRole[]
): boolean {
  if (!ctx.verified) return false
  return required.every((r) => ctx.roles.includes(r))
}

// -----------------------------------------------------------------------------
// Permission checks
// -----------------------------------------------------------------------------

/** Returns true if the context is verified AND the user has the given permission. */
export function hasPermission(ctx: AuthContext, permission: Permission): boolean {
  if (!ctx.verified) return false
  return ctx.permissions.includes(permission)
}

/** Returns true if the context is verified AND the user has at least one of the given permissions. */
export function hasAnyPermission(
  ctx: AuthContext,
  required: readonly Permission[]
): boolean {
  if (!ctx.verified) return false
  return required.some((p) => ctx.permissions.includes(p))
}

/** Returns true if the context is verified AND the user has every given permission. */
export function hasAllPermissions(
  ctx: AuthContext,
  required: readonly Permission[]
): boolean {
  if (!ctx.verified) return false
  return required.every((p) => ctx.permissions.includes(p))
}

// -----------------------------------------------------------------------------
// Guard utilities
// -----------------------------------------------------------------------------

/**
 * Combines verification + role check. Use in server components/actions
 * where you want a single decision and a clear "denied" path.
 */
export function requireRole(ctx: AuthContext, role: UserRole): boolean {
  return hasRole(ctx, role)
}

/**
 * Combines verification + permission check. The canonical guard for
 * server actions that need a specific permission.
 *
 * NOTE: A `true` result means "this user is authenticated AND has been
 * assigned this permission". It does NOT mean "this specific resource
 * (project, message, property) belongs to this user". Resource ownership
 * checks must be performed separately, usually by RLS or explicit
 * ownership comparison in the query.
 */
export function requirePermission(
  ctx: AuthContext,
  permission: Permission
): boolean {
  return hasPermission(ctx, permission)
}

// -----------------------------------------------------------------------------
// Administrator guard (explicit, never implicit)
// -----------------------------------------------------------------------------

/**
 * Administrators are granted additional privileges ONLY when the trusted
 * context explicitly lists the administrator role. This function exists to
 * make the intent obvious at every call site and to prevent the common bug
 * where "is admin" is inferred from other roles or bypass paths.
 */
export function isAdministrator(ctx: AuthContext): boolean {
  if (!ctx.verified) return false
  return ctx.roles.includes('administrator')
}

export function isResourceOwner(
  ctx: AuthContext,
  ownerUserId: string
): boolean {
  if (!ctx.verified) return false
  return ctx.userId === ownerUserId
}

export function canManageOwnedResource(
  ctx: AuthContext,
  ownerUserId: string
): boolean {
  return isResourceOwner(ctx, ownerUserId) || isAdministrator(ctx)
}

// -----------------------------------------------------------------------------
// Diagnostics (safe for logging, never for authorization decisions)
// -----------------------------------------------------------------------------

/**
 * Produces a plain, log-safe summary of the context. Never returns
 * raw role/permission strings to UI for display of "your permissions" —
 * that UI should be served by a dedicated server query, not this.
 */
export function describeContext(ctx: AuthContext): {
  authenticated: boolean
  reason?: string
  roleCount: number
  permissionCount: number
} {
  if (!ctx.verified) {
    return {
      authenticated: false,
      reason: ctx.reason,
      roleCount: 0,
      permissionCount: 0,
    }
  }
  return {
    authenticated: true,
    roleCount: ctx.roles.length,
    permissionCount: ctx.permissions.length,
  }
}