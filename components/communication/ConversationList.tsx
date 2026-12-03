"use client";

import * as React from "react";
import { Input } from "@/components/ui/Input";
import type { ConversationSummary } from "./types";

export type { ConversationSummary } from "./types";

// =============================================================================
// BUILDCORE SOLUTIONS — ConversationList
// Sidebar panel for navigating authorised conversations.
// Presentational + filtering only — no fetching, no reading, no access checks.
// Search/filter operate on supplied data. Selected id is controlled by parent.
// Palette: white / black / blue / grey-light / grey-medium / green only.
// No purple. Border #E4E7EC is a design-system neutral hairline.
// =============================================================================

export interface ConversationListProps {
  conversations: ConversationSummary[];
  selectedConversationId?: string;
  onSelect: (conversationId: string) => void;
  loading?: boolean;
  error?: string | null;
  title?: string;
  className?: string;
}

// -----------------------------------------------------------------------------
// Helpers
// -----------------------------------------------------------------------------

function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .map((w) => w[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

function formatRelativeTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const now = new Date();
  const diffMs = now.getTime() - d.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (diffDays <= 0) {
    return new Intl.DateTimeFormat("en-KE", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(d);
  }
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 7) {
    return new Intl.DateTimeFormat("en-KE", { weekday: "short" }).format(d);
  }
  return new Intl.DateTimeFormat("en-KE", {
    day: "numeric",
    month: "short",
  }).format(d);
}

function matchesQuery(c: ConversationSummary, q: string): boolean {
  if (!q) return true;
  const needle = q.toLowerCase();
  return (
    c.title.toLowerCase().includes(needle) ||
    (c.role?.toLowerCase().includes(needle) ?? false) ||
    (c.category?.toLowerCase().includes(needle) ?? false)
  );
}

function sortPinned(list: ConversationSummary[]): ConversationSummary[] {
  const pinned = list.filter((c) => c.pinned);
  const rest = list.filter((c) => !c.pinned);
  return [...pinned, ...rest];
}

// -----------------------------------------------------------------------------
// Icons
// -----------------------------------------------------------------------------

function SearchIcon() {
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
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </svg>
  );
}

function PinIcon() {
  return (
    <svg
      className="h-3 w-3"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 17v5" />
      <path d="M9 10.76V6l-1-1h8l-1 1v4.76a2 2 0 0 0 .42 1.23l2.42 3.23A1 1 0 0 1 17 17H7a1 1 0 0 1-.84-1.78l2.42-3.23A2 2 0 0 0 9 10.76Z" />
    </svg>
  );
}

// -----------------------------------------------------------------------------
// Conversation row
// -----------------------------------------------------------------------------

function ConversationRow({
  conversation,
  selected,
  onSelect,
}: {
  conversation: ConversationSummary;
  selected: boolean;
  onSelect: (id: string) => void;
}) {
  const showDot =
    conversation.isOnline !== undefined;
  const unread =
    conversation.unreadCount !== undefined && conversation.unreadCount > 0;
  const unreadCount = conversation.unreadCount ?? 0;
  const unreadLabel = unreadCount > 99 ? "99+" : unreadCount;

  const preview = conversation.latestMessageText
    ? `${
        conversation.latestMessageIsSelf ? "You: " : ""
      }${conversation.latestMessageText}`
    : undefined;

  return (
    <li>
      <button
        type="button"
        onClick={() => onSelect(conversation.id)}
        aria-current={selected ? "true" : undefined}
        className={[
          "flex w-full items-start gap-3 border-l-[3px] px-3 py-3 text-left transition-colors duration-150 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue focus-visible:ring-inset",
          selected
            ? "border-l-blue bg-grey-light"
            : "border-l-transparent hover:bg-black/[0.04]",
        ].join(" ")}
      >
        {/* Avatar */}
        <span className="relative mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center">
          {conversation.avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={conversation.avatarUrl}
              alt=""
              className="h-9 w-9 rounded-full object-cover"
            />
          ) : (
            <span
              className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-grey-light text-[11px] font-semibold text-grey-medium"
              aria-hidden="true"
            >
              {getInitials(conversation.title)}
            </span>
          )}
          {showDot && (
            <span
              className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-white ${
                conversation.isOnline ? "bg-green" : "bg-grey-medium"
              }`}
              aria-label={
                conversation.isOnline ? "Online" : "Offline"
              }
            />
          )}
        </span>

        {/* Content */}
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="flex items-baseline gap-2">
            <span
              className={`min-w-0 truncate text-[14px] ${
                selected
                  ? "font-semibold text-black"
                  : "font-medium text-black"
              }`}
            >
              {conversation.title}
            </span>
            {conversation.latestMessageAt && (
              <span className="ml-auto shrink-0 text-[11px] tabular-nums text-grey-medium">
                {formatRelativeTime(conversation.latestMessageAt)}
              </span>
            )}
            {unread && (
              <span
                className="ml-1 inline-flex h-5 min-w-[20px] shrink-0 items-center justify-center rounded-full bg-blue px-1 text-[10px] font-semibold tabular-nums text-white"
                aria-label={`${unreadLabel} unread ${
                  conversation.unreadCount === 1 ? "message" : "messages"
                }`}
              >
                {unreadLabel}
              </span>
            )}
          </span>

          {conversation.role && (
            <span className="truncate text-[12px] text-grey-medium">
              {conversation.role}
            </span>
          )}

          {preview && (
            <span
              className={`mt-0.5 truncate text-[12px] ${
                unread
                  ? "font-medium text-black"
                  : "text-grey-medium"
              }`}
            >
              {preview}
            </span>
          )}

          {conversation.category && (
            <span className="mt-1 inline-flex w-fit items-center rounded-full bg-white px-2 py-0.5 text-[10px] font-medium text-grey-medium ring-1 ring-inset ring-[#E4E7EC]">
              {conversation.category}
            </span>
          )}
        </span>

        {/* Pin */}
        {conversation.pinned && (
          <span className="ml-1 mt-0.5 shrink-0 text-grey-medium" aria-label="Pinned">
            <PinIcon />
          </span>
        )}
      </button>
    </li>
  );
}

// -----------------------------------------------------------------------------
// Main
// -----------------------------------------------------------------------------

export function ConversationList({
  conversations,
  selectedConversationId,
  onSelect,
  loading = false,
  error = null,
  title = "Messages",
  className = "",
}: ConversationListProps) {
  const [query, setQuery] = React.useState("");
  const [unreadOnly, setUnreadOnly] = React.useState(false);

  const totalUnread = conversations.reduce(
    (sum, c) => sum + (c.unreadCount ?? 0),
    0
  );

  const filtered = React.useMemo(() => {
    const bySearch = conversations.filter((c) => matchesQuery(c, query));
    const byUnread = unreadOnly
      ? bySearch.filter((c) => (c.unreadCount ?? 0) > 0)
      : bySearch;
    return sortPinned(byUnread);
  }, [conversations, query, unreadOnly]);

  const handleSelect = (id: string) => {
    if (id === selectedConversationId) return;
    onSelect(id);
  };

  return (
    <aside
      aria-label="Conversations"
      className={`flex h-full min-h-0 flex-col overflow-hidden rounded-[6px] border border-[#E4E7EC] bg-white ${className}`.trim()}
    >
      {/* Header */}
      <header className="shrink-0 border-b border-[#E4E7EC] px-4 py-3">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-[15px] font-semibold text-black">{title}</h2>
          {totalUnread > 0 && (
            <span className="inline-flex items-center rounded-full bg-blue/10 px-2 py-0.5 text-[11px] font-medium text-blue">
              {totalUnread} unread
            </span>
          )}
        </div>

        <Input
          type="search"
          aria-label="Search conversations"
          placeholder="Search conversations"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          leading={<SearchIcon />}
        />

        <div className="mt-2 flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setUnreadOnly(false)}
            aria-pressed={!unreadOnly}
            className={[
              "inline-flex h-7 items-center rounded-full px-2.5 text-[12px] font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue focus-visible:ring-offset-1",
              !unreadOnly
                ? "bg-black text-white"
                : "bg-grey-light text-grey-medium hover:text-black",
            ].join(" ")}
          >
            All
            <span className="ml-1.5 tabular-nums opacity-80">
              {conversations.length}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setUnreadOnly(true)}
            aria-pressed={unreadOnly}
            className={[
              "inline-flex h-7 items-center rounded-full px-2.5 text-[12px] font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue focus-visible:ring-offset-1",
              unreadOnly
                ? "bg-black text-white"
                : "bg-grey-light text-grey-medium hover:text-black",
            ].join(" ")}
          >
            Unread
            <span className="ml-1.5 tabular-nums opacity-80">
              {totalUnread}
            </span>
          </button>
        </div>
      </header>

      {/* Body */}
      <div className="min-h-0 flex-1 overflow-y-auto">
        {error ? (
          <div role="alert" className="px-4 py-12 text-center">
            <p className="text-[14px] font-semibold text-black">
              Conversations could not load
            </p>
            <p className="mt-1 text-[13px] text-grey-medium">{error}</p>
          </div>
        ) : loading ? (
          <ul className="divide-y divide-[#E4E7EC]">
            {[0, 1, 2].map((i) => (
              <li key={i} className="flex items-start gap-3 px-3 py-3">
                <span className="h-9 w-9 shrink-0 animate-pulse rounded-full bg-grey-light motion-reduce:animate-none" />
                <div className="flex-1 space-y-2 pt-1">
                  <div className="h-2.5 w-32 animate-pulse rounded-full bg-grey-light motion-reduce:animate-none" />
                  <div className="h-2 w-48 animate-pulse rounded-full bg-grey-light motion-reduce:animate-none" />
                </div>
              </li>
            ))}
          </ul>
        ) : conversations.length === 0 ? (
          <div className="px-4 py-16 text-center">
            <p className="text-[14px] font-semibold text-black">
              No conversations yet
            </p>
            <p className="mt-1 text-[13px] text-grey-medium">
              Conversations will appear here when they begin.
            </p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="px-4 py-16 text-center">
            <p className="text-[14px] font-semibold text-black">
              No conversations match
              {query ? ` "${query}"` : " the current filter"}
            </p>
            <p className="mt-1 text-[13px] text-grey-medium">
              Try a different search or clear the filter.
            </p>
            {(query || unreadOnly) && (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setUnreadOnly(false);
                }}
                className="mt-3 inline-flex h-8 items-center rounded-[2px] border border-[#C9CDD3] bg-white px-3 text-[12px] font-medium text-black transition-colors duration-150 hover:bg-black/[0.04] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue focus-visible:ring-offset-2"
              >
                Clear search and filter
              </button>
            )}
          </div>
        ) : (
          <ul role="list" className="divide-y divide-[#E4E7EC]">
            {filtered.map((c) => (
              <ConversationRow
                key={c.id}
                conversation={c}
                selected={c.id === selectedConversationId}
                onSelect={handleSelect}
              />
            ))}
          </ul>
        )}
      </div>
    </aside>
  );
}