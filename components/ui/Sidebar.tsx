"use client";

import React, { useState, useEffect, useId } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Drawer } from "./Drawer";
import { Tooltip } from "./Tooltip";

// --- Types ---
export type SidebarNavItem = {
  id?: string;
  label: string;
  href?: string;
  icon?: React.ReactNode;
  badge?: number | string;
  badgeNode?: React.ReactNode;
  disabled?: boolean;
  external?: boolean;
  /** --- NEW --- Nested sub-items (renders as expandable group) */
  children?: SidebarNavItem[];
};

export type SidebarNavSection = {
  title?: string;
  items: SidebarNavItem[];
};

type SidebarProps = {
  brand: React.ReactNode;
  navigation: SidebarNavSection[];
  profile?: React.ReactNode;
  footerActions?: React.ReactNode;
  ariaLabel?: string;
  persistCollapse?: boolean;
  className?: string;
  /** --- NEW --- Controlled mobile drawer open state */
  mobileOpen?: boolean;
  /** --- NEW --- Mobile drawer open state callback */
  onMobileOpenChange?: (open: boolean) => void;
};

// --- Helpers ---
const isActive = (pathname: string, href?: string): boolean => {
  if (!href) return false;
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
};

/** Check if any descendant is active */
const hasActiveChild = (pathname: string, item: SidebarNavItem): boolean => {
  if (!item.children) return false;
  return item.children.some(
    (child) => isActive(pathname, child.href) || hasActiveChild(pathname, child)
  );
};

const STORAGE_KEY = "buildcore:sidebar-collapsed";

// --- NavItem (extended for expandable children) ---
function NavItem({
  item,
  collapsed,
  depth = 0,
  onClick,
}: {
  item: SidebarNavItem;
  collapsed: boolean;
  depth?: number;
  onClick?: () => void;
}) {
  const pathname = usePathname();
  const hasChildren = !!item.children && item.children.length > 0;
  const childActive = hasActiveChild(pathname, item);
  const selfActive = isActive(pathname, item.href);
  const active = selfActive || childActive;

  // Auto-expand if a child is active
  const [open, setOpen] = useState(childActive);

  useEffect(() => {
    if (childActive) setOpen(true);
  }, [childActive]);

  const indentStyle = depth > 0 ? { paddingLeft: `${depth * 16}px` } : undefined;

  const baseClass = `flex items-center gap-3 px-3 py-2 rounded-md transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0866FF] focus-visible:ring-offset-1
    ${active ? "bg-[#0866FF]/10 text-[#0866FF] font-semibold" : "text-[#171717] hover:bg-[#F2F4F7]"}
    ${item.disabled ? "opacity-50 cursor-not-allowed pointer-events-none" : ""}
    ${collapsed && depth === 0 ? "justify-center" : ""}
  `;

  const inner = (
    <>
      {item.icon && (
        <span className="shrink-0 w-5 h-5 flex items-center justify-center" aria-hidden="true">
          {item.icon}
        </span>
      )}
      {!collapsed && (
        <>
          <span className="flex-1 text-sm font-medium truncate">{item.label}</span>
          {(item.badge !== undefined || item.badgeNode) && (
            <span className="shrink-0 min-w-[20px] h-5 px-1.5 flex items-center justify-center rounded-full bg-[#0866FF] text-white text-[10px] font-semibold">
              {item.badgeNode ?? item.badge}
            </span>
          )}
          {item.disabled && (
            <span className="shrink-0 text-[10px] font-medium text-[#65676B]">Unavailable</span>
          )}
          {hasChildren && (
            <svg
              className={`shrink-0 w-3 h-3 text-[#65676B] transition-transform duration-150 motion-reduce:transition-none ${open ? "rotate-90" : ""}`}
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2.5}
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
            </svg>
          )}
        </>
      )}
    </>
  );

  // Item with expandable children
  if (hasChildren) {
    // Collapsed mode: clicking navigates directly (no room for sub-items)
    if (collapsed && depth === 0) {
      return (
        <li>
          <Tooltip content={item.label}>
            <Link href={item.href || "#"} onClick={onClick} aria-label={item.label} className={baseClass}>
              {inner}
            </Link>
          </Tooltip>
        </li>
      );
    }

    return (
      <li>
        <button
          type="button"
          onClick={() => {
            if (item.href && !hasChildren) {
              onClick?.();
            } else {
              setOpen((o) => !o);
            }
          }}
          disabled={item.disabled}
          aria-expanded={open}
          aria-current={selfActive ? "page" : undefined}
          className={`${baseClass} w-full text-left`}
          style={indentStyle}
        >
          {inner}
        </button>
        {open && (
          <ul className="mt-0.5 space-y-0.5">
            {item.children!.map((child) => (
              <NavItem
                key={child.id || child.href || child.label}
                item={child}
                collapsed={false}
                depth={depth + 1}
                onClick={onClick}
              />
            ))}
          </ul>
        )}
      </li>
    );
  }

  // Leaf item
  if (item.disabled) {
    return (
      <li>
        <span
          aria-disabled="true"
          aria-label={`${item.label}, unavailable`}
          title={`${item.label} is unavailable`}
          className={baseClass}
        >
          {inner}
        </span>
      </li>
    );
  }

  if (collapsed && depth === 0) {
    return (
      <li>
        <Tooltip content={item.label}>
          <Link href={item.href || "#"} onClick={onClick} aria-label={item.label} className={baseClass}>
            {inner}
          </Link>
        </Tooltip>
      </li>
    );
  }

  return (
    <li>
      <Link
        href={item.href || "#"}
        onClick={onClick}
        aria-current={active ? "page" : undefined}
        className={baseClass}
        style={indentStyle}
      >
        {inner}
      </Link>
    </li>
  );
}

// --- NavSections ---
function NavSections({
  navigation,
  collapsed,
  onItemClick,
}: {
  navigation: SidebarNavSection[];
  collapsed: boolean;
  onItemClick?: () => void;
}) {
  return (
    <div className="space-y-6">
      {navigation.map((section, idx) => (
        <div key={section.title || `section-${idx}`}>
          {!collapsed && section.title && (
            <p className="px-3 mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#65676B]">
              {section.title}
            </p>
          )}
          {collapsed && section.title && idx > 0 && (
            <div className="mx-3 mb-2 border-t border-[#E4E6EB]" aria-hidden="true" />
          )}
          <ul className="space-y-0.5">
            {section.items.map((item) => (
              <NavItem
                key={item.id || item.href || item.label}
                item={item}
                collapsed={collapsed}
                onClick={onItemClick}
              />
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

// --- Desktop Sidebar ---
function DesktopSidebar({
  brand,
  navigation,
  profile,
  footerActions,
  ariaLabel,
  persistCollapse,
  className,
}: SidebarProps & { ariaLabel: string }) {
  const [collapsed, setCollapsed] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    if (!persistCollapse) {
      setHydrated(true);
      return;
    }
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === "true") setCollapsed(true);
    } catch {}
    setHydrated(true);
  }, [persistCollapse]);

  useEffect(() => {
    if (!persistCollapse || !hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY, String(collapsed));
    } catch {}
  }, [collapsed, persistCollapse, hydrated]);

  return (
    <aside
      className={`hidden md:flex flex-col shrink-0 bg-white border-r border-[#E4E6EB] transition-[width] duration-200 motion-reduce:transition-none
        ${collapsed ? "w-16" : "w-64"} ${className}`}
    >
      <div className={`flex items-center h-16 px-3 border-b border-[#E4E6EB] ${collapsed ? "justify-center" : "justify-between"}`}>
        {!collapsed && <div className="flex-1 min-w-0">{brand}</div>}
        {collapsed && <div className="flex items-center justify-center w-10 h-10">{brand}</div>}
        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          aria-expanded={!collapsed}
          className="shrink-0 p-1.5 text-[#65676B] hover:text-[#171717] hover:bg-[#F2F4F7] rounded-md transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0866FF]"
        >
          <svg className={`w-4 h-4 transition-transform duration-200 motion-reduce:transition-none ${collapsed ? "rotate-180" : ""}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M11 19l-7-7 7-7m8 14l-7-7 7-7" />
          </svg>
        </button>
      </div>

      <nav aria-label={ariaLabel} className="flex-1 overflow-y-auto px-2 py-4">
        <NavSections navigation={navigation} collapsed={collapsed} />
      </nav>

      {(profile || footerActions) && (
        <div className="shrink-0 border-t border-[#E4E6EB] p-2">
          {profile && <div className="mb-2">{profile}</div>}
          {footerActions && <div>{footerActions}</div>}
        </div>
      )}
    </aside>
  );
}

// --- Mobile Sidebar (with controlled open support) ---
function MobileSidebar({
  brand,
  navigation,
  profile,
  footerActions,
  ariaLabel,
  mobileOpen,
  onMobileOpenChange,
}: SidebarProps & { ariaLabel: string }) {
  const [internalOpen, setInternalOpen] = useState(false);
  const pathname = usePathname();
  const uniqueId = useId();

  const isControlled = mobileOpen !== undefined;
  const open = isControlled ? mobileOpen : internalOpen;
  const setOpen = (val: boolean) => {
    if (!isControlled) setInternalOpen(val);
    onMobileOpenChange?.(val);
  };

  useEffect(() => {
    if (open) setOpen(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Open sidebar"
        aria-expanded={open}
        aria-controls={`${uniqueId}-sidebar`}
        className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-md text-[#171717] hover:bg-[#F2F4F7] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0866FF]"
      >
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
        </svg>
      </button>

      <Drawer open={open} onClose={() => setOpen(false)} placement="left" size="md" title="">
        <div id={`${uniqueId}-sidebar`} className="flex flex-col h-full -m-4 md:-m-6">
          <div className="h-16 px-4 flex items-center border-b border-[#E4E6EB] shrink-0">{brand}</div>
          <nav aria-label={ariaLabel} className="flex-1 overflow-y-auto px-2 py-4">
            <NavSections navigation={navigation} collapsed={false} onItemClick={() => setOpen(false)} />
          </nav>
          {(profile || footerActions) && (
            <div className="shrink-0 border-t border-[#E4E6EB] p-3">
              {profile && <div className="mb-2">{profile}</div>}
              {footerActions && <div>{footerActions}</div>}
            </div>
          )}
        </div>
      </Drawer>
    </>
  );
}

// --- Main Export ---
export function Sidebar(props: SidebarProps) {
  const { ariaLabel = "Dashboard navigation", mobileOpen } = props;

  return (
    <>
      <DesktopSidebar {...props} ariaLabel={ariaLabel} />
      <MobileSidebar {...props} ariaLabel={ariaLabel} mobileOpen={mobileOpen} />
    </>
  );
}