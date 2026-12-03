"use client";

import * as React from "react";
import { ChatComposer } from "./ChatComposer";
import { ConversationHeader } from "./ConversationHeader";
import { MessageBubble } from "./MessageBubble";
import { TypingIndicator } from "./TypingIndicator";
import type {
  ChatMessage,
  ChatParticipant,
  Conversation,
  MessageAttachment,
  TypingParticipant,
} from "./types";

export type {
  ChatMessage,
  ChatParticipant,
  Conversation,
  GroupParticipant,
  MessageAttachment,
  MessageDeliveryStatus,
  MessageReadState,
  TypingParticipant,
} from "./types";
export type MessageStatus = import("./types").MessageDeliveryStatus;

export interface ChatInterfaceProps {
  /** Existing individual-chat contract; use conversation for group chats. */
  participant?: ChatParticipant;
  conversation?: Conversation;
  participants?: ChatParticipant[];
  groupName?: string;
  messages: ChatMessage[];
  currentUserId: string;
  onSend: (
    text: string,
    attachments: readonly MessageAttachment[],
  ) => void | Promise<void>;
  onLoadOlder?: () => void | Promise<void>;
  onRetry?: (messageId: string) => void | Promise<void>;
  onOpenDetails?: () => void;
  onSearch?: () => void;
  onStartVoiceCall?: () => void;
  onStartVideoCall?: () => void;
  onMoreActions?: () => void;
  onBackToConversations?: () => void;
  onAttach?: () => void;
  attachments?: readonly MessageAttachment[];
  onOpenAttachment?: (attachment: MessageAttachment) => void;
  onDownloadAttachment?: (attachment: MessageAttachment) => void;
  onRemoveAttachment?: (attachment: MessageAttachment) => void;
  typingParticipants?: readonly TypingParticipant[];
  loading?: boolean;
  loadingOlder?: boolean;
  error?: string | null;
  characterLimit?: number;
  className?: string;
}

function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback;
}

export function ChatInterface({
  participant,
  conversation,
  participants,
  groupName,
  messages,
  currentUserId,
  onSend,
  onLoadOlder,
  onRetry,
  onOpenDetails,
  onSearch,
  onStartVoiceCall,
  onStartVideoCall,
  onMoreActions,
  onBackToConversations,
  onAttach,
  attachments,
  onOpenAttachment,
  onDownloadAttachment,
  onRemoveAttachment,
  typingParticipants = [],
  loading = false,
  loadingOlder = false,
  error = null,
  characterLimit,
  className = "",
}: ChatInterfaceProps) {
  const resolvedParticipants = React.useMemo(
    () =>
      conversation?.participants ??
      participants ??
      (participant ? [participant] : []),
    [conversation?.participants, participants, participant],
  );
  const isGroup =
    conversation?.kind === "group" ||
    resolvedParticipants.length > 1 ||
    groupName !== undefined;
  const resolvedGroupName =
    groupName ??
    (isGroup
      ? conversation?.title ?? "Group conversation"
      : undefined);
  const title =
    resolvedGroupName ??
    conversation?.title ??
    resolvedParticipants[0]?.name ??
    "Conversation";
  const participantById = React.useMemo(
    () => new Map(resolvedParticipants.map((item) => [item.id, item])),
    [resolvedParticipants],
  );
  const listRef = React.useRef<HTMLDivElement>(null);
  const stickToBottomRef = React.useRef(true);
  const olderRequestRef = React.useRef(false);
  const [actionError, setActionError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!stickToBottomRef.current) return;
    const element = listRef.current;
    if (element) element.scrollTop = element.scrollHeight;
  }, [messages]);

  const handleScroll = () => {
    const element = listRef.current;
    if (!element) return;
    const distanceFromBottom =
      element.scrollHeight - element.scrollTop - element.clientHeight;
    stickToBottomRef.current = distanceFromBottom < 80;

    if (
      element.scrollTop < 40 &&
      onLoadOlder &&
      !loadingOlder &&
      !olderRequestRef.current
    ) {
      olderRequestRef.current = true;
      setActionError(null);
      void Promise.resolve(onLoadOlder())
        .catch((requestError: unknown) => {
          setActionError(
            getErrorMessage(requestError, "Older messages could not be loaded."),
          );
        })
        .finally(() => {
          olderRequestRef.current = false;
        });
    }
  };

  const handleRetry = async (messageId: string) => {
    if (!onRetry) return;
    setActionError(null);
    try {
      await onRetry(messageId);
    } catch (retryError) {
      setActionError(getErrorMessage(retryError, "Message could not be retried."));
    }
  };

  const typingText =
    typingParticipants.length > 1
      ? `${typingParticipants
          .slice(0, 2)
          .map((item) => item.name)
          .join(" and ")}${typingParticipants.length > 2 ? ` and ${typingParticipants.length - 2} others` : ""} are typing…`
      : undefined;
  const typingParticipant = typingParticipants[0];

  return (
    <section
      aria-label={`Conversation: ${title}`}
      className={`flex h-full min-h-0 min-w-0 flex-col overflow-hidden bg-white sm:rounded-[6px] sm:border sm:border-border-hairline ${className}`.trim()}
    >
      <ConversationHeader
        participants={resolvedParticipants}
        groupName={resolvedGroupName}
        description={conversation?.description}
        onBack={onBackToConversations}
        onOpenDetails={onOpenDetails}
        onSearch={onSearch}
        onStartVoiceCall={onStartVoiceCall}
        onStartVideoCall={onStartVideoCall}
        onMoreActions={onMoreActions}
      />

      <div
        ref={listRef}
        onScroll={handleScroll}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-white px-3 py-4 sm:px-4"
      >
        {error ? (
          <div role="alert" className="mx-auto max-w-sm py-12 text-center">
            <p className="text-[14px] font-semibold text-black">
              Conversation could not load
            </p>
            <p className="mt-1 text-[13px] text-grey-medium">{error}</p>
          </div>
        ) : loading ? (
          <div role="status" aria-label="Loading messages" className="mx-auto max-w-sm space-y-3 py-8">
            {[1, 2, 3].map((item) => (
              <div key={item} className="flex gap-2">
                <div className="h-9 w-9 shrink-0 animate-pulse rounded-full bg-grey-light motion-reduce:animate-none" />
                <div className="h-9 flex-1 animate-pulse rounded-[4px] bg-grey-light motion-reduce:animate-none" />
              </div>
            ))}
          </div>
        ) : (
          <>
            {actionError && (
              <p role="alert" className="mb-3 rounded-sm bg-grey-light px-3 py-2 text-[12px] text-black">
                {actionError}
              </p>
            )}
            <ol
              role="log"
              aria-label="Messages"
              aria-live="polite"
              aria-relevant="additions"
              className="space-y-3"
            >
              {loadingOlder && (
                <li role="status" className="py-2 text-center text-[11px] text-grey-medium">
                  Loading older messages…
                </li>
              )}
              {messages.length === 0 ? (
                <li className="mx-auto max-w-sm py-16 text-center">
                  <p className="text-[14px] font-semibold text-black">
                    No messages yet
                  </p>
                  <p className="mt-1 text-[13px] text-grey-medium">
                    Start the conversation by sending a message below.
                  </p>
                </li>
              ) : (
                messages.map((message) => {
                  const outgoing = message.senderId === currentUserId;
                  const sender = isGroup
                    ? participantById.get(message.senderId)
                    : undefined;
                  return (
                    <MessageBubble
                      key={message.id}
                      message={message}
                      direction={outgoing ? "outgoing" : "incoming"}
                      sender={sender}
                      onRetry={handleRetry}
                      onOpenAttachment={onOpenAttachment}
                      onDownloadAttachment={onDownloadAttachment}
                    />
                  );
                })
              )}
              {typingParticipants.length > 0 && (
                <li>
                  <TypingIndicator
                    participantName={typingParticipant?.name}
                    avatarUrl={
                      typingParticipants.length === 1
                        ? typingParticipant?.avatarUrl
                        : undefined
                    }
                    customText={typingText}
                  />
                </li>
              )}
            </ol>
          </>
        )}
      </div>

      <ChatComposer
        onSend={onSend}
        onAttach={onAttach}
        attachments={attachments}
        onOpenAttachment={onOpenAttachment}
        onDownloadAttachment={onDownloadAttachment}
        onRemoveAttachment={onRemoveAttachment}
        characterLimit={characterLimit}
        disabled={loading || Boolean(error)}
        className="shrink-0 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
      />
    </section>
  );
}
