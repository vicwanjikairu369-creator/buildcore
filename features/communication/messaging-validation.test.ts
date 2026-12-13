import { describe, expect, it } from "vitest";
import {
  validateCreateConversation,
  validateCreateMessage,
  validateMembershipUpdate,
  validateNotificationPreferences,
  validateUpdateMessage,
} from "./messaging-validation";

describe("Unified messaging validation", () => {
  it("validates direct and group conversations", () => {
    expect(validateCreateConversation({
      kind: "direct",
      participantIds: ["00000000-0000-4000-8000-000000000001"],
    }).ok).toBe(true);
    expect(validateCreateConversation({
      kind: "group",
      title: "Project team",
      participantIds: [
        "00000000-0000-4000-8000-000000000001",
        "00000000-0000-4000-8000-000000000002",
      ],
    }).ok).toBe(true);
    expect(validateCreateConversation({ kind: "group", participantIds: [] }).ok).toBe(false);
  });

  it("validates message text, replies and idempotency", () => {
    expect(validateCreateMessage({
      content: "Please review the latest site plan.",
      parentMessageId: "00000000-0000-4000-8000-000000000003",
      idempotencyKey: "submit-123",
    }).ok).toBe(true);
    expect(validateCreateMessage({ content: "   " }).ok).toBe(false);
  });

  it("validates edit/delete and membership operations", () => {
    expect(validateUpdateMessage({ content: "Updated message" }).ok).toBe(true);
    expect(validateUpdateMessage({ deleted: true }).ok).toBe(true);
    expect(validateMembershipUpdate({
      userId: "00000000-0000-4000-8000-000000000001",
      role: "admin",
    }).ok).toBe(true);
  });

  it("validates notification preferences", () => {
    expect(validateNotificationPreferences({
      messageEnabled: false,
      projectEnabled: true,
    })).toMatchObject({
      ok: true,
      data: {
        message_enabled: false,
        project_enabled: true,
      },
    });
  });
});
