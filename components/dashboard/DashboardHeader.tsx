"use client";

import React, { useState, useRef, useEffect, useId } from "react";
import Link from "next/link";

// --- Types ---
export type DashboardUser = {
  name: string;
  email: string;
  /** Role label shown in the account menu (e.g., "Structural Engineer", "Admin") */
  roleLabel?: string;
  /** Avatar URL */
  avatarUrl?: string;
};

export type DashboardNotification = {
  id: string;
  title: string;
  /** Human-readable timestamp (e.g., "2h ago") */
  timestamp: string;
  href?: string;
  read?: boolean;
};

type DashboardHeaderProps = {
  /** The logged-in user. If undefined, the header renders without account controls. */
  user?: DashboardUser;
  /** Page title shown in the header (e.g., "Projects", "Dashboard") */
  pageTitle?: string;
  /** Optional breadcrumb items (rendered below/next to the title) */
  breadcrumbs?: { label: string; href?: string }[];
  /** Brand slot (usually a logo). Falls back to "BuildCore" text. */
  brand?: React.ReactNode;
  /** Show search trigger (opens CommandPalette) */
  showSearch?: boolean;
  /** Callback when search trigger is clicked */
  onOpenSearch?: () => void;
  /** Notifications array — unread count derived from this */
  notifications?: DashboardNotification[];
  /** Callback when the notification bell is clicked (e.g., mark as read) */
  onNotificationsOpen?: () => void;
  /** Callback when a notification item is clicked */
  onNotificationClick?: (notification: DashboardNotification) => void;
  /** Callback when the mobile nav toggle is clicked */
  onToggleMobileNav?: () => void;
  /** Callback when Logout is clicked */
  onLogout?: () => void;
  /** Extra actions rendered before the notifications bell */
  actions?: React.ReactNode;
  /** Custom class */
  className?: string;
};

// --- Simple Dropdown Component ---
function Dropdown({
  trigger,
  children,
  align = "right",
}: {
  trigger: React.ReactNode;
  children: React.ReactNode;
  align?: "left" | "right";
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleClick);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleClick);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <div onClick={() => setOpen(!open)}>
        {trigger}
      </div>
      {open && (
        <div
          className={`absolute top-full mt-2 z-50 min-w-[220px] bg-white border border-[#E4E6EB] rounded-lg shadow-lg py-1 animate-in fade-in slide-in-from-top-2 motion-reduce:transition-none ${
            align === "right" ? "right-0" : "left-0"
          }`}
        >
          {children}
        </div>
      )}
    </div>
  );
}

// --- Avatar ---
function Avatar({
  user,
  size = "md",
}: {
  user: DashboardUser;
  size?: "sm" | "md";
}) {
  const initials = user.name
    .split(" ")
    .map((n) => n[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  const sizeClass = size === "sm" ? "w-7 h-7 text-xs" : "w-8 h-8 text-sm";

  if (user.avatarUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={user.avatarUrl}
        alt={user.name}
        className={`${sizeClass} rounded-full object-cover border border-[#E4E6EB]`}
      />
    );
  }

  return (
    <div
      className={`${sizeClass} rounded-full bg-[#0866FF] text-white font-semibold flex items-center justify-center`}
      aria-hidden="true"
    >
      {initials}
    </div>
  );
}

export function DashboardHeader({
  user,
  pageTitle,
  breadcrumbs,
  brand,
  showSearch = false,
  onOpenSearch,
  notifications = [],
  onNotificationsOpen,
  onNotificationClick,
  onToggleMobileNav,
  onLogout,
  actions,
  className = "",
}: DashboardHeaderProps) {
  const unreadCount = notifications.filter((n) => !n.read).length;
  const uniqueId = useId();

  return (
    <header
      className={`sticky top-0 z-30 flex items-center gap-2 md:gap-3 h-16 px-3 md:px-6 bg-white border-b border-[#E4E6EB] ${className}`}
    >
      {/* Mobile hamburger */}
      {onToggleMobileNav && (
        <button
          type="button"
          onClick={onToggleMobileNav}
          aria-label="Toggle navigation menu"
          className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-md text-[#171717] hover:bg-[#F2F4F7] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0866FF] shrink-0"
        >
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        </button>
      )}

      {/* Brand + Page Title */}
      <div className="flex items-center gap-3 min-w-0 flex-1">
        {/* Brand (hidden on mobile to save space) */}
        <div className="hidden md:flex items-center shrink-0">
          {brand || (
            <Link href="/" className="text-base font-bold text-[#171717] hover:text-[#0866FF] transition-colors">
              BuildCore
            </Link>
          )}
        </div>

        {/* Divider */}
        {pageTitle && <div className="hidden md:block h-6 w-px bg-[#E4E6EB] shrink-0" aria-hidden="true" />}

        {/* Page title / breadcrumbs */}
        <div className="min-w-0">
          {pageTitle && (
            <h1 className="text-sm md:text-base font-semibold text-[#171717] truncate">
              {pageTitle}
            </h1>
          )}
          {breadcrumbs && breadcrumbs.length > 0 && (
            <nav aria-label="Breadcrumb" className="hidden md:block">
              <ol className="flex items-center gap-1 text-xs text-[#65676B]">
                {breadcrumbs.map((bc, i) => (
                  <li key={`${bc.label}-${i}`} className="flex items-center gap-1 min-w-0">
                    {bc.href ? (
                      <Link href={bc.href} className="hover:text-[#0866FF] transition-colors truncate max-w-[120px]">
                        {bc.label}
                      </Link>
                    ) : (
                      <span className="truncate max-w-[120px]">{bc.label}</span>
                    )}
                    {i < breadcrumbs.length - 1 && (
                      <svg className="w-3 h-3 text-[#65676B] shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                      </svg>
                    )}
                  </li>
                ))}
              </ol>
            </nav>
          )}
        </div>
      </div>

      {/* Right controls */}
      <div className="flex items-center gap-1 md:gap-2 shrink-0">
        {/* Search trigger */}
        {showSearch && onOpenSearch && (
          <button
            type="button"
            onClick={onOpenSearch}
            aria-label="Open search"
            className="hidden md:flex items-center gap-2 px-3 h-9 rounded-md text-sm text-[#65676B] bg-[#F2F4F7] hover:bg-[#E4E6EB] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0866FF] min-w-[180px]"
          >
            <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <span className="flex-1 text-left">Search...</span>
            <kbd className="px-1.5 py-0.5 text-[10px] font-medium bg-white border border-[#E4E6EB] rounded">⌘K</kbd>
          </button>
        )}

        {/* Mobile search icon */}
        {showSearch && onOpenSearch && (
          <button
            type="button"
            onClick={onOpenSearch}
            aria-label="Open search"
            className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-md text-[#171717] hover:bg-[#F2F4F7] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0866FF]"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </button>
        )}

        {/* Custom actions */}
        {actions}

        {/* Notifications */}
        {notifications.length > 0 || onNotificationsOpen ? (
          <Dropdown
            trigger={
              <button
                type="button"
                onClick={onNotificationsOpen}
                aria-label={`Notifications${unreadCount > 0 ? `, ${unreadCount} unread` : ""}`}
                className="relative inline-flex items-center justify-center w-10 h-10 rounded-md text-[#171717] hover:bg-[#F2F4F7] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0866FF]"
              >
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
                </svg>
                {unreadCount > 0 && (
                  <span
                    className="absolute top-1 right-1 min-w-[16px] h-4 px-1 flex items-center justify-center text-[10px] font-bold bg-[#D92D20] text-white rounded-full ring-2 ring-white"
                    aria-hidden="true"
                  >
                    {unreadCount > 9 ? "9+" : unreadCount}
                  </span>
                )}
              </button>
            }
          >
            {notifications.length === 0 ? (
              <div className="px-4 py-6 text-center text-sm text-[#65676B]">
                No notifications
              </div>
            ) : (
              <>
                <div className="px-4 py-2 border-b border-[#E4E6EB]">
                  <p className="text-xs font-semibold text-[#171717] uppercase tracking-wider">
                    Notifications
                  </p>
                </div>
                <div className="max-h-80 overflow-y-auto">
                  {notifications.map((notif) => (
                    <button
                      key={notif.id}
                      type="button"
                      onClick={() => onNotificationClick?.(notif)}
                      className={`w-full text-left px-4 py-3 hover:bg-[#F2F4F7] transition-colors border-b border-[#E4E6EB] last:border-0 ${
                        !notif.read ? "bg-[#0866FF]/5" : ""
                      }`}
                    >
                      <p className="text-sm font-medium text-[#171717] line-clamp-2">{notif.title}</p>
                      <p className="text-xs text-[#65676B] mt-0.5">{notif.timestamp}</p>
                    </button>
                  ))}
                </div>
              </>
            )}
          </Dropdown>
        ) : null}

        {/* Account menu */}
        {user && (
          <Dropdown
            trigger={
              <button
                type="button"
                aria-label="Open account menu"
                className="inline-flex items-center gap-2 p-1 rounded-md hover:bg-[#F2F4F7] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0866FF]"
              >
                <Avatar user={user} />
                <svg className="hidden md:block w-3 h-3 text-[#65676B]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5} aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                </svg>
              </button>
            }
          >
            <div className="px-4 py-3 border-b border-[#E4E6EB]">
              <p className="text-sm font-semibold text-[#171717] truncate">{user.name}</p>
              <p className="text-xs text-[#65676B] truncate">{user.email}</p>
              {user.roleLabel && (
                <p className="text-[10px] font-medium text-[#0866FF] uppercase tracking-wider mt-1">
                  {user.roleLabel}
                </p>
              )}
            </div>
            <div className="py-1">
              <Link
                href="/dashboard/profile"
                className="block px-4 py-2 text-sm text-[#171717] hover:bg-[#F2F4F7] transition-colors"
              >
                Profile
              </Link>
              <Link
                href="/dashboard/settings"
                className="block px-4 py-2 text-sm text-[#171717] hover:bg-[#F2F4F7] transition-colors"
              >
                Settings
              </Link>
            </div>
            {onLogout && (
              <div className="border-t border-[#E4E6EB] py-1">
                <button
                  type="button"
                  onClick={onLogout}
                  className="block w-full text-left px-4 py-2 text-sm text-[#D92D20] hover:bg-[#F2F4F7] transition-colors"
                >
                  Log out
                </button>
              </div>
            )}
          </Dropdown>
        )}
      </div>
    </header>
  );
}