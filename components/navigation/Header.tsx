"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { DiscoverySearch } from "@/components/discovery/DiscoverySearch";
import { LanguageSelector } from "@/components/navigation/LanguageSelector";

// =============================================================================
// BUILDCORE SOLUTIONS — Primary Header
// Sticky navigation for every route rendered under app/layout.tsx.
// Client component: interactivity (menus, focus, keyboard, scroll) requires it.
// Palette: white / black / blue / grey-light / grey-medium only. No purple.
// =============================================================================

// -----------------------------------------------------------------------------
// Types
// -----------------------------------------------------------------------------
type Division = {
  name: string;
  href: string;
  description: string;
};

type Language = {
  code: string;
  label: string;
  available: boolean;
};

// -----------------------------------------------------------------------------
// Divisions — public landing pages use these stable slugs.
// -----------------------------------------------------------------------------
const DIVISIONS: readonly Division[] = [
  { name: "Engineering", href: "/divisions/engineering", description: "Structural, civil and architectural consultancy" },
  { name: "Construction", href: "/divisions/construction", description: "Project planning, coordination and site supervision" },
  { name: "BuildCore Supply", href: "/divisions/supply", description: "Materials, equipment and supplier quotations" },
  { name: "Properties", href: "/divisions/properties", description: "Residential and commercial property services" },
  { name: "Legal & Contracts", href: "/divisions/legal", description: "Construction contracts and legal support" },
  { name: "Digital Solutions", href: "/divisions/digital", description: "Websites, automation and digital transformation" },
  { name: "Academy", href: "/divisions/academy", description: "AutoCAD, Revit, BIM and technical training" },
  { name: "EngiConnect", href: "/divisions/engiconnect", description: "Verified professional network and discovery" },
];

// -----------------------------------------------------------------------------
// Languages — only languages with tested coverage are listed.
// See docs/DESIGN_SYSTEM.md §10.5. Additional languages appear when translated.
// -----------------------------------------------------------------------------
const LANGUAGES: readonly Language[] = [
  { code: "en", label: "English", available: true },
  { code: "sw", label: "Kiswahili", available: true },
  { code: "fr", label: "Français", available: true },
  { code: "ar", label: "العربية", available: true },
  { code: "pt", label: "Português", available: true },
  { code: "es", label: "Español", available: true },
];

// -----------------------------------------------------------------------------
// Icons — inline SVGs, 24×24, 1.5px stroke, round caps. Matches design system.
// -----------------------------------------------------------------------------
function ChevronDownIcon({ className = "" }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

function SearchIcon({ className = "" }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </svg>
  );
}

function GlobeIcon({ className = "" }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18" />
      <path d="M12 3a14 14 0 0 1 0 18a14 14 0 0 1 0-18Z" />
    </svg>
  );
}

function MenuIcon({ className = "" }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M4 7h16M4 12h16M4 17h16" />
    </svg>
  );
}

function CloseIcon({ className = "" }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M6 6l12 12M18 6l-12 12" />
    </svg>
  );
}

// =============================================================================
// Main Header
// =============================================================================
export default function Header() {
  const pathname = usePathname();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [divisionsOpen, setDivisionsOpen] = useState(false);
  const [langOpen, setLangOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  const menuBtnRef = useRef<HTMLButtonElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const wasMobileOpen = useRef(false);

  // --- Close every panel ---
  const closeAll = () => {
    setDivisionsOpen(false);
    setLangOpen(false);
    setSearchOpen(false);
    setMobileOpen(false);
  };

  // --- Toggle helpers (only one panel open at a time) ---
  const toggleDivisions = () => {
    setDivisionsOpen((v) => !v);
    setLangOpen(false);
    setSearchOpen(false);
  };

  const toggleLang = () => {
    setLangOpen((v) => !v);
    setDivisionsOpen(false);
    setSearchOpen(false);
  };

  const toggleSearch = () => {
    setSearchOpen((v) => !v);
    setDivisionsOpen(false);
    setLangOpen(false);
  };

  // --- Escape closes everything ---
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeAll();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // --- Border appears after 24px of scroll (per design system §5.2) ---
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // --- Focus management for the mobile sheet ---
  useEffect(() => {
    if (mobileOpen) {
      wasMobileOpen.current = true;
      closeBtnRef.current?.focus();
    } else if (wasMobileOpen.current) {
      wasMobileOpen.current = false;
      menuBtnRef.current?.focus();
    }
  }, [mobileOpen]);

  // --- Body scroll lock while the mobile sheet is open ---
  useEffect(() => {
    if (!mobileOpen) return;
    const original = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = original;
    };
  }, [mobileOpen]);

  // --- Highlight the Divisions trigger when any division route is active ---
  const isDivisionActive = DIVISIONS.some(
    (d) => pathname === d.href || pathname?.startsWith(d.href + "/")
  );

  // -------------------------------------------------------------------------
  // Render
  // -------------------------------------------------------------------------
  return (
    <>
      <header
        className={`sticky top-0 z-50 bg-white transition-colors duration-150 ${
          scrolled ? "border-b border-[#E4E7EC]" : "border-b border-transparent"
        }`}
      >
        <div className="mx-auto max-w-[1280px] px-4 lg:px-6 xl:px-8">
          <div className="flex h-16 items-center justify-between gap-4 xl:h-[72px]">

            {/* -------- Brand -------- */}
            <Link
              href="/"
              className="flex shrink-0 flex-col leading-tight"
              aria-label="BUILDCORE SOLUTIONS — home"
            >
              <span className="text-[15px] font-semibold tracking-tight text-black xl:text-[16px]">
                BUILDCORE SOLUTIONS
              </span>
              <span className="hidden text-[11px] text-grey-medium xl:inline">
                Your Vision. Our Expertise. One Solution.
              </span>
            </Link>

            {/* -------- Desktop primary nav -------- */}
            <nav
              aria-label="Primary"
              className="hidden items-center gap-1 lg:flex"
            >
              <button
                type="button"
                onClick={toggleDivisions}
                aria-expanded={divisionsOpen}
                aria-haspopup="true"
                className={`inline-flex h-9 items-center gap-1 rounded-[4px] px-3 text-[14px] font-medium transition-colors duration-150 hover:bg-black/[0.04] ${
                  isDivisionActive || divisionsOpen
                    ? "text-black"
                    : "text-black/80"
                }`}
              >
                Divisions
                <ChevronDownIcon
                  className={`h-4 w-4 transition-transform duration-150 ${
                    divisionsOpen ? "rotate-180" : ""
                  }`}
                />
              </button>

              <Link
                href="/intelligence"
                className={`inline-flex h-9 items-center rounded-[4px] px-3 text-[14px] font-medium transition-colors duration-150 hover:bg-black/[0.04] hover:text-black hover:no-underline ${
                  pathname === "/intelligence" ? "text-black" : "text-black/80"
                }`}
              >
                Intelligence
              </Link>
              <Link
                href="/about"
                className="inline-flex h-9 items-center rounded-[4px] px-3 text-[14px] font-medium text-black/80 transition-colors duration-150 hover:bg-black/[0.04] hover:text-black hover:no-underline"
              >
                About
              </Link>
              <Link
                href="/stories"
                className="inline-flex h-9 items-center rounded-[4px] px-3 text-[14px] font-medium text-black/80 transition-colors duration-150 hover:bg-black/[0.04] hover:text-black hover:no-underline"
              >
                Stories
              </Link>
              <Link
                href="/contact"
                className="inline-flex h-9 items-center rounded-[4px] px-3 text-[14px] font-medium text-black/80 transition-colors duration-150 hover:bg-black/[0.04] hover:text-black hover:no-underline"
              >
                Contact
              </Link>
            </nav>

            {/* -------- Right utilities -------- */}
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={toggleSearch}
                aria-label="Open search"
                aria-expanded={searchOpen}
                className="inline-flex h-11 w-11 items-center justify-center rounded-[4px] text-black/70 transition-colors duration-150 hover:bg-black/[0.04] hover:text-black"
              >
                <SearchIcon className="h-5 w-5" />
              </button>

              <button
                type="button"
                onClick={toggleLang}
                aria-label="Change language"
                aria-expanded={langOpen}
                aria-haspopup="true"
                className="inline-flex h-11 w-11 items-center justify-center rounded-[4px] text-black/70 transition-colors duration-150 hover:bg-black/[0.04] hover:text-black"
              >
                <GlobeIcon className="h-5 w-5" />
              </button>

              <Link
                href="/login"
                className="hidden h-9 items-center rounded-[4px] px-3 text-[14px] font-medium text-black/80 transition-colors hover:bg-black/[0.04] lg:inline-flex"
              >
                Sign in
              </Link>
              <Link
                href="/register"
                className="hidden h-9 items-center rounded-[4px] bg-blue px-3 text-[14px] font-medium text-white transition-colors hover:bg-[#0557DB] lg:inline-flex"
              >
                Get started
              </Link>

              <button
                ref={menuBtnRef}
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-label="Open menu"
                aria-expanded={mobileOpen}
                aria-controls="mobile-menu"
                className="inline-flex h-11 w-11 items-center justify-center rounded-[4px] text-black/70 transition-colors duration-150 hover:bg-black/[0.04] hover:text-black lg:hidden"
              >
                <MenuIcon className="h-5 w-5" />
              </button>
            </div>

          </div>
        </div>
      </header>

      {/* -------- Mega-menu (divisions) -------- */}
      {divisionsOpen && (
        <MegaMenu onClose={() => setDivisionsOpen(false)} />
      )}

      {/* -------- Language dropdown -------- */}
      {langOpen && <LangMenu onClose={() => setLangOpen(false)} />}

      {/* -------- Search panel -------- */}
      {searchOpen && <SearchPanel onClose={() => setSearchOpen(false)} />}

      {/* -------- Mobile sheet -------- */}
      {mobileOpen && (
        <MobileMenu
          onClose={() => setMobileOpen(false)}
          closeBtnRef={closeBtnRef}
        />
      )}
    </>
  );
}

// =============================================================================
// Mega-menu — eight divisions in a 2×4 grid
// =============================================================================
function MegaMenu({ onClose }: { onClose: () => void }) {
  return (
    <>
      <div
        className="fixed inset-0 top-16 z-30 bg-black/[0.06] xl:top-[72px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        className="fixed left-0 right-0 top-16 z-40 border-b border-[#E4E7EC] bg-white shadow-[0_4px_12px_rgba(23,23,23,0.08)] xl:top-[72px]"
        role="region"
        aria-label="Divisions"
      >
        <div className="mx-auto max-w-[1280px] px-4 py-6 lg:px-6 xl:px-8 xl:py-8">
          <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
            {DIVISIONS.map((d) => (
              <Link
                key={d.href}
                href={d.href}
                onClick={onClose}
                className="group flex flex-col rounded-[4px] p-3 transition-colors duration-150 hover:bg-grey-light hover:no-underline"
              >
                <span className="text-[14px] font-semibold text-black">
                  {d.name}
                </span>
                <span className="mt-1 text-[12px] leading-snug text-grey-medium">
                  {d.description}
                </span>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}

// =============================================================================
// Language dropdown
// =============================================================================
function LangMenu({ onClose }: { onClose: () => void }) {
  return (
    <>
      <div
        className="fixed inset-0 top-16 z-30 xl:top-[72px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        className="fixed right-4 top-16 z-40 mt-1 w-56 rounded-[4px] border border-[#E4E7EC] bg-white py-1 shadow-[0_4px_12px_rgba(23,23,23,0.08)] lg:right-6 xl:top-[72px] xl:right-8"
        role="menu"
        aria-label="Language"
      >
        <p className="px-3 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-grey-medium">
          Language
        </p>
        <div className="px-3 pb-3 pt-2">
          <LanguageSelector className="w-full [&>select]:w-full" />
        </div>
      </div>
    </>
  );
}

// =============================================================================
// Search panel — submits to the existing category-scoped search experience.
// =============================================================================
function SearchPanel({ onClose }: { onClose: () => void }) {
  return (
    <>
      <div
        className="fixed inset-0 top-16 z-30 bg-black/[0.48] xl:top-[72px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        className="fixed left-0 right-0 top-16 z-40 border-b border-[#E4E7EC] bg-white xl:top-[72px]"
        role="dialog"
        aria-label="Search"
      >
        <div className="mx-auto max-w-[1280px] px-4 py-6 lg:px-6 xl:px-8">
          <div className="flex items-start gap-3">
            <div className="min-w-0 flex-1">
              <DiscoverySearch initialCategory="services" className="max-w-none" />
              <p className="mt-3 text-[12px] leading-relaxed text-grey-medium">
                Search one category at a time. Live listings depend on the
                corresponding discovery data being available.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close search"
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[4px] text-black/70 hover:bg-black/[0.04] hover:text-black"
            >
              <CloseIcon className="h-5 w-5" />
            </button>
          </div>
        </div>
      </div>
    </>
  );
}

// =============================================================================
// Mobile sheet — full height from logical start edge
// =============================================================================
function MobileMenu({
  onClose,
  closeBtnRef,
}: {
  onClose: () => void;
  closeBtnRef: React.RefObject<HTMLButtonElement | null>;
}) {
  return (
    <div className="fixed inset-0 z-[60]" role="presentation">
      <div
        className="absolute inset-0 bg-black/[0.48]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        id="mobile-menu"
        role="dialog"
        aria-modal="true"
        aria-label="Main menu"
        className="absolute inset-y-0 left-0 flex w-[90%] max-w-sm flex-col bg-white"
      >
        {/* Top bar */}
        <div className="flex h-16 items-center justify-between border-b border-[#E4E7EC] px-4">
          <Link
            href="/"
            onClick={onClose}
            className="text-[15px] font-semibold tracking-tight text-black"
          >
            BUILDCORE SOLUTIONS
          </Link>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="Close menu"
            className="inline-flex h-11 w-11 items-center justify-center rounded-[4px] text-black/70 hover:bg-black/[0.04] hover:text-black"
          >
            <CloseIcon className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable body */}
        <nav
          aria-label="Mobile primary"
          className="flex-1 overflow-y-auto px-4 py-4"
        >
          <Link
            href="/"
            onClick={onClose}
            className="flex h-12 items-center rounded-[4px] text-[15px] font-medium text-black hover:bg-grey-light hover:no-underline"
          >
            Home
          </Link>

          <details className="group" open>
            <summary className="flex h-12 cursor-pointer list-none items-center justify-between rounded-[4px] text-[15px] font-medium text-black hover:bg-grey-light [&::-webkit-details-marker]:hidden">
              Divisions
              <ChevronDownIcon className="h-4 w-4 text-grey-medium transition-transform duration-150 group-open:rotate-180" />
            </summary>
            <ul role="list" className="mb-2 ml-2 border-l border-[#E4E7EC] pl-3">
              {DIVISIONS.map((d) => (
                <li key={d.href}>
                  <Link
                    href={d.href}
                    onClick={onClose}
                    className="flex min-h-[44px] items-center rounded-[4px] px-2 text-[14px] text-black/80 hover:bg-grey-light hover:text-black hover:no-underline"
                  >
                    {d.name}
                  </Link>
                </li>
              ))}
            </ul>
          </details>

          <Link
            href="/intelligence"
            onClick={onClose}
            className="flex h-12 items-center rounded-[4px] text-[15px] font-medium text-black hover:bg-grey-light hover:no-underline"
          >
            BuildCore Intelligence
          </Link>

          <Link
            href="/about"
            onClick={onClose}
            className="flex h-12 items-center rounded-[4px] text-[15px] font-medium text-black hover:bg-grey-light hover:no-underline"
          >
            About BuildCore
          </Link>

          <Link
            href="/stories"
            onClick={onClose}
            className="flex h-12 items-center rounded-[4px] text-[15px] font-medium text-black hover:bg-grey-light hover:no-underline"
          >
            Stories
          </Link>
          <Link
            href="/contact"
            onClick={onClose}
            className="flex h-12 items-center rounded-[4px] text-[15px] font-medium text-black hover:bg-grey-light hover:no-underline"
          >
            Contact
          </Link>
        </nav>

        {/* Footer: language + auth */}
        <div className="border-t border-[#E4E7EC] px-4 py-4">
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-grey-medium">
            Language
          </p>
          <LanguageSelector className="mb-4 w-full [&>select]:w-full" />

          <div className="flex flex-col gap-2">
            <Link
              href="/login"
              onClick={onClose}
              className="flex h-11 items-center justify-center rounded-[4px] border border-[#E4E7EC] text-[14px] font-medium text-black hover:bg-grey-light hover:no-underline"
            >
              Sign in
            </Link>
            <Link
              href="/register"
              onClick={onClose}
              className="flex h-11 items-center justify-center rounded-[4px] bg-blue text-[14px] font-medium text-white hover:bg-[#0557DB] hover:no-underline"
            >
              Get started
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}