// =============================================================================
// BUILDCORE SOLUTIONS — Permission Definitions
//
// Central source of truth for platform permission identifiers.
// Framework-independent. Safe for both server and browser imports.
//
// Security note:
//   A Permission here is a *string identifier*, not a granted right.
//   Actual authorization decisions must be made server-side using trusted
//   role assignments and ownership checks. Never treat presence of a
//   permission string in client code as proof of authorization.
// =============================================================================

export const PERMISSIONS = [
  // ---- Profiles ----
  'profile.read',
  'profile.update',
  'profile.manage',

  // ---- Professionals ----
  'professionals.discover',
  'professionals.manage',
  'professionals.verify',

  // ---- Projects ----
  'projects.read',
  'projects.create',
  'projects.update',
  'projects.manage',
  'projects.delete',

  // ---- Services & quotations ----
  'services.discover',
  'services.manage',
  'quotations.create',
  'quotations.read',
  'quotations.respond',
  'quotations.manage',

  // ---- Suppliers ----
  'suppliers.discover',
  'suppliers.manage',
  'catalog.manage',
  'orders.read',
  'orders.manage',

  // ---- Properties ----
  'properties.discover',
  'properties.manage',

  // ---- Academy ----
  'courses.discover',
  'courses.manage',
  'lessons.access',
  'learning.progress.manage',
  'assessments.manage',

  // ---- Communication ----
  'conversations.read',
  'conversations.create',
  'messages.send',
  'messages.manage',

  // ---- Administration ----
  'users.manage',
  'roles.manage',
  'platform.settings.manage',
  'audit_logs.read',
] as const

export type Permission = (typeof PERMISSIONS)[number]

/**
 * Grouped views for UI and documentation. Each list is a subset of PERMISSIONS.
 * TypeScript will fail if any identifier here is not a valid Permission.
 */
export const PERMISSION_CATEGORIES = {
  profiles: ['profile.read', 'profile.update', 'profile.manage'],
  professionals: [
    'professionals.discover',
    'professionals.manage',
    'professionals.verify',
  ],
  projects: [
    'projects.read',
    'projects.create',
    'projects.update',
    'projects.manage',
    'projects.delete',
  ],
  services: [
    'services.discover',
    'services.manage',
    'quotations.create',
    'quotations.read',
    'quotations.respond',
    'quotations.manage',
  ],
  suppliers: [
    'suppliers.discover',
    'suppliers.manage',
    'catalog.manage',
    'orders.read',
    'orders.manage',
  ],
  properties: ['properties.discover', 'properties.manage'],
  academy: [
    'courses.discover',
    'courses.manage',
    'lessons.access',
    'learning.progress.manage',
    'assessments.manage',
  ],
  communication: [
    'conversations.read',
    'conversations.create',
    'messages.send',
    'messages.manage',
  ],
  administration: [
    'users.manage',
    'roles.manage',
    'platform.settings.manage',
    'audit_logs.read',
  ],
} as const satisfies Record<string, readonly Permission[]>

export type PermissionCategory = keyof typeof PERMISSION_CATEGORIES

/**
 * Human-readable labels for each permission.
 * Record<Permission, string> forces every new permission to ship with a label.
 */
export const PERMISSION_LABELS: Record<Permission, string> = {
  'profile.read': 'View profile',
  'profile.update': 'Update own profile',
  'profile.manage': 'Manage all profiles',

  'professionals.discover': 'Discover professionals',
  'professionals.manage': 'Manage professional accounts',
  'professionals.verify': 'Verify professional credentials',

  'projects.read': 'View projects',
  'projects.create': 'Create projects',
  'projects.update': 'Update projects',
  'projects.manage': 'Manage project settings',
  'projects.delete': 'Delete projects',

  'services.discover': 'Discover services',
  'services.manage': 'Manage service catalogue',
  'quotations.create': 'Create quotations',
  'quotations.read': 'View quotations',
  'quotations.respond': 'Respond to quotations',
  'quotations.manage': 'Manage all quotations',

  'suppliers.discover': 'Discover suppliers',
  'suppliers.manage': 'Manage supplier accounts',
  'catalog.manage': 'Manage product catalogue',
  'orders.read': 'View orders',
  'orders.manage': 'Manage orders',

  'properties.discover': 'Discover properties',
  'properties.manage': 'Manage property listings',

  'courses.discover': 'Discover courses',
  'courses.manage': 'Manage courses',
  'lessons.access': 'Access lessons',
  'learning.progress.manage': 'Manage learning progress',
  'assessments.manage': 'Manage assessments',

  'conversations.read': 'Read conversations',
  'conversations.create': 'Start conversations',
  'messages.send': 'Send messages',
  'messages.manage': 'Manage messages',

  'users.manage': 'Manage users',
  'roles.manage': 'Manage roles',
  'platform.settings.manage': 'Manage platform settings',
  'audit_logs.read': 'Read audit logs',
}

/**
 * Type guard: is the given value a valid Permission?
 * Safe to call with unknown / untrusted input.
 */
export function isPermission(value: unknown): value is Permission {
  return (
    typeof value === 'string' &&
    (PERMISSIONS as readonly string[]).includes(value)
  )
}

/**
 * Normalizes arbitrary input to a deduplicated, validated Permission[].
 * Invalid values are silently dropped — a malformed permission should not
 * crash a request. Callers should treat the result as "best known valid set".
 */
export function normalizePermissions(input: unknown): Permission[] {
  if (!Array.isArray(input)) return []
  const seen = new Set<Permission>()
  for (const v of input) {
    if (isPermission(v)) seen.add(v)
  }
  return Array.from(seen)
}

/**
 * Pure predicate: does the given set contain ALL required permissions?
 * NOT an authorization decision. The caller must verify the source of the
 * provided permissions.
 */
export function hasAllPermissions(
  granted: readonly Permission[],
  required: readonly Permission[]
): boolean {
  return required.every((p) => granted.includes(p))
}

/**
 * Pure predicate: does the given set contain AT LEAST ONE of the required
 * permissions? Useful for "any of these" checks (e.g. read OR manage).
 */
export function hasAnyPermission(
  granted: readonly Permission[],
  required: readonly Permission[]
): boolean {
  return required.some((p) => granted.includes(p))
}

/**
 * Runtime-safe category lookup. Returns the permission list for a category,
 * or an empty array for unknown categories.
 */
export function permissionsInCategory(category: string): readonly Permission[] {
  if (category in PERMISSION_CATEGORIES) {
    return PERMISSION_CATEGORIES[category as PermissionCategory]
  }
  return []
}