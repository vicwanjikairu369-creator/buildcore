// =============================================================================
// BUILDCORE SOLUTIONS — Server-Side Authorization Guards
//
// Reusable async guards for Server Actions, Route Handlers, and protected
// server-side operations.
//
// Design principles:
//   1. Guards THROW on failure. The caller catches the specific error class
//      and decides how to respond (redirect, 403, JSON, etc.).
//   2. Guards NEVER redirect — that is a rendering concern, not a security one.
//   3. Guards NEVER trust client-supplied roles/permissions.
//   4. Permission guards FAIL CLOSED if permission resolution is not yet
//      available (see File 117 `permissionsResolved` flag).
//   5. Guards do NOT check resource ownership — that is a separate concern
//      (RLS + explicit ownership comparisons).
//
// Server-only. Never import in a Client Component.
// =============================================================================

import 'server-only'

import {
  type UserRole,
} from '@/lib/auth/roles'
import {
  type Permission,
} from '@/lib/auth/permissions'
import {
  type AuthContext,
  hasRole,
  hasAnyRole,
  hasAllRoles,
  hasPermission,
  hasAnyPermission,
  hasAllPermissions,
} from '@/lib/auth/authorization'
import {
  type AuthenticatedUserContext,
  getUserAuthorizationContext,
} from '@/lib/auth/get-user-context'

// -----------------------------------------------------------------------------
// Error taxonomy
// -----------------------------------------------------------------------------
// Every guard throws one of these. Callers use `instanceof` to distinguish.
// The `code` field is a stable identifier for logs/telemetry.
// -----------------------------------------------------------------------------

export class UnauthenticatedError extends Error {
  readonly code = 'unauthenticated' as const
  constructor() {
    super('Authentication required.')
    this.name = 'UnauthenticatedError'
  }
}

export class MissingProfileError extends Error {
  readonly code = 'missing-profile' as const
  constructor() {
    super('Profile required but not found.')
    this.name = 'MissingProfileError'
  }
}

export class ForbiddenError extends Error {
  readonly code: string = 'forbidden'
  constructor(message = 'You do not have permission to perform this action.') {
    super(message)
    this.name = 'ForbiddenError'
  }
}

export class RestrictedAccountError extends ForbiddenError {
  readonly code = 'account-restricted' as const
  constructor() {
    super('This account is currently restricted.')
    this.name = 'RestrictedAccountError'
  }
}

export class EmailVerificationRequiredError extends ForbiddenError {
  readonly code = 'email-verification-required' as const
  constructor() {
    super('Email verification is required.')
    this.name = 'EmailVerificationRequiredError'
  }
}

function assertAccountEligible(context: AuthenticatedUserContext): void {
  if (context.restrictionCode) throw new RestrictedAccountError()
  if (!context.emailVerified) throw new EmailVerificationRequiredError()
}

/**
 * Thrown when a permission guard is called but the user's permissions
 * cannot yet be resolved (role → permission mapping not implemented).
 * Callers should treat this as "deny" and surface a distinct error state
 * during development rather than a generic 403 — it indicates missing
 * infrastructure, not a user mistake.
 */
export class PermissionsUnavailableError extends Error {
  readonly code = 'permissions-unavailable' as const
  constructor() {
    super(
      'Permission checks are not yet available. The role → permission ' +
        'mapping has not been implemented.'
    )
    this.name = 'PermissionsUnavailableError'
  }
}

/**
 * Thrown when the auth/database service failed. Distinct from
 * UnauthenticatedError — this is an infrastructure failure, not a user
 * problem. Callers should surface a 5xx or retry state, not redirect to
 * a login page.
 */
export class AuthServiceError extends Error {
  readonly code = 'auth-service-error' as const
  constructor(message = 'Authentication service unavailable.') {
    super(message)
    this.name = 'AuthServiceError'
  }
}

// -----------------------------------------------------------------------------
// Internal helper: load context or throw
// -----------------------------------------------------------------------------
// Centralizes the four-way narrowing so no guard re-implements it.
// -----------------------------------------------------------------------------

async function loadContextOrThrow(): Promise<AuthenticatedUserContext> {
  const result = await getUserAuthorizationContext()

  switch (result.status) {
    case 'authenticated':
      return result
    case 'unauthenticated':
      throw new UnauthenticatedError()
    case 'missing-profile':
      throw new MissingProfileError()
    case 'error':
      throw new AuthServiceError(result.message)
  }
}

// -----------------------------------------------------------------------------
// Authentication guard
// -----------------------------------------------------------------------------

/**
 * Ensures the request is from an authenticated user with a profile.
 * Returns the fully-loaded context so the caller can use `userId`,
 * `profile`, `roles`, `authContext` directly.
 *
 * Throws:
 *   - UnauthenticatedError   (no session)
 *   - MissingProfileError    (session but no profile row)
 *   - AuthServiceError       (auth/db infrastructure failure)
 */
export async function requireAuth(): Promise<AuthenticatedUserContext> {
  const context = await loadContextOrThrow()
  assertAccountEligible(context)
  return context
}

// -----------------------------------------------------------------------------
// Role guards
// -----------------------------------------------------------------------------

/**
 * Requires the user to have a specific role.
 * Throws ForbiddenError if not.
 *
 * Does NOT check resource ownership — role presence alone does not grant
 * access to any specific resource.
 */
export async function requireRole(
  role: UserRole
): Promise<AuthenticatedUserContext> {
  const ctx = await loadContextOrThrow()
  assertAccountEligible(ctx)
  if (!hasRole(ctx.authContext, role)) {
    throw new ForbiddenError(`Requires role: ${role}`)
  }
  return ctx
}

/**
 * Requires the user to have at least one of the given roles.
 */
export async function requireAnyRole(
  roles: readonly UserRole[]
): Promise<AuthenticatedUserContext> {
  const ctx = await loadContextOrThrow()
  assertAccountEligible(ctx)
  if (!hasAnyRole(ctx.authContext, roles)) {
    throw new ForbiddenError(`Requires one of: ${roles.join(', ')}`)
  }
  return ctx
}

/**
 * Requires the user to have every given role.
 * Rarely appropriate — kept for completeness and future composite
 * authorization rules (e.g. "trainer AND administrator" for a
 * moderation feature).
 */
export async function requireAllRoles(
  roles: readonly UserRole[]
): Promise<AuthenticatedUserContext> {
  const ctx = await loadContextOrThrow()
  assertAccountEligible(ctx)
  if (!hasAllRoles(ctx.authContext, roles)) {
    throw new ForbiddenError(`Requires all roles: ${roles.join(', ')}`)
  }
  return ctx
}

/**
 * Requires the user to be an administrator.
 * Delegates to `requireRole('administrator')` — no separate bypass path.
 */
export async function requireAdministrator(): Promise<AuthenticatedUserContext> {
  return requireRole('administrator')
}

// -----------------------------------------------------------------------------
// Permission guards
// -----------------------------------------------------------------------------
// ALL permission guards first check `permissionsResolved`. If false, they
// throw PermissionsUnavailableError BEFORE evaluating the permission —
// preventing any accidental "role implies permission" fall-through.
// -----------------------------------------------------------------------------

function ensurePermissionsResolved(ctx: AuthenticatedUserContext): void {
  if (ctx.permissionsResolved === false) {
    throw new PermissionsUnavailableError()
  }
}

/**
 * Requires a specific permission. Fails closed if permissions are not
 * yet resolvable (the context reports `permissionsResolved: false`).
 */
export async function requirePermission(
  permission: Permission
): Promise<AuthenticatedUserContext> {
  const ctx = await loadContextOrThrow()
  assertAccountEligible(ctx)
  ensurePermissionsResolved(ctx)
  if (!hasPermission(ctx.authContext, permission)) {
    throw new ForbiddenError(`Requires permission: ${permission}`)
  }
  return ctx
}

/**
 * Requires at least one of the given permissions.
 */
export async function requireAnyPermission(
  permissions: readonly Permission[]
): Promise<AuthenticatedUserContext> {
  const ctx = await loadContextOrThrow()
  assertAccountEligible(ctx)
  ensurePermissionsResolved(ctx)
  if (!hasAnyPermission(ctx.authContext, permissions)) {
    throw new ForbiddenError(
      `Requires one of: ${permissions.join(', ')}`
    )
  }
  return ctx
}

/**
 * Requires every given permission.
 */
export async function requireAllPermissions(
  permissions: readonly Permission[]
): Promise<AuthenticatedUserContext> {
  const ctx = await loadContextOrThrow()
  assertAccountEligible(ctx)
  ensurePermissionsResolved(ctx)
  if (!hasAllPermissions(ctx.authContext, permissions)) {
    throw new ForbiddenError(
      `Requires all permissions: ${permissions.join(', ')}`
    )
  }
  return ctx
}

// -----------------------------------------------------------------------------
// Utility: safe predicate (no throwing) for conditional UI in server comps
// -----------------------------------------------------------------------------

/**
 * Non-throwing variant for cases where you want to *conditionally render*
 * rather than *deny access*. Returns a boolean, never throws.
 *
 * Security warning: this is for UI decisions ONLY. It must not be used
 * as the sole gate for a sensitive operation — use the throwing guards
 * for that. UI hiding is not security.
 */
export async function can(
  check: { role: UserRole } | { permission: Permission }
): Promise<boolean> {
  const result = await getUserAuthorizationContext()
  if (result.status !== 'authenticated') return false
  if (result.restrictionCode || !result.emailVerified) return false
  if ('role' in check) {
    return hasRole(result.authContext, check.role)
  }
  // Permission check: fail closed if resolution unavailable
  if (result.permissionsResolved === false) return false
  return hasPermission(result.authContext, check.permission)
}

// -----------------------------------------------------------------------------
// Type re-exports for caller convenience
// -----------------------------------------------------------------------------

export type { AuthenticatedUserContext, AuthContext }