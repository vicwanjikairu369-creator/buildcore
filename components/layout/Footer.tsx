import Link from "next/link";
import { headers } from "next/headers";
import { getMessages, getNestedMessage } from "@/lib/i18n/messages";
import { type Locale } from "@/lib/i18n/locales";

// =============================================================================
// BUILDCORE SOLUTIONS — Global Footer
// Server component. No client interactivity required.
// Palette: white / black / blue / grey-light / grey-medium (approved only).
//
// Link policy: division routes and /stories render as live Next.js <Link>s to
// match the header's navigation surface. All other planned destinations
// render as muted text with title="Being prepared" so nothing false-positive
// looks clickable. This will relax as pages are built.
// =============================================================================

type FooterLink = {
  label: string;
  /** If set, the item renders as a <Link>. If absent, it renders as muted text. */
  href?: string;
};

const COMPANY_LINKS: FooterLink[] = [
  { label: "About BuildCore", href: "/about" },
  { label: "Our vision", href: "/about#vision" },
  { label: "Our projects", href: "/stories" },
  { label: "Contact", href: "/contact" },
];

const DIVISION_LINKS: FooterLink[] = [
  { label: "Engineering, Architecture & Consultancy", href: "/divisions/engineering" },
  { label: "Construction & Project Management", href: "/divisions/construction" },
  { label: "BuildCore Supply", href: "/divisions/supply" },
  { label: "BuildCore Properties", href: "/divisions/properties" },
  { label: "Legal & Contract Consultancy", href: "/divisions/legal" },
  { label: "BuildCore Digital Solutions", href: "/divisions/digital" },
  { label: "BuildCore Academy", href: "/divisions/academy" },
  { label: "EngiConnect", href: "/divisions/engiconnect" },
];

const DISCOVER_LINKS: FooterLink[] = [
  { label: "Professionals", href: "/search?category=professionals" },
  { label: "Suppliers", href: "/search?category=suppliers" },
  { label: "Properties", href: "/search?category=properties" },
  { label: "BuildCore Stories", href: "/stories" },
  { label: "Learning opportunities" },
];

const SUPPORT_LINKS: FooterLink[] = [
  { label: "Help centre" },
  { label: "FAQs" },
  { label: "Privacy policy", href: "/legal/privacy" },
  { label: "Terms and conditions", href: "/legal/terms" },
  { label: "Cookie policy", href: "/legal/cookies" },
  { label: "Accessibility" },
];

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

function FooterLinkItem({ item }: { item: FooterLink }) {
  if (item.href) {
    return (
      <Link
        href={item.href}
        className="text-[13px] leading-relaxed text-grey-medium transition-colors duration-150 hover:text-black hover:underline hover:underline-offset-2"
      >
        {item.label}
      </Link>
    );
  }
  return (
    <span
      title="Being prepared"
      className="text-[13px] leading-relaxed text-grey-medium/70"
    >
      {item.label}
    </span>
  );
}

function FooterColumn({
  title,
  items,
}: {
  title: string;
  items: FooterLink[];
}) {
  return (
    <div>
      <h3 className="mb-4 text-[11px] font-semibold uppercase tracking-[0.08em] text-black">
        {title}
      </h3>
      <ul role="list" className="space-y-2">
        {items.map((item) => (
          <li key={item.label}>
            <FooterLinkItem item={item} />
          </li>
        ))}
      </ul>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Footer
// ---------------------------------------------------------------------------

export default async function Footer() {
  const requestHeaders = await headers();
  const locale = (requestHeaders.get("x-buildcore-locale") ?? "en") as Locale;
  const messages = getMessages(locale);
  const t = (key: string) => getNestedMessage(messages, key);
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-[#E4E7EC] bg-grey-light">
      <h2 className="sr-only">{t("navigation.footer")}</h2>

      <div className="mx-auto max-w-[1280px] px-4 py-12 lg:px-6 lg:py-16 xl:px-8">
        {/* -------- Brand + four link columns -------- */}
        <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-6 lg:gap-12">
          <div className="md:col-span-2 lg:col-span-2">
            <p className="text-[16px] font-semibold tracking-tight text-black">
              BUILDCORE SOLUTIONS
            </p>
            <p className="mt-1 text-[13px] font-medium text-black/80">
              Your Vision. Our Expertise. One Solution.
            </p>
            <p className="mt-0.5 text-[12px] text-grey-medium">
              Connecting Expertise. Building Possibilities.
            </p>
            <p className="mt-5 max-w-xs text-[13px] leading-relaxed text-grey-medium">
              An integrated digital and professional-services ecosystem
              connecting clients, engineers, architects, contractors, suppliers,
              property professionals, educators and technology specialists —
              from first idea to completed solution. Founded in Kenya with a
              global outlook.
            </p>
          </div>

          <FooterColumn title={t("footer.company")} items={COMPANY_LINKS} />
          <FooterColumn title={t("footer.divisions")} items={DIVISION_LINKS} />
          <FooterColumn title={t("common.discover")} items={DISCOVER_LINKS} />
          <FooterColumn title={t("footer.support")} items={SUPPORT_LINKS} />
        </div>

        {/* -------- Contact · Social · Language -------- */}
        <div className="mt-12 grid grid-cols-1 gap-8 border-t border-[#E4E7EC] pt-8 md:grid-cols-3">
          <div>
            <h3 className="mb-4 text-[11px] font-semibold uppercase tracking-[0.08em] text-black">
              Contact
            </h3>
            <ul role="list" className="space-y-2">
              <li className="text-[13px] text-black">Kenya (headquarters)</li>
              <li className="text-[13px] text-grey-medium/70" title="Being prepared">
                Email — to be confirmed
              </li>
              <li className="text-[13px] text-grey-medium/70" title="Being prepared">
                Phone — to be confirmed
              </li>
            </ul>
          </div>

          <div>
            <h3 className="mb-4 text-[11px] font-semibold uppercase tracking-[0.08em] text-black">
              Social
            </h3>
            <ul role="list" className="flex flex-wrap gap-x-4 gap-y-2">
              {["LinkedIn", "Facebook", "Instagram", "YouTube"].map((s) => (
                <li key={s}>
                  <span
                    title="Profile being prepared"
                    className="text-[13px] text-grey-medium/70"
                  >
                    {s}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="mb-4 text-[11px] font-semibold uppercase tracking-[0.08em] text-black">
              Language
            </h3>
            <select
              disabled
              aria-label="Select language — additional languages coming soon"
              className="h-9 w-full max-w-[180px] cursor-not-allowed rounded-[4px] border border-[#E4E7EC] bg-white px-2 text-[13px] text-grey-medium"
            >
              <option>English</option>
            </select>
            <p className="mt-2 text-[11px] leading-relaxed text-grey-medium">
              Kiswahili and additional languages coming soon.
            </p>
          </div>
        </div>

        {/* -------- Professional disclaimer -------- */}
        <div className="mt-10 border-t border-[#E4E7EC] pt-6">
          <p className="text-[11px] leading-relaxed text-grey-medium">
            Professional services listed on this platform are coordinated by
            BuildCore Solutions and delivered by appropriately registered
            practitioners. Engineering services operate within the requirements
            of the Engineers Board of Kenya (EBK); construction works within
            National Construction Authority (NCA) requirements; and legal
            services are provided by qualified advocates. Registration and
            licensing details will be published here as they are confirmed.
          </p>
        </div>

        {/* -------- Bottom legal bar -------- */}
        <div className="mt-6 flex flex-col gap-4 border-t border-[#E4E7EC] pt-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[12px] text-grey-medium">
            © {year} BUILDCORE SOLUTIONS. All rights reserved.
          </p>
          <ul role="list" className="flex flex-wrap gap-x-5 gap-y-2">
            {["Privacy policy", "Terms and conditions", "Accessibility"].map(
              (label) => (
                <li key={label}>
                  <span
                    title="Being prepared"
                    className="text-[12px] text-grey-medium/70"
                  >
                    {label}
                  </span>
                </li>
              )
            )}
          </ul>
        </div>
      </div>
    </footer>
  );
}