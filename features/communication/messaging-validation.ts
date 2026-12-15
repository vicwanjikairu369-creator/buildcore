import { z } from "zod";

export interface CreateConversationInput {
  readonly kind: "direct" | "group";
  readonly title?: string;
  readonly participantIds: readonly string[];
  readonly contextType?: "project" | "enquiry";
  readonly contextId?: string;
}

export function contextParticipantIdsAllowed(
  participantIds: readonly string[],
  allowedUserIds: readonly string[]
): boolean {
  const allowed = new Set(allowedUserIds);
  return participantIds.every((participantId) => allowed.has(participantId));
}

export function validateCreateConversation(input: unknown):
  | { ok: true; data: CreateConversationInput }
  | { ok: false; issues: readonly { path: string; message: string }[] } {
  const schema = z.object({
    kind: z.enum(["direct", "group"]),
    title: z.string().trim().min(1).max(200).optional(),
    participantIds: z.array(z.string().uuid()).max(100).default([]),
    contextType: z.enum(["project", "enquiry"]).optional(),
    contextId: z.string().uuid().optional(),
  }).strict().superRefine((value, ctx) => {
    if (value.kind === "group" && !value.title) {
      ctx.addIssue({ code: "custom", path: ["title"], message: "Group conversations require a title." });
    }
    if (value.kind === "direct" && value.participantIds.length !== 1) {
      ctx.addIssue({ code: "custom", path: ["participantIds"], message: "Direct conversations require exactly one participant." });
    }
    if ((value.contextType && !value.contextId) || (!value.contextType && value.contextId)) {
      ctx.addIssue({ code: "custom", path: ["contextId"], message: "Context type and context ID must be provided together." });
    }
  });
  const result = schema.safeParse(input);
  if (!result.success) {
    return { ok: false, issues: result.error.issues.map((issue) => ({ path: issue.path.join("."), message: issue.message })) };
  }
  return { ok: true, data: result.data };
}

export function validateCreateMessage(input: unknown):
  | { ok: true; data: { content: string; parentMessageId?: string; idempotencyKey?: string } }
  | { ok: false; issues: readonly { path: string; message: string }[] } {
  const schema = z.object({
    content: z.string().trim().min(1, "Message is required.").max(10000),
    parentMessageId: z.string().uuid().optional(),
    idempotencyKey: z.string().trim().min(1).max(100).optional(),
  }).strict();
  const result = schema.safeParse(input);
  if (!result.success) {
    return { ok: false, issues: result.error.issues.map((issue) => ({ path: issue.path.join("."), message: issue.message })) };
  }
  return { ok: true, data: result.data };
}

export function validateUpdateMessage(input: unknown):
  | { ok: true; data: { content?: string; deleted?: boolean } }
  | { ok: false; issues: readonly { path: string; message: string }[] } {
  const schema = z.object({
    content: z.string().trim().min(1).max(10000).optional(),
    deleted: z.boolean().optional(),
  }).strict().refine((value) => value.content !== undefined || value.deleted === true, "Provide content or confirm deletion.");
  const result = schema.safeParse(input);
  if (!result.success) {
    return { ok: false, issues: result.error.issues.map((issue) => ({ path: issue.path.join("."), message: issue.message })) };
  }
  return { ok: true, data: result.data };
}

export function validateMembershipUpdate(input: unknown):
  | { ok: true; data: { userId: string; role?: "owner" | "admin" | "member"; status?: "active" | "left" | "removed" } }
  | { ok: false; issues: readonly { path: string; message: string }[] } {
  const schema = z.object({
    userId: z.string().uuid(),
    role: z.enum(["owner", "admin", "member"]).optional(),
    status: z.enum(["active", "left", "removed"]).optional(),
  }).strict().refine((value) => value.role !== undefined || value.status !== undefined, "Provide a role or status.");
  const result = schema.safeParse(input);
  if (!result.success) {
    return { ok: false, issues: result.error.issues.map((issue) => ({ path: issue.path.join("."), message: issue.message })) };
  }
  return { ok: true, data: result.data };
}

export function validateNotificationPreferences(input: unknown):
  | { ok: true; data: Record<"in_app_enabled" | "message_enabled" | "enquiry_enabled" | "project_enabled" | "announcement_enabled" | "document_enabled" | "quotation_enabled" | "admin_enabled", boolean> }
  | { ok: false; issues: readonly { path: string; message: string }[] } {
  const schema = z.object({
    inAppEnabled: z.boolean().optional(),
    messageEnabled: z.boolean().optional(),
    enquiryEnabled: z.boolean().optional(),
    projectEnabled: z.boolean().optional(),
    announcementEnabled: z.boolean().optional(),
    documentEnabled: z.boolean().optional(),
    quotationEnabled: z.boolean().optional(),
    adminEnabled: z.boolean().optional(),
  }).strict().refine((value) => Object.keys(value).length > 0, "Provide at least one preference.");
  const result = schema.safeParse(input);
  if (!result.success) {
    return { ok: false, issues: result.error.issues.map((issue) => ({ path: issue.path.join("."), message: issue.message })) };
  }
  const mapping: Record<string, string> = {
    inAppEnabled: "in_app_enabled",
    messageEnabled: "message_enabled",
    enquiryEnabled: "enquiry_enabled",
    projectEnabled: "project_enabled",
    announcementEnabled: "announcement_enabled",
    documentEnabled: "document_enabled",
    quotationEnabled: "quotation_enabled",
    adminEnabled: "admin_enabled",
  };
  const data: Record<string, boolean> = {};
  for (const [key, value] of Object.entries(result.data)) {
    const mappedKey = mapping[key];
    if (mappedKey) data[mappedKey] = value;
  }
  return { ok: true, data: data as Record<"in_app_enabled" | "message_enabled" | "enquiry_enabled" | "project_enabled" | "announcement_enabled" | "document_enabled" | "quotation_enabled" | "admin_enabled", boolean> };
}
