// =============================================================================
// BUILDCORE SOLUTIONS — Role Definitions
// 
// Central source of truth for platform roles.
// Framework-independent. Safe for both server and browser imports.
// 
// Security note:
//   Roles defined here are NOT proof of authorization. Any role value
//   arriving from the browser must be re-validated server-side against
//   trusted data (JWT claims, database rows) before acting on it.
// =============================================================================

export const USER_ROLES = [
  'customer',
  'professional',
  'contractor',
  'supplier',
  'property_owner',
  'property_agent',
  'student',
  'trainer',
  'administrator',
] as const

export type UserRole = (typeof USER_ROLES)[number]

/**
 * Human-readable labels for each role.
 * Keyed by UserRole so any missing entry is caught by TypeScript at compile time.
 */
export const ROLE_LABELS: Record<UserRole, string> = {
  customer: 'Customer',
  professional: 'Professional',
  contractor: 'Contractor',
  supplier: 'Supplier',
  property_owner: 'Property Owner',
  property_agent: 'Property Agent',
  student: 'Student',
  trainer: 'Trainer',
  administrator: 'Administrator',
}

/**
 * Type guard: is the given value a valid UserRole?
 * Safe to call with unknown / untrusted input (e.g. request payloads).
 */
export function isUserRole(value: unknown): value is UserRole {
  return typeof value === 'string' && (USER_ROLES as readonly string[]).includes(value)
}

/**
 * Returns a deduplicated, validated list of roles from arbitrary input.
 * Invalid values are silently dropped. This is intentional: callers
 * (e.g. parsers for JWT claims or database rows) should not crash on
 * unexpected data, and undefined values should not enter the app.
 */
export function normalizeRoles(input: unknown): UserRole[] {
  if (!Array.isArray(input)) return []
  const seen = new Set<UserRole>()
  for (const v of input) {
    if (isUserRole(v)) seen.add(v)
  }
  return Array.from(seen)
}

/**
 * Returns true if the provided roles include at least one of the required roles.
 * This is a pure predicate. It is NOT an authorization decision — the caller
 * must still verify that the `roles` array came from a trusted source.
 */
export function hasAnyRole(
  roles: readonly UserRole[],
  required: readonly UserRole[]
): boolean {
  return required.some((r) => roles.includes(r))
}