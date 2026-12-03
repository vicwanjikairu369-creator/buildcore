"use client";

import * as React from "react";
import { Avatar } from "@/components/ui/Avatar";
import { Dropdown } from "@/components/ui/Dropdown";
import type { ChatParticipant } from "./types";

// =============================================================================
// BUILDCORE SOLUTIONS — ConversationHeader
// =============================================================================

export type ConversationParticipant = ChatParticipant;

export interface ConversationHeaderProps {
  participants: ConversationParticipant[];
  groupName?: string;
  description?: string;
  
  onOpenProfile?: (participantId: string) => void;
  onBack?: () => void;
  onStartVoiceCall?: () => void;
  onStartVideoCall?: () => void;
  onSearch?: () => void;
  onOpenDetails?: () => void;
  onMoreActions?: () => void;

  className?: string;
}

// -----------------------------------------------------------------------------
// Helpers
// -----------------------------------------------------------------------------

function formatLastSeen(lastSeen?: string): string {
  if (!lastSeen) return "";
  const d = new Date(lastSeen);
  if (Number.isNaN(d.getTime())) return lastSeen;

  const now = new Date();
  const diffMs = now.getTime() - d.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMins / 60);
  const diffDays = Math.floor(diffHours / 24);

  if (diffMins < 1) return "Last seen just now";
  if (diffMins < 60) return `Last seen ${diffMins}m ago`;
  if (diffHours < 24) return `Last seen ${diffHours}h ago`;
  if (diffDays === 1) return "Last seen yesterday";
  return `Last seen ${diffDays}d ago`;
}

// -----------------------------------------------------------------------------
// Main Component
// -----------------------------------------------------------------------------

export function ConversationHeader({
  participants,
  groupName,
  description,
  onOpenProfile,
  onBack,
  onStartVoiceCall,
  onStartVideoCall,
  onSearch,
  onOpenDetails,
  onMoreActions,
  className = "",
}: ConversationHeaderProps) {
  const isGroup = participants.length > 1 || groupName !== undefined;
  const primaryParticipant = participants[0];

  const title = groupName || primaryParticipant?.name || "Conversation";
  
  let subtitleContent: React.ReactNode = null;

  if (description) {
    subtitleContent = <span className="truncate">{description}</span>;
  } else if (isGroup && !groupName) {
    const names = participants.map(p => p.name);
    const displayNames = names.slice(0, 2).join(", ");
    const remaining = names.length > 2 ? `, +${names.length - 2} others` : "";
    subtitleContent = <span className="truncate">{displayNames}{remaining}</span>;
  } else if (!isGroup && primaryParticipant) {
    const role = primaryParticipant.role;
    const lastSeen = primaryParticipant.isOnline === false ? formatLastSeen(primaryParticipant.lastSeen) : null;
    
    if (primaryParticipant.isOnline) {
      subtitleContent = <span className="text-green font-medium">Online</span>;
    } else if (lastSeen) {
      subtitleContent = <span>{lastSeen}</span>;
    } else if (role) {
      subtitleContent = <span>{role}</span>;
    }
  }

  // Explicitly type the dropdown items to match Dropdown.tsx's `Entry` type
  const dropdownItems: Array<{
    type: "item";
    id: string;
    label: string;
    onClick: () => void;
  }> = [];

  if (onMoreActions) {
    dropdownItems.push({
      type: "item",
      id: "more",
      label: "More actions",
      onClick: onMoreActions,
    });
  }

  return (
    <header className={`flex min-w-0 shrink-0 items-center gap-2 border-b border-[#E4E7EC] bg-white px-2 py-3 sm:gap-3 sm:px-4 ${className}`}>
      {onBack && (
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to conversations"
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-sm text-grey-medium hover:bg-grey-light hover:text-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue sm:hidden"
        >
          <BackIcon />
        </button>
      )}
      
      {/* -------- Avatar(s) -------- */}
      <div className="relative flex shrink-0 items-center">
        {isGroup ? (
          <div className="flex -space-x-2">
            {participants.slice(0, 2).map((p, i) => (
              <div key={p.id} className="relative" style={{ zIndex: 2 - i }}>
                <Avatar
                  src={p.avatarUrl}
                  name={p.name}
                  size="md"
                  className="ring-2 ring-white"
                />
              </div>
            ))}
            {participants.length > 2 && (
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-grey-light text-[12px] font-semibold text-grey-medium ring-2 ring-white relative z-0">
                +{participants.length - 2}
              </div>
            )}
          </div>
        ) : primaryParticipant ? (
          <button
            type="button"
            onClick={() => onOpenProfile?.(primaryParticipant.id)}
            disabled={!onOpenProfile}
            className={`flex shrink-0 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue focus-visible:ring-offset-2 ${onOpenProfile ? "hover:opacity-80 transition-opacity" : ""}`}
            aria-label={onOpenProfile ? `View ${primaryParticipant.name}'s profile` : undefined}
          >
            <Avatar
              src={primaryParticipant.avatarUrl}
              name={primaryParticipant.name}
              size="md"
              status={
                primaryParticipant.isOnline === undefined
                  ? undefined
                  : primaryParticipant.isOnline
                    ? "online"
                    : "offline"
              }
            />
          </button>
        ) : null}
      </div>

      {/* -------- Text Info -------- */}
      <div className="flex min-w-0 flex-1 flex-col justify-center">
        <h2 className="truncate text-[15px] font-semibold text-black">
          {title}
        </h2>
        {subtitleContent && (
          <div className="flex items-center gap-1.5 text-[12px] text-grey-medium">
            {subtitleContent}
          </div>
        )}
      </div>

      {/* -------- Actions -------- */}
      <div className="flex shrink-0 items-center gap-0 sm:gap-1">
        {onStartVoiceCall && (
          <HeaderIconButton className="hidden sm:inline-flex" onClick={onStartVoiceCall} label="Start voice call">
            <PhoneIcon />
          </HeaderIconButton>
        )}
        
        {onStartVideoCall && (
          <HeaderIconButton className="hidden sm:inline-flex" onClick={onStartVideoCall} label="Start video call">
            <VideoIcon />
          </HeaderIconButton>
        )}

        {onSearch && (
          <HeaderIconButton onClick={onSearch} label="Search in conversation">
            <SearchIcon />
          </HeaderIconButton>
        )}

        {onOpenDetails && (
          <HeaderIconButton onClick={onOpenDetails} label="Conversation details">
            <InfoIcon />
          </HeaderIconButton>
        )}

        {onMoreActions && dropdownItems.length > 0 && (
          <Dropdown
            align="end"
            trigger={
              <HeaderIconButton label="More actions">
                <MoreIcon />
              </HeaderIconButton>
            }
            items={dropdownItems}
          />
        )}
      </div>
    </header>
  );
}

// -----------------------------------------------------------------------------
// Local Sub-components & Icons
// -----------------------------------------------------------------------------

function HeaderIconButton({
  onClick,
  label,
  children,
  className = "",
}: {
  onClick?: () => void;
  label: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className={`inline-flex h-9 w-9 items-center justify-center rounded-[4px] text-grey-medium transition-colors duration-150 hover:bg-black/[0.04] hover:text-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue focus-visible:ring-offset-2 motion-reduce:transition-none ${className}`}
    >
      {children}
    </button>
  );
}

function BackIcon() {
  return (
    <svg
      className="h-5 w-5"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="m15 18-6-6 6-6" />
      <path d="M9 12h12" />
    </svg>
  );
}

function PhoneIcon() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
    </svg>
  );
}

function VideoIcon() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m22 8-6 4 6 4V8Z" />
      <rect width="14" height="12" x="2" y="6" rx="2" ry="2" />
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="11" cy="11" r="8" />
      <path d="m21 21-4.3-4.3" />
    </svg>
  );
}

function InfoIcon() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="10" />
      <path d="M12 16v-4" />
      <path d="M12 8h.01" />
    </svg>
  );
}

function MoreIcon() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="1" />
      <circle cx="19" cy="12" r="1" />
      <circle cx="5" cy="12" r="1" />
    </svg>
  );
}