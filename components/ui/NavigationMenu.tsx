"use client";

import React, { useState, useId } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Popover } from "./Popover";
import { Drawer } from "./Drawer";

// --- Types ---
export type NavigationItem = {
  id?: string;
  label: string;
  href?: string;
  icon?: React.ReactNode;
  description?: string;
  disabled?: boolean;
  /** Submenu items */
  children?: NavigationItem[];
  /** Group heading inside submenus */
  section?: string;
  /** External link */
  external?: boolean;
};

type NavigationMenuProps = {
  items: NavigationItem[];
  /** "desktop" shows horizontal nav, "mobile" shows hamburger + drawer */
  variant?: "desktop" | "mobile";
  /** Accessible label for the nav landmark */
  ariaLabel?: string;
  /** Custom class for the wrapper */
  className?: string;
};

// --- Helpers ---
const isActive = (pathname: string, href?: string): boolean => {
  if (!href) return false;
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
};

const hasActiveChild = (pathname: string, item: NavigationItem): boolean => {
  if (item.children) {
    return item.children.some((child) => isActive(pathname, child.href));
  }
  return false;
};

// --- Link renderer (internal vs external) ---
const NavLink = ({
  item,
  onClick,
  className,
  children,
}: {
  item: NavigationItem;
  onClick?: () => void;
  className?: string;
  children: React.ReactNode;
}) => {
  if (item.external && item.href) {
    return (
      <a
        href={item.href}
        target="_blank"
        rel="noopener noreferrer"
        onClick={onClick}
        className={className}
      >
        {children}
      </a>
    );
  }
  if (item.href) {
    return (
      <Link href={item.href} onClick={onClick} className={className}>
        {children}
      </Link>
    );
  }
  return <span className={className}>{children}</span>;
};

// --- Submenu Content (shared between desktop popover and mobile drawer) ---
const SubmenuContent = ({
  item,
  onItemClick,
}: {
  item: NavigationItem;
  onItemClick?: () => void;
}) => {
  const pathname = usePathname();
  
  if (!item.children || item.children.length === 0) return null;

  // Group by section
  const groups = item.children.reduce((acc, child) => {
    const section = child.section || "General";
    if (!acc[section]) acc[section] = [];
    acc[section].push(child);
    return acc;
  }, {} as Record<string, NavigationItem[]>);

  return (
    <div className="space-y-4">
      {Object.entries(groups).map(([section, children]) => (
        <div key={section}>
          {section !== "General" && (
            <p className="px-2 mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#65676B]">
              {section}
            </p>
          )}
          <ul className="space-y-0.5">
            {children.map((child) => {
              const active = isActive(pathname, child.href);
              const childClass = `flex items-start gap-2.5 px-2 py-2 rounded-md text-sm transition-colors
                ${child.disabled ? "opacity-50 cursor-not-allowed" : "hover:bg-[#F2F4F7]"}
                ${active ? "bg-[#0866FF]/5" : ""}
              `;
              return (
                <li key={child.id || child.label}>
                  <NavLink
                    item={child}
                    onClick={onItemClick}
                    className={childClass}
                  >
                    {child.icon && (
                      <span className="shrink-0 w-4 h-4 text-[#65676B] mt-0.5" aria-hidden="true">
                        {child.icon}
                      </span>
                    )}
                    <span className="flex-1 min-w-0">
                      <span className={`block font-medium ${active ? "text-[#0866FF]" : "text-[#171717]"}`}>
                        {child.label}
                      </span>
                      {child.description && (
                        <span className="block text-xs text-[#65676B] mt-0.5">{child.description}</span>
                      )}
                    </span>
                  </NavLink>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </div>
  );
};

// --- Desktop Nav ---
function DesktopNav({ items, ariaLabel }: { items: NavigationItem[]; ariaLabel: string }) {
  const pathname = usePathname();

  return (
    <nav aria-label={ariaLabel}>
      <ul className="flex items-center gap-1">
        {items.map((item) => {
          const active = isActive(pathname, item.href) || hasActiveChild(pathname, item);
          const hasChildren = !!item.children && item.children.length > 0;
          const linkClass = `inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium rounded-md transition-colors
            ${item.disabled ? "opacity-50 cursor-not-allowed text-[#65676B]" : ""}
            ${active ? "text-[#0866FF] bg-[#0866FF]/5" : "text-[#171717] hover:bg-[#F2F4F7]"}
          `;

          // Parent with children → Popover submenu
          if (hasChildren) {
            return (
              <li key={item.id || item.label}>
                <Popover
                  trigger={
                    <button
                      type="button"
                      disabled={item.disabled}
                      aria-haspopup="true"
                      aria-current={active ? "page" : undefined}
                      className={`${linkClass} cursor-pointer`}
                    >
                      {item.icon && (
                        <span className="w-4 h-4" aria-hidden="true">{item.icon}</span>
                      )}
                      {item.label}
                      <svg
                        className="w-3 h-3 ml-0.5 text-[#65676B]"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                        strokeWidth={2.5}
                        aria-hidden="true"
                      >
                        <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                      </svg>
                    </button>
                  }
                  placement="bottom"
                  widthClass="w-80"
                  showArrow={false}
                  className="p-3"
                >
                  <SubmenuContent item={item} />
                </Popover>
              </li>
            );
          }

          // Plain link
          return (
            <li key={item.id || item.label}>
              <NavLink
                item={item}
                className={linkClass}
              >
                {item.icon && <span className="w-4 h-4" aria-hidden="true">{item.icon}</span>}
                {item.label}
              </NavLink>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

// --- Mobile Nav ---
function MobileNav({ items, ariaLabel }: { items: NavigationItem[]; ariaLabel: string }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const uniqueId = useId();

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Open navigation menu"
        aria-expanded={open}
        aria-controls={`${uniqueId}-drawer`}
        className="inline-flex items-center justify-center w-10 h-10 rounded-md text-[#171717] hover:bg-[#F2F4F7] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0866FF]"
      >
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
        </svg>
      </button>

      <Drawer
        open={open}
        onClose={() => setOpen(false)}
        placement="right"
        size="md"
        title="Menu"
      >
        <nav aria-label={ariaLabel} className="space-y-1">
          {items.map((item) => {
            const active = isActive(pathname, item.href) || hasActiveChild(pathname, item);
            const hasChildren = !!item.children && item.children.length > 0;

            return (
              <div key={item.id || item.label}>
                <NavLink
                  item={item}
                  onClick={() => !hasChildren && setOpen(false)}
                  className={`flex items-center gap-2 px-3 py-2.5 text-sm font-medium rounded-md transition-colors
                    ${item.disabled ? "opacity-50 cursor-not-allowed" : "hover:bg-[#F2F4F7]"}
                    ${active ? "text-[#0866FF] bg-[#0866FF]/5" : "text-[#171717]"}
                  `}
                >
                  {item.icon && <span className="w-4 h-4" aria-hidden="true">{item.icon}</span>}
                  {item.label}
                </NavLink>
                {hasChildren && (
                  <div className="ml-4 mt-1 pl-3 border-l border-[#E4E6EB]">
                    <SubmenuContent
                      item={item}
                      onItemClick={() => setOpen(false)}
                    />
                  </div>
                )}
              </div>
            );
          })}
        </nav>
      </Drawer>
    </>
  );
}

// --- Main Export ---
export function NavigationMenu({
  items,
  variant = "desktop",
  ariaLabel = "Main navigation",
  className = "",
}: NavigationMenuProps) {
  if (variant === "mobile") {
    return (
      <div className={className}>
        <MobileNav items={items} ariaLabel={ariaLabel} />
      </div>
    );
  }

  return (
    <div className={className}>
      <DesktopNav items={items} ariaLabel={ariaLabel} />
    </div>
  );
}