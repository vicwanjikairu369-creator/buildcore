"use client";

import * as React from "react";
import { ChatInterface } from "./ChatInterface";
import { ConversationList } from "./ConversationList";
import type {
  ChatMessage,
  Conversation,
  ConversationSummary,
  MessageAttachment,
  TypingParticipant,
} from "./types";

export interface CommunicationWorkspaceProps {
  conversations: ConversationSummary[];
  selectedConversationId?: string;
  conversation?: Conversation;
  messages: ChatMessage[];
  currentUserId: string;
  onSelectConversation: (conversationId: string) => void;
  onBackToConversations: () => void;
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
  onAttach?: () => void;
  attachments?: readonly MessageAttachment[];
  onOpenAttachment?: (attachment: MessageAttachment) => void;
  onDownloadAttachment?: (attachment: MessageAttachment) => void;
  onRemoveAttachment?: (attachment: MessageAttachment) => void;
  typingParticipants?: readonly TypingParticipant[];
  loadingConversations?: boolean;
  conversationListError?: string | null;
  loadingMessages?: boolean;
  loadingOlder?: boolean;
  messageError?: string | null;
  characterLimit?: number;
  className?: string;
}

export function CommunicationWorkspace({
  conversations,
  selectedConversationId,
  conversation,
  messages,
  currentUserId,
  onSelectConversation,
  onBackToConversations,
  onSend,
  onLoadOlder,
  onRetry,
  onOpenDetails,
  onSearch,
  onStartVoiceCall,
  onStartVideoCall,
  onMoreActions,
  onAttach,
  attachments,
  onOpenAttachment,
  onDownloadAttachment,
  onRemoveAttachment,
  typingParticipants,
  loadingConversations = false,
  conversationListError = null,
  loadingMessages = false,
  loadingOlder = false,
  messageError = null,
  characterLimit,
  className = "",
}: CommunicationWorkspaceProps) {
  const hasSelection = Boolean(selectedConversationId);

  return (
    <div
      className={`grid h-[min(80vh,800px)] min-h-[32rem] min-w-0 grid-cols-1 gap-0 overflow-hidden rounded-lg border border-border-hairline bg-white sm:grid-cols-[minmax(16rem,20rem)_minmax(0,1fr)] sm:gap-3 sm:border-0 sm:bg-transparent ${className}`.trim()}
    >
      <div
        className={`${hasSelection ? "hidden" : "flex"} min-h-0 min-w-0 sm:flex`}
      >
        <ConversationList
          conversations={conversations}
          selectedConversationId={selectedConversationId}
          onSelect={onSelectConversation}
          loading={loadingConversations}
          error={conversationListError}
          className="w-full rounded-none border-0 sm:rounded-[6px] sm:border sm:border-border-hairline"
        />
      </div>

      <div
        className={`${hasSelection ? "flex" : "hidden sm:flex"} min-h-0 min-w-0`}
      >
        {conversation ? (
          <ChatInterface
            conversation={conversation}
            messages={messages}
            currentUserId={currentUserId}
            onSend={onSend}
            onLoadOlder={onLoadOlder}
            onRetry={onRetry}
            onOpenDetails={onOpenDetails}
            onSearch={onSearch}
            onStartVoiceCall={onStartVoiceCall}
            onStartVideoCall={onStartVideoCall}
            onMoreActions={onMoreActions}
            onBackToConversations={onBackToConversations}
            onAttach={onAttach}
            attachments={attachments}
            onOpenAttachment={onOpenAttachment}
            onDownloadAttachment={onDownloadAttachment}
            onRemoveAttachment={onRemoveAttachment}
            typingParticipants={typingParticipants}
            loading={loadingMessages}
            loadingOlder={loadingOlder}
            error={messageError}
            characterLimit={characterLimit}
            className="w-full rounded-none border-0 sm:rounded-[6px] sm:border sm:border-border-hairline"
          />
        ) : (
          <section
            aria-label="Active conversation"
            className="flex h-full min-h-0 w-full flex-col items-center justify-center bg-white px-6 text-center sm:rounded-[6px] sm:border sm:border-border-hairline"
          >
            {hasSelection ? (
              <>
                <p role={messageError ? "alert" : "status"} className="text-[14px] font-medium text-grey-medium">
                  {messageError ?? (loadingMessages ? "Loading conversation…" : "Conversation details are not available.")}
                </p>
                <button
                  type="button"
                  onClick={onBackToConversations}
                  className="mt-4 inline-flex min-h-11 items-center rounded-sm border border-border-strong px-3 text-[13px] font-medium text-black hover:bg-grey-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue sm:hidden"
                >
                  Back to conversations
                </button>
              </>
            ) : (
              <p className="text-[14px] text-grey-medium">
                Select a conversation to view messages.
              </p>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
