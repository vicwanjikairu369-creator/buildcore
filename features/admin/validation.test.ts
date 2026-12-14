import { describe, expect, it } from "vitest";
import { adminModerationSchema, validateAdminRoleMutation } from "./validation";

describe("central administration validation", () => {
  it("accepts ordinary role changes with an audited reason", () => {
    expect(validateAdminRoleMutation({
      action: "grant",
      role: "professional",
      reason: "Approved professional application",
    })).toEqual({
      ok: true,
      data: { action: "grant", role: "professional", reason: "Approved professional application" },
    });
  });

  it("rejects administrator elevation through the ordinary role workflow", () => {
    const result = validateAdminRoleMutation({
      action: "grant",
      role: "administrator",
      reason: "Testing elevation",
    });
    expect(result.ok).toBe(false);
  });

  it("rejects unknown roles and short reasons", () => {
    expect(validateAdminRoleMutation({ action: "revoke", role: "owner", reason: "x" }).ok).toBe(false);
  });

  it("accepts only supported moderation entities and actions", () => {
    expect(adminModerationSchema.safeParse({
      entity: "property",
      entityId: "00000000-0000-4000-8000-000000000001",
      action: "suspend",
      reason: "Listing failed moderation",
    }).success).toBe(true);
    expect(adminModerationSchema.safeParse({
      entity: "unknown",
      entityId: "00000000-0000-4000-8000-000000000001",
      action: "suspend",
      reason: "Listing failed moderation",
    }).success).toBe(false);
  });
});
