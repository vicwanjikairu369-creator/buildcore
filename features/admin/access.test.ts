import { describe, expect, it } from "vitest";
import { createVerifiedContext, isAdministrator } from "@/lib/auth/authorization";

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
});
