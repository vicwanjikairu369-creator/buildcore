import type { Permission } from "@/lib/auth/permissions";
import { PERMISSIONS } from "@/lib/auth/permissions";
import type { UserRole } from "@/lib/auth/roles";

const ROLE_PERMISSIONS: Record<UserRole, readonly Permission[]> = {
  customer: [
    "profile.read",
    "profile.update",
    "professionals.discover",
    "projects.read",
    "projects.create",
    "projects.update",
    "services.discover",
    "quotations.create",
    "quotations.read",
    "properties.discover",
    "courses.discover",
    "lessons.access",
    "conversations.read",
    "conversations.create",
    "messages.send",
  ],
  professional: [
    "profile.read",
    "profile.update",
    "professionals.discover",
    "professionals.manage",
    "projects.read",
    "projects.create",
    "projects.update",
    "services.discover",
    "services.manage",
    "quotations.read",
    "quotations.respond",
    "conversations.read",
    "conversations.create",
    "messages.send",
  ],
  contractor: [
    "profile.read",
    "profile.update",
    "professionals.discover",
    "projects.read",
    "projects.create",
    "projects.update",
    "services.discover",
    "quotations.read",
    "quotations.respond",
  ],
  supplier: [
    "profile.read",
    "profile.update",
    "suppliers.discover",
    "suppliers.manage",
    "catalog.manage",
    "orders.read",
    "orders.manage",
  ],
  property_owner: [
    "profile.read",
    "profile.update",
    "properties.discover",
    "properties.manage",
  ],
  property_agent: [
    "profile.read",
    "profile.update",
    "properties.discover",
    "properties.manage",
  ],
  student: [
    "profile.read",
    "profile.update",
    "courses.discover",
    "lessons.access",
  ],
  trainer: [
    "profile.read",
    "profile.update",
    "courses.discover",
    "courses.manage",
    "lessons.access",
    "learning.progress.manage",
    "assessments.manage",
  ],
  administrator: PERMISSIONS,
};

export function resolvePermissionsFromRoles(
  roles: readonly UserRole[]
): readonly Permission[] {
  const resolved = new Set<Permission>();
  for (const role of roles) {
    for (const permission of ROLE_PERMISSIONS[role] ?? []) {
      resolved.add(permission);
    }
  }
  return [...resolved];
}
