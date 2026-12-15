import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "./route";

const { getUserAuthorizationContext } = vi.hoisted(() => ({
  getUserAuthorizationContext: vi.fn(),
}));

vi.mock("@/lib/auth/get-user-context", () => ({
  getUserAuthorizationContext,
}));

const profile = {
  id: "user-1",
  displayName: "Test User",
  username: null,
  avatarUrl: null,
  bio: null,
  country: null,
  city: null,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

function authenticated(overrides: Record<string, unknown> = {}) {
  return {
    status: "authenticated",
    userId: "user-1",
    email: "user@example.test",
    emailVerified: true,
    accountPurpose: null,
    restrictionCode: null,
    profile,
    roles: ["customer"],
    permissions: [],
    permissionsResolved: true,
    authContext: { verified: true, userId: "user-1", roles: ["customer"], permissions: [] },
    ...overrides,
  };
}

describe("GET /api/auth/workspace", () => {
  beforeEach(() => {
    getUserAuthorizationContext.mockReset();
  });

  it("resolves a newly provisioned customer instead of returning the prior generic 403", async () => {
    getUserAuthorizationContext.mockResolvedValue(authenticated());

    const response = await GET();

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      ok: true,
      data: { destination: "/dashboard" },
    });
  });

  it("routes a professional applicant to onboarding, not the professional workspace", async () => {
    getUserAuthorizationContext.mockResolvedValue(authenticated({
      accountPurpose: "professional",
    }));

    const response = await GET();

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      data: { destination: "/onboarding/professional" },
    });
  });

  it("recovers a signed-in account that has no role without denying the workspace", async () => {
    getUserAuthorizationContext.mockResolvedValue(authenticated({
      roles: [],
      authContext: { verified: true, userId: "user-1", roles: [], permissions: [] },
    }));

    const response = await GET();

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      data: { destination: "/onboarding/customer" },
    });
  });

  it("requires email confirmation before entering a workspace", async () => {
    getUserAuthorizationContext.mockResolvedValue(authenticated({
      emailVerified: false,
    }));

    const response = await GET();

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      data: { destination: "/verify-email" },
    });
  });

  it("sends a customer with incomplete profile details to onboarding", async () => {
    getUserAuthorizationContext.mockResolvedValue(authenticated({
      profile: { ...profile, displayName: " " },
    }));

    const response = await GET();

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      data: { destination: "/onboarding/customer" },
    });
  });

  it.each([
    [["administrator"], "/admin"],
    [["professional"], "/professional"],
  ])("routes trusted role assignments %# to the correct workspace", async (roles, destination) => {
    getUserAuthorizationContext.mockResolvedValue(authenticated({ roles }));

    const response = await GET();

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({ data: { destination } });
  });

  it("reports an expired session as unauthenticated", async () => {
    getUserAuthorizationContext.mockResolvedValue({
      status: "unauthenticated",
      reason: "no-session",
    });

    const response = await GET();

    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toMatchObject({ code: "unauthenticated" });
  });

  it("returns a recoverable status for a missing profile", async () => {
    getUserAuthorizationContext.mockResolvedValue({
      status: "missing-profile",
      userId: "user-1",
      email: "user@example.test",
      reason: "profile-not-found",
    });

    const response = await GET();

    expect(response.status).toBe(409);
    await expect(response.json()).resolves.toMatchObject({
      code: "account_setup_required",
      data: { destination: "/account/recovery" },
    });
  });

  it("does not misreport a data-service failure as a 403", async () => {
    getUserAuthorizationContext.mockResolvedValue({
      status: "error",
      reason: "database-error",
      message: "private database detail",
    });

    const response = await GET();

    expect(response.status).toBe(503);
    await expect(response.json()).resolves.toEqual({
      ok: false,
      code: "workspace_unavailable",
    });
  });

  it("returns a distinct restricted-account response with its recovery destination", async () => {
    getUserAuthorizationContext.mockResolvedValue(authenticated({
      restrictionCode: "suspended",
    }));

    const response = await GET();

    expect(response.status).toBe(403);
    await expect(response.json()).resolves.toMatchObject({
      code: "account_restricted",
      data: { destination: "/account/restricted" },
    });
  });
});
