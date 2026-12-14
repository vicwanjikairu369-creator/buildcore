import { describe, expect, it } from "vitest";
import {
  createVerifiedContext,
  isAdministrator,
  canManageOwnedResource,
} from "@/lib/auth/authorization";
import { resolvePermissionsFromRoles } from "@/lib/auth/permission-resolution";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { loginRedirectPath, safeRedirectPath } from "@/lib/auth/redirects";
import { USER_ROLES } from "@/lib/auth/roles";

describe("BuildCore admin access", () => {
  it("allows an explicitly verified administrator", () => {
    const context = createVerifiedContext({
      userId: "00000000-0000-4000-8000-000000000001",
      roles: ["administrator"],
      permissions: [],
    });
    expect(isAdministrator(context)).toBe(true);
  });

  it("denies ordinary and unrecognized roles", () => {
    const ordinary = createVerifiedContext({
      userId: "00000000-0000-4000-8000-000000000002",
      roles: ["customer", "professional"],
      permissions: [],
    });
    const unrecognized = createVerifiedContext({
      userId: "00000000-0000-4000-8000-000000000003",
      roles: ["not-an-admin"],
      permissions: [],
    });
    expect(isAdministrator(ordinary)).toBe(false);
    expect(isAdministrator(unrecognized)).toBe(false);
  });

  it("denies an unverified context", () => {
    expect(isAdministrator({ verified: false, reason: "no-session" })).toBe(false);
  });

  it("does not treat authentication as administrator access", () => {
    const authenticatedCustomer = createVerifiedContext({
      userId: "00000000-0000-4000-8000-000000000004",
      roles: ["customer"],
      permissions: resolvePermissionsFromRoles(["customer"]),
    });
    expect(isAdministrator(authenticatedCustomer)).toBe(false);
  });

  it("resolves permissions only from persisted trusted roles", () => {
    const customer = resolvePermissionsFromRoles(["customer"]);
    const administrator = resolvePermissionsFromRoles(["administrator"]);

    expect(customer).toContain("profile.update");
    expect(customer).not.toContain("users.manage");
    expect(administrator).toContain("users.manage");
    expect(administrator).toContain("roles.manage");
  });

  it("has permission mappings for every persisted migration role", () => {
    for (const role of USER_ROLES) {
      expect(() => resolvePermissionsFromRoles([role])).not.toThrow();
    }
  });

  it("allows only the owner or administrator to manage a resource", () => {
    const owner = createVerifiedContext({
      userId: "00000000-0000-4000-8000-000000000010",
      roles: ["professional"],
      permissions: resolvePermissionsFromRoles(["professional"]),
    });
    const admin = createVerifiedContext({
      userId: "00000000-0000-4000-8000-000000000011",
      roles: ["administrator"],
      permissions: resolvePermissionsFromRoles(["administrator"]),
    });
    const stranger = createVerifiedContext({
      userId: "00000000-0000-4000-8000-000000000012",
      roles: ["customer"],
      permissions: resolvePermissionsFromRoles(["customer"]),
    });

    expect(canManageOwnedResource(owner, "00000000-0000-4000-8000-000000000010")).toBe(true);
    expect(canManageOwnedResource(admin, "00000000-0000-4000-8000-000000000010")).toBe(true);
    expect(canManageOwnedResource(stranger, "00000000-0000-4000-8000-000000000010")).toBe(false);
  });

  it("verifies repaired navigation destinations exist", () => {
    expect(existsSync(join(process.cwd(), "app", "(public)", "terms", "page.tsx"))).toBe(true);
    expect(existsSync(join(process.cwd(), "app", "(public)", "privacy", "page.tsx"))).toBe(true);
  });

  it("rejects protocol-relative and control-character redirects", () => {
    expect(safeRedirectPath("/dashboard")).toBe("/dashboard");
    expect(safeRedirectPath("//evil.example")).toBeNull();
    expect(safeRedirectPath("/\\evil.example")).toBeNull();
    expect(safeRedirectPath("/dashboard\n")).toBeNull();
  });

  it("builds safe login redirects and avoids open redirects", () => {
    expect(loginRedirectPath("/projects")).toBe("/login?next=%2Fprojects");
    expect(loginRedirectPath("//evil.example")).toBe("/login");
  });
});
