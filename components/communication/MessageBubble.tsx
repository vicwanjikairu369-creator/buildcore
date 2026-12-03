"use client";

import { ChatAttachment } from "./ChatAttachment";
import type {
  ChatParticipant,
  ChatMessage,
  MessageAttachment,
  MessageDeliveryStatus,
} from "./types";

// =============================================================================
// BUILDCORE SOLUTIONS — MessageBubble
// Pure presentational component for a single message. No state, no effects,
// no fetching. Renders an <li> for use inside ChatInterface's <ol role="log">.
// Types are imported from ChatInterface.tsx — one source of truth.
// Palette: white / black / blue / grey-light / grey-medium only. No purple.
// Border #E4E7EC is a design-system neutral hairline.
//
// Attachment text is explicitly black: the outgoing bubble is white-on-blue,
// which made the filename invisible in ChatInterface's inline version.
// =============================================================================

export type MessageSender = Pick<ChatParticipant, "name" | "avatarUrl">;

export interface MessageBubbleProps {
  message: ChatMessage;
  /** Supplied by the parent from authenticated conversation context. */
  direction: "incoming" | "outgoing";
  /** Rendered only for incoming messages. Omit for 1:1 chats. */
  sender?: MessageSender;
  onRetry?: (messageId: string) => void | Promise<void>;
  onOpenAttachment?: (attachment: MessageAttachment) => void;
  onDownloadAttachment?: (attachment: MessageAttachment) => void;
  className?: string;
}

// -----------------------------------------------------------------------------
// Helpers
// -----------------------------------------------------------------------------

function formatTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("en-KE", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(d);
}

function formatDateLabel(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("en-KE", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(d);
}

function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .map((w) => w[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

// -----------------------------------------------------------------------------
// Status indicator
// -----------------------------------------------------------------------------

function StatusIndicator({
  status,
  messageId,
  onRetry,
}: {
  status: MessageDeliveryStatus;
  messageId: string;
  onRetry?: (id: string) => void | Promise<void>;
}) {
  if (status === "sending") {
    return (
      <span className="inline-flex items-center gap-1 text-grey-medium" role="status" aria-label="Message sending">
        <svg
          className="h-3 w-3 animate-spin motion-reduce:animate-none"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2" strokeOpacity="0.25" />
          <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
        <span>Sending</span>
      </span>
    );
  }

  if (status === "failed") {
    return (
      <span className="inline-flex items-center gap-1 text-grey-medium" role="status" aria-label="Message failed to send">
        <span className="text-[11px] font-medium">Failed</span>
        {onRetry && (
          <button
            type="button"
            onClick={() => void onRetry(messageId)}
            className="text-[11px] font-medium text-blue underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue focus-visible:ring-offset-1 focus-visible:ring-offset-white"
          >
            Retry
          </button>
        )}
      </span>
    );
  }

  const label =
    status === "sent" ? "Sent" : status === "delivered" ? "Delivered" : "Read";
  const showDouble = status === "delivered" || status === "read";

  return (
    <span className="inline-flex items-center gap-1 text-grey-medium" role="status" aria-label={label}>
      <svg
        className="h-3.5 w-3.5"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M4 12.5 9 17l11-11" />
        {showDouble && <path d="m13 12.5 5 4.5L23 6" opacity="0.55" />}
      </svg>
      {status === "read" && <span className="text-[11px]">{label}</span>}
    </span>
  );
}

// -----------------------------------------------------------------------------
// Main
// -----------------------------------------------------------------------------

export function MessageBubble({
  message,
  direction,
  sender,
  onRetry,
  onOpenAttachment,
  onDownloadAttachment,
  className = "",
}: MessageBubbleProps) {
  const isOutgoing = direction === "outgoing";
  const showSender = !isOutgoing && sender !== undefined;

  return (
    <li
      className={`flex ${isOutgoing ? "justify-end" : "justify-start"} ${className}`.trim()}
    >
      <div
        className={`flex w-full max-w-[min(90%,40rem)] flex-col ${
          isOutgoing ? "items-end" : "items-start"
        }`}
      >
        {showSender && (
          <div className="mb-1 flex items-center gap-2">
            {sender.avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={sender.avatarUrl}
                alt=""
                className="h-5 w-5 rounded-full object-cover"
              />
            ) : (
              <span
                className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-grey-light text-[9px] font-semibold text-grey-medium"
                aria-hidden="true"
              >
                {getInitials(sender.name)}
              </span>
            )}
            <span className="text-[11px] font-medium text-grey-medium">
              {sender.name}
            </span>
          </div>
        )}

        <div
          className={[
            "rounded-[6px] px-3 py-2 text-[14px] leading-relaxed",
            isOutgoing ? "bg-blue text-white" : "bg-grey-light text-black",
          ].join(" ")}
        >
          <p className="whitespace-pre-wrap break-words">{message.text}</p>
          {message.attachments?.map((attachment) => (
            <ChatAttachment
              key={attachment.id}
              attachment={attachment}
              variant={isOutgoing ? "outgoing" : "incoming"}
              onOpen={onOpenAttachment}
              onDownload={onDownloadAttachment}
            />
          ))}
        </div>

        <div className="mt-1 flex items-center gap-2 text-[11px] text-grey-medium">
          <time dateTime={message.createdAt}>
            {formatDateLabel(message.createdAt)} · {formatTime(message.createdAt)}
          </time>
          {message.edited && <span>· Edited</span>}
          {isOutgoing && message.status && (
            <StatusIndicator
              status={message.status}
              messageId={message.id}
              onRetry={onRetry}
            />
          )}
          {isOutgoing && message.readState === "read" && !message.status && (
            <span role="status">Read</span>
          )}
        </div>
      </div>
    </li>
  );
}