import type { ReactNode } from "react";

export type MessageDeliveryStatus =
  | "sending"
  | "sent"
  | "delivered"
  | "read"
  | "failed";

export type MessageReadState = "unread" | "read";

export type AttachmentStatus =
  | "uploading"
  | "ready"
  | "failed"
  | "restricted";

export interface MessageAttachment {
  id: string;
  name: string;
  size?: number;
  mimeType?: string;
  thumbnailUrl?: string;
  description?: string;
  date?: string;
  status?: AttachmentStatus;
  progress?: number;
  url?: string;
}

export interface ChatParticipant {
  id: string;
  name: string;
  avatarUrl?: string;
  role?: string;
  isOnline?: boolean;
  lastSeen?: string;
}

export type GroupParticipant = ChatParticipant;
export type TypingParticipant = Pick<ChatParticipant, "id" | "name" | "avatarUrl">;

export interface Conversation {
  id: string;
  participants: ChatParticipant[];
  kind?: "individual" | "group";
  title?: string;
  description?: string;
}

export interface ConversationSummary {
  id: string;
  title: string;
  avatarUrl?: string;
  role?: string;
  isOnline?: boolean;
  latestMessageText?: string;
  /** ISO 8601 timestamp. */
  latestMessageAt?: string;
  latestMessageIsSelf?: boolean;
  unreadCount?: number;
  category?: string;
  pinned?: boolean;
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  senderId: string;
  text: string;
  /** ISO 8601 timestamp. */
  createdAt: string;
  attachments?: MessageAttachment[];
  status?: MessageDeliveryStatus;
  readState?: MessageReadState;
  edited?: boolean;
}

export type NotificationCategory =
  | "message"
  | "project"
  | "quotation"
  | "enquiry"
  | "supplier"
  | "property"
  | "academy"
  | "account"
  | "announcement"
  | "admin";

export interface NotificationItem {
  id: string;
  title: string;
  message?: string;
  /** @deprecated Use message. */
  description?: string;
  category: NotificationCategory;
  /** ISO 8601 timestamp. */
  createdAt: string;
  read: boolean;
  href?: string;
  actionLabel?: string;
  relatedEntityId?: string;
  /** @deprecated Use relatedEntityId. */
  entityId?: string;
  icon?: ReactNode;
}
