"use client";

import React from "react";
import { Sidebar, SidebarNavSection, SidebarNavItem } from "@/components/ui/Sidebar";

// --- Types ---
export type DashboardNavItem = SidebarNavItem;
export type DashboardNavSection = SidebarNavSection;

type DashboardSidebarProps = {
  /** Sections of navigation for this role */
  sections: DashboardNavSection[];
  /** Logged-in user (for the profile slot) */
  user?: {
    name: string;
    roleLabel?: string;
    avatarUrl?: string;
  };
  /** Brand / logo slot */
  brand?: React.ReactNode;
  /** Controlled mobile drawer open state (lifted from DashboardHeader) */
  mobileOpen?: boolean;
  /** Callback when the mobile drawer open state changes */
  onMobileOpenChange?: (open: boolean) => void;
  /** Logout callback */
  onLogout?: () => void;
  /** Accessible label for the nav landmark */
  ariaLabel?: string;
  /** Persist the collapse state across sessions */
  persistCollapse?: boolean;
  /** Custom class */
  className?: string;
};

// --- Avatar (inline, no dependency on other components) ---
function MiniAvatar({ name, avatarUrl }: { name: string; avatarUrl?: string }) {
  if (avatarUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={avatarUrl}
        alt={name}
        className="w-8 h-8 rounded-full object-cover border border-[#E4E6EB] shrink-0"
      />
    );
  }
  const initials = name
    .split(" ")
    .map((n) => n[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
  return (
    <div className="w-8 h-8 rounded-full bg-[#0866FF] text-white text-xs font-semibold flex items-center justify-center shrink-0">
      {initials}
    </div>
  );
}

export function DashboardSidebar({
  sections,
  user,
  brand,
  mobileOpen,
  onMobileOpenChange,
  onLogout,
  ariaLabel = "Dashboard navigation",
  persistCollapse = true,
  className = "",
}: DashboardSidebarProps) {
  // Hide internal mobile hamburger if the parent controls open state.
  // The parent (DashboardHeader) supplies the hamburger.
  const parentControlsMobile = mobileOpen !== undefined;

  return (
    <div className={className}>
      <Sidebar
        brand={brand || <span className="font-bold text-base text-[#171717]">BuildCore</span>}
        navigation={sections}
        ariaLabel={ariaLabel}
        persistCollapse={persistCollapse}
        mobileOpen={mobileOpen}
        onMobileOpenChange={onMobileOpenChange}
        profile={
          user && (
            <div className="flex items-center gap-2 px-2 py-1.5">
              <MiniAvatar name={user.name} avatarUrl={user.avatarUrl} />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-[#171717] truncate">{user.name}</p>
                {user.roleLabel && (
                  <p className="text-[11px] text-[#65676B] truncate">{user.roleLabel}</p>
                )}
              </div>
            </div>
          )
        }
        footerActions={
          onLogout && (
            <button
              type="button"
              onClick={onLogout}
              className="w-full flex items-center gap-2 px-3 py-2 text-sm font-medium text-[#65676B] hover:text-[#D92D20] hover:bg-[#F2F4F7] rounded-md transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0866FF]"
            >
              <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
              </svg>
              Log out
            </button>
          )
        }
      />

      {/* Suppress the internal mobile hamburger when the parent controls state */}
      {parentControlsMobile && (
        <style>{`
          .md\\:hidden > button[aria-label="Open sidebar"] {
            display: none !important;
          }
        `}</style>
      )}
    </div>
  );
}