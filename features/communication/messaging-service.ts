import { createServerClient } from "@/lib/supabase/server";
import {
  validateCreateConversation,
  validateCreateMessage,
  validateMembershipUpdate,
  validateNotificationPreferences,
  validateUpdateMessage,
  contextParticipantIdsAllowed,
} from "./messaging-validation";

export type MessagingErrorCode =
  | "unauthenticated"
  | "forbidden"
  | "not-found"
  | "invalid-data"
  | "database-error";

export interface MessagingError {
  readonly ok: false;
  readonly code: MessagingErrorCode;
  readonly message: string;
  readonly issues?: readonly { path: string; message: string }[];
}
export type MessagingResult<T> =
  | { readonly ok: true; readonly data: T }
  | MessagingError;

export interface MessagingConversation {
  readonly id: string;
  readonly type: "direct" | "group";
  readonly title: string;
  readonly contextType?: string;
  readonly contextId?: string;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly unreadCount: number;
  readonly latestMessageText?: string;
  readonly latestMessageAt?: string;
  readonly participants: readonly { userId: string; role: string; status: string }[];
}

export interface MessagingMessage {
  readonly id: string;
  readonly conversationId: string;
  readonly senderId: string;
  readonly content: string;
  readonly parentMessageId?: string;
  readonly createdAt: string;
  readonly editedAt?: string;
  readonly deletedAt?: string;
  readonly attachments: readonly MessagingAttachment[];
}

export interface MessagingAttachment {
  readonly id: string;
  readonly messageId: string;
  readonly originalFilename: string;
  readonly storagePath: string;
  readonly mimeType: string;
  readonly sizeBytes: number;
  readonly status: "pending" | "ready" | "failed" | "restricted";
  readonly createdAt: string;
}

function error(code: MessagingErrorCode, message: string, issues?: readonly { path: string; message: string }[]): MessagingError {
  return { ok: false, code, message, issues };
}

async function authUser(supabase: Awaited<ReturnType<typeof createServerClient>>) {
  const { data, error: authError } = await supabase.auth.getUser();
  if (authError || !data.user) return null;
  return data.user.id;
}

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

async function isMember(
  supabase: Awaited<ReturnType<typeof createServerClient>>,
  conversationId: string,
  userId: string
): Promise<
  | { readonly ok: true; readonly member: boolean }
  | { readonly ok: false }
> {
  const { data, error: membershipError } = await supabase.rpc(
    "is_conversation_member",
    { p_conversation_id: conversationId, p_user_id: userId }
  );
  if (membershipError) return { ok: false };
  return { ok: true, member: data === true };
}

export async function listMessagingConversations(
  search = "",
  limit = 30,
  offset = 0
): Promise<MessagingResult<readonly MessagingConversation[]>> {
  if (!Number.isInteger(limit) || limit < 1 || limit > 100 || !Number.isInteger(offset) || offset < 0) {
    return error("invalid-data", "Invalid pagination.");
  }
  const supabase = await createServerClient();
  const userId = await authUser(supabase);
  if (!userId) return error("unauthenticated", "You must be logged in.");
  const { data: memberships, error: memberError } = await supabase
    .from("conversation_members")
    .select("conversation_id,role,status")
    .eq("user_id", userId)
    .eq("status", "active")
    .order("joined_at", { ascending: false })
    .range(offset, offset + limit - 1);
  if (memberError) return error("database-error", "Could not load conversations.");
  const conversations: MessagingConversation[] = [];
  for (const membership of memberships ?? []) {
    const conversationId = String(membership.conversation_id);
    const { data: conversation } = await supabase
      .from("conversations")
      .select("id,type,title,context_type,context_id,created_at,updated_at")
      .eq("id", conversationId)
      .is("archived_at", null)
      .maybeSingle();
    if (!conversation) continue;
    if (search && !(String(conversation.title ?? "").toLowerCase().includes(search.trim().toLowerCase()))) continue;
    const [{ data: participants }, { data: latest }, { data: unread }] = await Promise.all([
      supabase
        .from("conversation_members")
        .select("user_id,role,status")
        .eq("conversation_id", conversationId)
        .eq("status", "active"),
      supabase
        .from("messages")
        .select("content,created_at")
        .eq("conversation_id", conversationId)
        .is("deleted_at", null)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
      supabase.rpc("messaging_unread_count", { p_conversation_id: conversationId }),
    ]);
    conversations.push({
      id: String(conversation.id),
      type: conversation.type as "direct" | "group",
      title: String(conversation.title ?? "Conversation"),
      contextType: conversation.context_type == null ? undefined : String(conversation.context_type),
      contextId: conversation.context_id == null ? undefined : String(conversation.context_id),
      createdAt: String(conversation.created_at),
      updatedAt: String(conversation.updated_at),
      unreadCount: typeof unread === "number" ? unread : Number(unread ?? 0),
      latestMessageText: latest?.content == null ? undefined : String(latest.content),
      latestMessageAt: latest?.created_at == null ? undefined : String(latest.created_at),
      participants: (participants ?? []).map((participant) => ({
        userId: String(participant.user_id),
        role: String(participant.role),
        status: String(participant.status),
      })),
    });
  }
  return { ok: true, data: conversations };
}

export async function createMessagingConversation(input: unknown): Promise<MessagingResult<MessagingConversation>> {
  const supabase = await createServerClient();
  const userId = await authUser(supabase);
  if (!userId) return error("unauthenticated", "You must be logged in.");
  const validation = validateCreateConversation(input);
  if (!validation.ok) return error("invalid-data", "Please correct the conversation.", validation.issues);
  const data = validation.data;
  if (data.participantIds.includes(userId)) return error("invalid-data", "The creator cannot be included in participant IDs.");

  if (data.contextType === "project") {
    const { data: project, error: projectError } = await supabase
      .from("projects")
      .select("owner_id")
      .eq("id", data.contextId!)
      .maybeSingle();
    if (projectError) return error("database-error", "Could not verify project conversation participants.");
    if (!project) return error("not-found", "Project not found.");

    const { data: members, error: membersError } = await supabase
      .from("project_members")
      .select("user_id")
      .eq("project_id", data.contextId!)
      .eq("status", "active")
    if (membersError) return error("database-error", "Could not verify project conversation participants.");
    const allowedUserIds = [
      String(project.owner_id),
      ...(members ?? []).map((member) => String(member.user_id)),
    ];
    if (
      !contextParticipantIdsAllowed([userId, ...data.participantIds], allowedUserIds)
    ) {
      return error("forbidden", "All conversation participants must belong to the project.");
    }
  }
  if (data.contextType === "enquiry") {
    const { data: enquiry, error: enquiryError } = await supabase
      .from("service_enquiries")
      .select("customer_user_id,professional_user_id,assigned_provider_user_id,assigned_team_member_user_id")
      .eq("id", data.contextId!)
      .maybeSingle();
    if (enquiryError) return error("database-error", "Could not verify enquiry conversation participants.");
    if (!enquiry) return error("not-found", "Enquiry not found.");
    const allowedUserIds = [
      String(enquiry.customer_user_id),
      String(enquiry.professional_user_id),
      ...(enquiry.assigned_provider_user_id ? [String(enquiry.assigned_provider_user_id)] : []),
      ...(enquiry.assigned_team_member_user_id ? [String(enquiry.assigned_team_member_user_id)] : []),
    ];
    if (
      !contextParticipantIdsAllowed([userId, ...data.participantIds], allowedUserIds)
    ) {
      return error("forbidden", "All conversation participants must belong to the enquiry.");
    }
  }

  if (data.kind === "direct") {
    const targetId = data.participantIds[0];
    if (!targetId) return error("invalid-data", "A direct participant is required.");
    const { data: ownMemberships } = await supabase
      .from("conversation_members")
      .select("conversation_id")
      .eq("user_id", userId)
      .eq("status", "active");
    for (const ownMembership of ownMemberships ?? []) {
      const conversationId = String(ownMembership.conversation_id);
      const { data: conversation } = await supabase
        .from("conversations")
        .select("id,type")
        .eq("id", conversationId)
        .eq("type", "direct")
        .maybeSingle();
      if (!conversation) continue;
      const { data: targetMembership } = await supabase
        .from("conversation_members")
        .select("id")
        .eq("conversation_id", conversationId)
        .eq("user_id", targetId)
        .eq("status", "active")
        .maybeSingle();
      if (targetMembership) {
        return listMessagingConversation(conversationId, userId);
      }
    }
  }

  const { data: conversation, error: conversationError } = await supabase
    .from("conversations")
    .insert({
      type: data.kind,
      title: data.kind === "group" ? data.title : null,
      created_by: userId,
      context_type: data.contextType ?? null,
      context_id: data.contextId ?? null,
    })
    .select("id,type,title,context_type,context_id,created_at,updated_at")
    .single();
  if (conversationError || !conversation) return error("database-error", "Could not create the conversation.");
  const members = [
    { conversation_id: conversation.id, user_id: userId, role: "owner", status: "active" },
    ...data.participantIds.map((participantId) => ({
      conversation_id: conversation.id,
      user_id: participantId,
      role: "member",
      status: "active",
    })),
  ];
  const { error: membersError } = await supabase.from("conversation_members").insert(members);
  if (membersError) {
    await supabase.from("conversations").delete().eq("id", conversation.id);
    return error("database-error", "Could not add conversation participants.");
  }
  return listMessagingConversation(String(conversation.id), userId);
}

async function listMessagingConversation(conversationId: string, userId: string): Promise<MessagingResult<MessagingConversation>> {
  const supabase = await createServerClient();
  if (!isUuid(conversationId)) return error("invalid-data", "Invalid conversation ID.");
  const membership = await isMember(supabase, conversationId, userId);
  if (!membership.ok) return error("database-error", "Could not verify conversation membership.");
  if (!membership.member) return error("forbidden", "Conversation membership is required.");
  const { data: conversation, error: conversationError } = await supabase
    .from("conversations")
    .select("id,type,title,context_type,context_id,created_at,updated_at")
    .eq("id", conversationId)
    .is("archived_at", null)
    .maybeSingle();
  if (conversationError) return error("database-error", "Could not load the conversation.");
  if (!conversation) return error("not-found", "Conversation not found.");
  const [{ data: participants }, { data: unread }] = await Promise.all([
    supabase.from("conversation_members").select("user_id,role,status").eq("conversation_id", conversationId).eq("status", "active"),
    supabase.rpc("messaging_unread_count", { p_conversation_id: conversationId }),
  ]);
  return {
    ok: true,
    data: {
      id: String(conversation.id),
      type: conversation.type as "direct" | "group",
      title: String(conversation.title ?? "Conversation"),
      contextType: conversation.context_type == null ? undefined : String(conversation.context_type),
      contextId: conversation.context_id == null ? undefined : String(conversation.context_id),
      createdAt: String(conversation.created_at),
      updatedAt: String(conversation.updated_at),
      unreadCount: typeof unread === "number" ? unread : Number(unread ?? 0),
      participants: (participants ?? []).map((participant) => ({
        userId: String(participant.user_id),
        role: String(participant.role),
        status: String(participant.status),
      })),
    },
  };
}

export async function listMessagingMessages(
  conversationId: string,
  limit = 30,
  cursor?: string
): Promise<MessagingResult<readonly MessagingMessage[]>> {
  if (!isUuid(conversationId)) return error("invalid-data", "Invalid conversation ID.");
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) return error("invalid-data", "Invalid pagination.");
  const supabase = await createServerClient();
  const userId = await authUser(supabase);
  if (!userId) return error("unauthenticated", "You must be logged in.");
  const membership = await isMember(supabase, conversationId, userId);
  if (!membership.ok) return error("database-error", "Could not verify conversation membership.");
  if (!membership.member) return error("forbidden", "Conversation membership is required.");
  let query = supabase
    .from("messages")
    .select("id,conversation_id,sender_id,content,parent_message_id,created_at,edited_at,deleted_at")
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (cursor) query = query.lt("created_at", cursor);
  const { data: messages, error: messagesError } = await query;
  if (messagesError) return error("database-error", "Could not load messages.");
  const result: MessagingMessage[] = [];
  for (const message of messages ?? []) {
    const { data: attachments } = await supabase
      .from("message_attachments")
      .select("*")
      .eq("message_id", message.id);
    result.push({
      id: String(message.id),
      conversationId: String(message.conversation_id),
      senderId: String(message.sender_id),
      content: String(message.deleted_at == null ? message.content : "This message was deleted."),
      parentMessageId: message.parent_message_id == null ? undefined : String(message.parent_message_id),
      createdAt: String(message.created_at),
      editedAt: message.edited_at == null ? undefined : String(message.edited_at),
      deletedAt: message.deleted_at == null ? undefined : String(message.deleted_at),
      attachments: (attachments ?? []).map((attachment) => ({
        id: String(attachment.id),
        messageId: String(attachment.message_id),
        originalFilename: String(attachment.original_filename),
        storagePath: String(attachment.storage_path),
        mimeType: String(attachment.mime_type),
        sizeBytes: Number(attachment.size_bytes),
        status: attachment.status as MessagingAttachment["status"],
        createdAt: String(attachment.created_at),
      })),
    });
  }
  return { ok: true, data: result.reverse() };
}

export async function sendMessagingMessage(
  conversationId: string,
  input: unknown
): Promise<MessagingResult<MessagingMessage>> {
  if (!isUuid(conversationId)) return error("invalid-data", "Invalid conversation ID.");
  const supabase = await createServerClient();
  const userId = await authUser(supabase);
  if (!userId) return error("unauthenticated", "You must be logged in.");
  const membership = await isMember(supabase, conversationId, userId);
  if (!membership.ok) return error("database-error", "Could not verify conversation membership.");
  if (!membership.member) return error("forbidden", "Conversation membership is required.");
  const validation = validateCreateMessage(input);
  if (!validation.ok) return error("invalid-data", "Please correct the message.", validation.issues);
  const data = validation.data;

  if (data.idempotencyKey) {
    const { data: existing } = await supabase
      .from("messages")
      .select("id,conversation_id,sender_id,content,parent_message_id,created_at,edited_at,deleted_at")
      .eq("sender_id", userId)
      .eq("conversation_id", conversationId)
      .eq("idempotency_key", data.idempotencyKey)
      .maybeSingle();
    if (existing) {
      return {
        ok: true,
        data: {
          id: String(existing.id),
          conversationId: String(existing.conversation_id),
          senderId: String(existing.sender_id),
          content: String(existing.deleted_at == null ? existing.content : "This message was deleted."),
          parentMessageId: existing.parent_message_id == null ? undefined : String(existing.parent_message_id),
          createdAt: String(existing.created_at),
          editedAt: existing.edited_at == null ? undefined : String(existing.edited_at),
          deletedAt: existing.deleted_at == null ? undefined : String(existing.deleted_at),
          attachments: [],
        },
      };
    }
  }

  if (data.parentMessageId) {
    const { data: parent } = await supabase
      .from("messages")
      .select("id")
      .eq("id", data.parentMessageId)
      .eq("conversation_id", conversationId)
      .is("deleted_at", null)
      .maybeSingle();
    if (!parent) return error("invalid-data", "Reply target must belong to this conversation.");
  }
  const { data: inserted, error: insertError } = await supabase
    .from("messages")
    .insert({
      conversation_id: conversationId,
      sender_id: userId,
      content: data.content,
      message_type: "text",
      parent_message_id: data.parentMessageId ?? null,
      idempotency_key: data.idempotencyKey ?? null,
    })
    .select("id,conversation_id,sender_id,content,parent_message_id,created_at,edited_at,deleted_at")
    .single();
  if (insertError || !inserted) return error("database-error", "Could not send the message.");

  await supabase
    .from("conversations")
    .update({ updated_at: new Date().toISOString() })
    .eq("id", conversationId);
  const { error: notificationError } = await supabase.rpc("messaging_notify_conversation", {
    p_conversation_id: conversationId,
    p_message_id: inserted.id,
    p_title: "New message",
    p_description: data.parentMessageId ? "A participant replied to a conversation." : "A participant sent a new message.",
  });
  if (notificationError) {
    console.error("[messaging] notification dispatch failed", {
      errorCode: notificationError.code,
    });
  }
  return {
    ok: true,
    data: {
      id: String(inserted.id),
      conversationId: String(inserted.conversation_id),
      senderId: String(inserted.sender_id),
      content: String(inserted.content),
      parentMessageId: inserted.parent_message_id == null ? undefined : String(inserted.parent_message_id),
      createdAt: String(inserted.created_at),
      editedAt: inserted.edited_at == null ? undefined : String(inserted.edited_at),
      deletedAt: inserted.deleted_at == null ? undefined : String(inserted.deleted_at),
      attachments: [],
    },
  };
}

export async function updateMessagingMessage(
  conversationId: string,
  messageId: string,
  input: unknown
): Promise<MessagingResult<MessagingMessage>> {
  if (!isUuid(conversationId) || !isUuid(messageId)) return error("invalid-data", "Invalid conversation or message ID.");
  const supabase = await createServerClient();
  const userId = await authUser(supabase);
  if (!userId) return error("unauthenticated", "You must be logged in.");
  const membership = await isMember(supabase, conversationId, userId);
  if (!membership.ok) return error("database-error", "Could not verify conversation membership.");
  if (!membership.member) return error("forbidden", "Conversation membership is required.");
  const validation = validateUpdateMessage(input);
  if (!validation.ok) return error("invalid-data", "Please correct the message.", validation.issues);
  const data = validation.data;
  const updates: Record<string, unknown> = {};
  if (data.content !== undefined) updates.content = data.content;
  if (data.deleted === true) updates.deleted_at = new Date().toISOString();
  const { data: updated, error: updateError } = await supabase
    .from("messages")
    .update(updates)
    .eq("id", messageId)
    .eq("conversation_id", conversationId)
    .eq("sender_id", userId)
    .select("id,conversation_id,sender_id,content,parent_message_id,created_at,edited_at,deleted_at")
    .maybeSingle();
  if (updateError) return error("database-error", "Could not update the message.");
  if (!updated) return error("forbidden", "Only the message author can edit or delete it.");
  return {
    ok: true,
    data: {
      id: String(updated.id),
      conversationId: String(updated.conversation_id),
      senderId: String(updated.sender_id),
      content: String(updated.deleted_at == null ? updated.content : "This message was deleted."),
      parentMessageId: updated.parent_message_id == null ? undefined : String(updated.parent_message_id),
      createdAt: String(updated.created_at),
      editedAt: updated.edited_at == null ? undefined : String(updated.edited_at),
      deletedAt: updated.deleted_at == null ? undefined : String(updated.deleted_at),
      attachments: [],
    },
  };
}

export async function markMessagingConversationRead(conversationId: string): Promise<MessagingResult<{ readAt: string }>> {
  if (!isUuid(conversationId)) return error("invalid-data", "Invalid conversation ID.");
  const supabase = await createServerClient();
  const userId = await authUser(supabase);
  if (!userId) return error("unauthenticated", "You must be logged in.");
  const membership = await isMember(supabase, conversationId, userId);
  if (!membership.ok) return error("database-error", "Could not verify conversation membership.");
  if (!membership.member) return error("forbidden", "Conversation membership is required.");
  const { data, error: rpcError } = await supabase.rpc("messaging_mark_conversation_read", { p_conversation_id: conversationId });
  if (rpcError) return error("database-error", "Could not mark the conversation as read.");
  return { ok: true, data: { readAt: String(data) } };
}

export async function updateMessagingMembership(
  conversationId: string,
  input: unknown
): Promise<MessagingResult<{ userId: string; role: string; status: string }>> {
  if (!isUuid(conversationId)) return error("invalid-data", "Invalid conversation ID.");
  const supabase = await createServerClient();
  const userId = await authUser(supabase);
  if (!userId) return error("unauthenticated", "You must be logged in.");
  const membership = await isMember(supabase, conversationId, userId);
  if (!membership.ok) return error("database-error", "Could not verify conversation membership.");
  if (!membership.member) return error("forbidden", "Conversation membership is required.");
  const { data: actor, error: actorError } = await supabase
    .from("conversation_members")
    .select("role,status")
    .eq("conversation_id", conversationId)
    .eq("user_id", userId)
    .eq("status", "active")
    .maybeSingle();
  if (actorError) return error("database-error", "Could not verify conversation permissions.");
  if (!actor || !["owner", "admin"].includes(String(actor.role))) {
    return error("forbidden", "Only conversation owners or administrators may manage members.");
  }
  const validation = validateMembershipUpdate(input);
  if (!validation.ok) return error("invalid-data", "Please correct the membership.", validation.issues);
  const data = validation.data;
  const updates: Record<string, unknown> = {};
  if (data.role !== undefined) updates.role = data.role;
  if (data.status !== undefined) updates.status = data.status;
  const { data: updated, error: updateError } = await supabase
    .from("conversation_members")
    .update(updates)
    .eq("conversation_id", conversationId)
    .eq("user_id", data.userId)
    .select("user_id,role,status")
    .maybeSingle();
  if (updateError) return error("database-error", "Could not update the membership.");
  if (!updated) return error("not-found", "Conversation member not found.");
  return {
    ok: true,
    data: { userId: String(updated.user_id), role: String(updated.role), status: String(updated.status) },
  };
}

export async function getNotificationPreferences(): Promise<MessagingResult<Record<string, boolean>>> {
  const supabase = await createServerClient();
  const userId = await authUser(supabase);
  if (!userId) return error("unauthenticated", "You must be logged in.");
  const { data, error: queryError } = await supabase
    .from("notification_preferences")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();
  if (queryError) return error("database-error", "Could not load notification preferences.");
  if (!data) {
    const defaults = {
      user_id: userId,
      in_app_enabled: true,
      message_enabled: true,
      enquiry_enabled: true,
      project_enabled: true,
      announcement_enabled: true,
      document_enabled: true,
      quotation_enabled: true,
      admin_enabled: true,
    };
    const { data: inserted, error: insertError } = await supabase
      .from("notification_preferences")
      .insert(defaults)
      .select("*")
      .single();
    if (insertError || !inserted) return error("database-error", "Could not initialize notification preferences.");
    return { ok: true, data: preferenceMap(inserted) };
  }
  return { ok: true, data: preferenceMap(data) };
}

export async function updateNotificationPreferences(input: unknown): Promise<MessagingResult<Record<string, boolean>>> {
  const supabase = await createServerClient();
  const userId = await authUser(supabase);
  if (!userId) return error("unauthenticated", "You must be logged in.");
  const validation = validateNotificationPreferences(input);
  if (!validation.ok) return error("invalid-data", "Please correct notification preferences.", validation.issues);
  const { data, error: updateError } = await supabase
    .from("notification_preferences")
    .upsert({ user_id: userId, ...validation.data }, { onConflict: "user_id" })
    .select("*")
    .single();
  if (updateError || !data) return error("database-error", "Could not update notification preferences.");
  return { ok: true, data: preferenceMap(data) };
}

function preferenceMap(row: Record<string, unknown>): Record<string, boolean> {
  return {
    inAppEnabled: row.in_app_enabled !== false,
    messageEnabled: row.message_enabled !== false,
    enquiryEnabled: row.enquiry_enabled !== false,
    projectEnabled: row.project_enabled !== false,
    announcementEnabled: row.announcement_enabled !== false,
    documentEnabled: row.document_enabled !== false,
    quotationEnabled: row.quotation_enabled !== false,
    adminEnabled: row.admin_enabled !== false,
  };
}

const ALLOWED_ATTACHMENT_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "text/plain",
  "text/csv",
  "application/zip",
]);

export async function uploadMessagingAttachment(
  conversationId: string,
  messageId: string,
  input: { filename: string; mimeType: string; sizeBytes: number; bytes: Uint8Array }
): Promise<MessagingResult<MessagingAttachment>> {
  if (!isUuid(conversationId) || !isUuid(messageId)) return error("invalid-data", "Invalid conversation or message ID.");
  if (!input.filename || input.filename.length > 255) return error("invalid-data", "Invalid attachment filename.");
  if (!ALLOWED_ATTACHMENT_TYPES.has(input.mimeType)) return error("invalid-data", "This file type is not allowed.");
  if (!Number.isInteger(input.sizeBytes) || input.sizeBytes < 1 || input.sizeBytes > 20971520) {
    return error("invalid-data", "Attachment size must be between 1 byte and 20 MB.");
  }
  const supabase = await createServerClient();
  const userId = await authUser(supabase);
  if (!userId) return error("unauthenticated", "You must be logged in.");
  const membership = await isMember(supabase, conversationId, userId);
  if (!membership.ok) return error("database-error", "Could not verify conversation membership.");
  if (!membership.member) return error("forbidden", "Conversation membership is required.");
  const { data: message } = await supabase
    .from("messages")
    .select("id,sender_id")
    .eq("id", messageId)
    .eq("conversation_id", conversationId)
    .eq("sender_id", userId)
    .maybeSingle();
  if (!message) return error("forbidden", "Only the message author may attach files.");
  const attachmentId = crypto.randomUUID();
  const safeFilename = input.filename.replace(/[^a-zA-Z0-9_.-]/g, "_");
  const storagePath = `${conversationId}/${attachmentId}/${safeFilename}`;
  const { data: inserted, error: insertError } = await supabase
    .from("message_attachments")
    .insert({
      id: attachmentId,
      message_id: messageId,
      original_filename: input.filename,
      storage_path: storagePath,
      mime_type: input.mimeType,
      size_bytes: input.sizeBytes,
      status: "pending",
    })
    .select("*")
    .single();
  if (insertError || !inserted) return error("database-error", "Could not create attachment metadata.");
  const { error: uploadError } = await supabase.storage
    .from("message-attachments")
    .upload(storagePath, input.bytes, { contentType: input.mimeType, upsert: false });
  if (uploadError) {
    await supabase.from("message_attachments").delete().eq("id", attachmentId);
    return error("database-error", "Could not upload the attachment.");
  }
  const { data: ready } = await supabase
    .from("message_attachments")
    .update({ status: "ready" })
    .eq("id", attachmentId)
    .select("*")
    .single();
  const record = ready ?? inserted;
  return {
    ok: true,
    data: {
      id: String(record.id),
      messageId: String(record.message_id),
      originalFilename: String(record.original_filename),
      storagePath: String(record.storage_path),
      mimeType: String(record.mime_type),
      sizeBytes: Number(record.size_bytes),
      status: record.status as MessagingAttachment["status"],
      createdAt: String(record.created_at),
    },
  };
}

export async function createMessagingAttachmentSignedDownload(
  conversationId: string,
  attachmentId: string
): Promise<MessagingResult<{ url: string; expiresAt: string }>> {
  if (!isUuid(conversationId) || !isUuid(attachmentId)) return error("invalid-data", "Invalid conversation or attachment ID.");
  const supabase = await createServerClient();
  const userId = await authUser(supabase);
  if (!userId) return error("unauthenticated", "You must be logged in.");
  const membership = await isMember(supabase, conversationId, userId);
  if (!membership.ok) return error("database-error", "Could not verify conversation membership.");
  if (!membership.member) return error("forbidden", "Conversation membership is required.");
  const { data: attachment, error: attachmentError } = await supabase
    .from("message_attachments")
    .select("id,storage_path,message_id")
    .eq("id", attachmentId)
    .maybeSingle();
  if (attachmentError) return error("database-error", "Could not verify the attachment.");
  if (!attachment) return error("not-found", "Attachment not found.");
  const { data: message } = await supabase
    .from("messages")
    .select("conversation_id")
    .eq("id", attachment.message_id)
    .eq("conversation_id", conversationId)
    .maybeSingle();
  if (!message) return error("not-found", "Attachment not found or not accessible.");
  const expiresIn = 300;
  const { data, error: signedError } = await supabase.storage
    .from("message-attachments")
    .createSignedUrl(String(attachment.storage_path), expiresIn);
  if (signedError || !data?.signedUrl) return error("database-error", "Could not create a secure download.");
  return { ok: true, data: { url: data.signedUrl, expiresAt: new Date(Date.now() + expiresIn * 1000).toISOString() } };
}
