"use client";

import * as React from "react";
import { Button } from "@/components/ui/Button";
import { ChatAttachment } from "./ChatAttachment";
import type { MessageAttachment } from "./types";

// =============================================================================
// BUILDCORE SOLUTIONS — ChatComposer
// Reusable message composer. Extracted from ChatInterface.tsx with identical
// behavior, plus optional attach callback and pending-attachment indicator.
// Enter sends, Shift+Enter inserts a newline, IME composition is respected.
// Raw <textarea> — Textarea.tsx has fixed heights and a resize handle that
// fight chat-composer needs (auto-grow, compact row, Enter-to-send).
// Palette: white / black / blue / grey-light / grey-medium only. No purple.
// =============================================================================

export interface ChatComposerProps {
  onSend: (
    text: string,
    attachments: readonly MessageAttachment[],
  ) => void | Promise<void>;
  onAttach?: () => void;
  attachments?: readonly MessageAttachment[];
  onOpenAttachment?: (attachment: MessageAttachment) => void;
  onDownloadAttachment?: (attachment: MessageAttachment) => void;
  onRemoveAttachment?: (attachment: MessageAttachment) => void;
  pendingAttachmentCount?: number;
  characterLimit?: number;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
}

const MAX_TEXTAREA_HEIGHT = 160;

export function ChatComposer({
  onSend,
  onAttach,
  attachments = [],
  onOpenAttachment,
  onDownloadAttachment,
  onRemoveAttachment,
  pendingAttachmentCount,
  characterLimit,
  placeholder = "Write a message…",
  disabled = false,
  className = "",
}: ChatComposerProps) {
  const [draft, setDraft] = React.useState("");
  const [sending, setSending] = React.useState(false);
  const [sendError, setSendError] = React.useState<string | null>(null);
  const sendingRef = React.useRef(false);
  const textareaRef = React.useRef<HTMLTextAreaElement>(null);
  const counterId = React.useId();

  // Auto-grow to fit content, capped at MAX_TEXTAREA_HEIGHT.
  React.useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, MAX_TEXTAREA_HEIGHT)}px`;
  }, [draft]);

  const atLimit =
    characterLimit !== undefined && draft.length >= characterLimit;
  const overLimit =
    characterLimit !== undefined && draft.length > characterLimit;
  const attachmentsReady = attachments.every(
    (attachment) =>
      attachment.status === undefined || attachment.status === "ready",
  );
  const canSend =
    (draft.trim().length > 0 || attachments.length > 0) &&
    !sending &&
    !disabled &&
    !overLimit &&
    attachmentsReady;

  const submit = async () => {
    // Synchronous guard — a double-click cannot pass this.
    if (sendingRef.current) return;
    const text = draft.trim();
    if ((!text && attachments.length === 0) || !canSend) return;

    sendingRef.current = true;
    setSending(true);
    setSendError(null);

    try {
      await onSend(text, attachments);
      setDraft("");
    } catch (err) {
      const message =
        err instanceof Error && err.message
          ? err.message
          : "Message could not be sent.";
      setSendError(message);
    } finally {
      setSending(false);
      sendingRef.current = false;
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      void submit();
    }
  };

  const attachmentCount = attachments.length || pendingAttachmentCount || 0;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
      className={`border-t border-[#E4E7EC] bg-white px-3 py-3 ${className}`.trim()}
    >
      {sendError && (
        <p role="alert" className="mb-2 text-[12px] leading-snug text-black">
          {sendError}
        </p>
      )}

      {attachmentCount > 0 && attachments.length === 0 && (
        <p className="mb-2 inline-flex items-center rounded-full bg-grey-light px-2 py-0.5 text-[11px] font-medium text-grey-medium">
          {attachmentCount} {attachmentCount === 1 ? "file" : "files"} attached
        </p>
      )}
      {attachments.length > 0 && (
        <ul aria-label="Message attachments" className="mb-2 flex max-h-36 flex-col gap-1 overflow-y-auto">
          {attachments.map((attachment) => (
            <li key={attachment.id}>
              <ChatAttachment
                attachment={attachment}
                variant="outgoing"
                onOpen={onOpenAttachment}
                onDownload={onDownloadAttachment}
                onRemove={onRemoveAttachment}
                disabled={sending || disabled}
              />
            </li>
          ))}
        </ul>
      )}

      <div className="flex items-end gap-2">
        {onAttach && (
          <button
            type="button"
            onClick={onAttach}
            disabled={sending || disabled}
            aria-label="Attach file"
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[4px] text-grey-medium transition-colors duration-150 hover:bg-black/[0.04] hover:text-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none"
          >
            <PaperclipIcon />
          </button>
        )}

        <div className="flex min-w-0 flex-1 flex-col">
          <label htmlFor={`${counterId}-input`} className="sr-only">
            Message
          </label>
          <textarea
            ref={textareaRef}
            id={`${counterId}-input`}
            value={draft}
            onChange={(e) => {
              setDraft(e.target.value);
              if (sendError) setSendError(null);
            }}
            onKeyDown={handleKeyDown}
            rows={1}
            maxLength={characterLimit}
            disabled={sending || disabled}
            placeholder={placeholder}
            aria-label="Message"
            aria-describedby={characterLimit ? counterId : undefined}
            className="min-h-[44px] w-full resize-none rounded-[4px] border border-[#C9CDD3] bg-white px-3 py-2.5 text-[14px] leading-relaxed text-black placeholder:text-grey-medium transition-colors duration-150 focus:border-blue focus:outline-none focus:ring-2 focus:ring-blue focus:ring-offset-1 disabled:cursor-not-allowed disabled:bg-grey-light disabled:text-grey-medium/60 motion-reduce:transition-none"
            style={{ maxHeight: MAX_TEXTAREA_HEIGHT }}
          />
        </div>

        <Button
          type="submit"
          disabled={!canSend}
          loading={sending}
          aria-label="Send message"
        >
          Send
        </Button>
      </div>

      {characterLimit !== undefined && (
        <p
          id={counterId}
          aria-live="polite"
          className={`mt-1 text-right text-[11px] tabular-nums ${
            atLimit ? "font-medium text-black" : "text-grey-medium"
          }`}
        >
          {draft.length}/{characterLimit}
        </p>
      )}
    </form>
  );
}

// -----------------------------------------------------------------------------
// Icons
// -----------------------------------------------------------------------------

function PaperclipIcon() {
  return (
    <svg
      className="h-4 w-4"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="m21 12-8.5 8.5a5 5 0 0 1-7-7L14 5a3.5 3.5 0 0 1 5 5l-8.5 8.5a2 2 0 0 1-3-3L15 7" />
    </svg>
  );
}