import * as React from "react";
import Link from "next/link";
import { Card } from "@/components/ui/Card";

// =============================================================================
// BUILDCORE SOLUTIONS — ServiceCard
// Reusable service presentation card for every BuildCore division.
// Server component — no client JavaScript ships for discovery use.
// Palette: white / black / blue / grey-light / grey-medium / green / amber.
// No purple. Every value comes from `service` — no invented data, no claims.
//
// Provider distinction is text, not colour: "Provided by X" for BuildCore,
// "Provided by X · Independent partner" for partners. This is a hard rule
// (docs/PROJECT_OVERVIEW.md — regulated services, compliance).
// =============================================================================

// -----------------------------------------------------------------------------
// Types
// -----------------------------------------------------------------------------

export type BusinessDivision =
  | "engineering"
  | "construction"
  | "supply"
  | "properties"
  | "legal"
  | "digital"
  | "academy"
  | "engiconnect";

export type ServiceDeliveryFormat = "online" | "in-person" | "hybrid" | "on-site";
export type ServiceProviderType = "buildcore" | "partner";

export interface ServiceProvider {
  name: string;
  type: ServiceProviderType;
}

export interface ServicePrice {
  amount: number;
  currency: string;
}

export interface ServiceCardData {
  id: string;
  title: string;
  href: string;
  division: BusinessDivision;
  imageUrl?: string;
  imageAlt?: string;
  description?: string;
  category?: string;
  specialisation?: string;
  location?: string;
  deliveryFormat?: ServiceDeliveryFormat;
  startingPrice?: ServicePrice;
  provider?: ServiceProvider;
  availability?: string;
  featured?: boolean;
}

export interface ServiceCardProps {
  service: ServiceCardData;
  variant?: "standard" | "compact";
  /** Full CTA override. Replaces the defaults entirely. */
  action?: React.ReactNode;
  /** When supplied, renders "Request enquiry" as a secondary action linking here. */
  enquiryHref?: string;
  className?: string;
}

// -----------------------------------------------------------------------------
// Constants
// -----------------------------------------------------------------------------

const DIVISION_LABEL: Record<BusinessDivision, string> = {
  engineering: "Engineering & Consultancy",
  construction: "Construction & Project Management",
  supply: "BuildCore Supply",
  properties: "BuildCore Properties",
  legal: "Legal & Contracts",
  digital: "Digital Solutions",
  academy: "BuildCore Academy",
  engiconnect: "EngiConnect",
};

const FORMAT_LABEL: Record<ServiceDeliveryFormat, string> = {
  online: "Online",
  "in-person": "In-person",
  hybrid: "Hybrid",
  "on-site": "On-site",
};

// -----------------------------------------------------------------------------
// Helpers
// -----------------------------------------------------------------------------

function formatPrice(price: ServicePrice): string {
  try {
    return new Intl.NumberFormat("en-KE", {
      style: "currency",
      currency: price.currency,
      maximumFractionDigits: 0,
    }).format(price.amount);
  } catch {
    return `${price.currency} ${price.amount.toLocaleString("en-KE")}`;
  }
}

// -----------------------------------------------------------------------------
// Sub-components
// -----------------------------------------------------------------------------

function Thumbnail({
  url,
  alt,
  aspect,
  featured,
}: {
  url?: string;
  alt: string;
  aspect: "video" | "square";
  featured?: boolean;
}) {
  const aspectClass = aspect === "square" ? "aspect-square" : "aspect-video";
  return (
    <div className={`relative ${aspectClass} w-full overflow-hidden bg-grey-light`}>
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={url}
          alt={alt}
          loading="lazy"
          className="h-full w-full object-cover"
        />
      ) : (
        <div
          className="flex h-full w-full items-center justify-center"
          aria-hidden="true"
        >
          <svg
            className="h-8 w-8 text-grey-medium/50"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.5}
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <rect x="3" y="7" width="18" height="13" rx="2" />
            <path d="M9 7V4h6v3" />
            <path d="M3 13h18" />
          </svg>
        </div>
      )}
      {featured && aspect === "video" && (
        <span className="absolute right-3 top-3 inline-flex items-center rounded-full bg-blue px-2.5 py-1 text-[11px] font-semibold text-white shadow-[0_1px_2px_rgba(23,23,23,0.15)]">
          Featured
        </span>
      )}
    </div>
  );
}

function DivisionEyebrow({ division }: { division: BusinessDivision }) {
  return (
    <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-grey-medium">
      {DIVISION_LABEL[division]}
    </p>
  );
}

function CategoryBadge({ label }: { label: string }) {
  return (
    <span className="inline-flex items-center rounded-full bg-grey-light px-2 py-0.5 text-[11px] font-medium text-black">
      {label}
    </span>
  );
}

function ProviderLine({ provider }: { provider: ServiceProvider }) {
  const isPartner = provider.type === "partner";
  return (
    <p className="flex items-center gap-1.5 text-[12px] text-grey-medium">
      <span
        className={`inline-block h-1.5 w-1.5 rounded-full ${
          isPartner ? "bg-grey-medium" : "bg-green"
        }`}
        aria-hidden="true"
      />
      <span className="truncate">
        Provided by {provider.name}
        {isPartner && (
          <span className="text-grey-medium/80"> · Independent partner</span>
        )}
      </span>
    </p>
  );
}

function AvailabilityLine({ text }: { text: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-[12px] text-grey-medium">
      <span
        className="inline-block h-1.5 w-1.5 rounded-full bg-green"
        aria-hidden="true"
      />
      {text}
    </span>
  );
}

function PriceDisplay({ price }: { price: ServicePrice }) {
  return (
    <p className="text-[13px] text-grey-medium">
      <span className="mr-1 text-[11px] uppercase tracking-wide">From</span>
      <span className="text-[14px] font-semibold tabular-nums text-black">
        {formatPrice(price)}
      </span>
    </p>
  );
}

// Default CTAs — plain <Link>s so the card stays server-rendered.
const PRIMARY_LINK_CLASS =
  "inline-flex h-8 items-center rounded-[2px] bg-blue px-3 text-[13px] font-medium text-white transition-colors duration-150 hover:bg-[#0557DB] hover:no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue focus-visible:ring-offset-2 focus-visible:ring-offset-white";

const SECONDARY_LINK_CLASS =
  "inline-flex h-8 items-center rounded-[2px] border border-[#C9CDD3] bg-white px-3 text-[13px] font-medium text-black transition-colors duration-150 hover:bg-black/[0.04] hover:no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue focus-visible:ring-offset-2 focus-visible:ring-offset-white";

// -----------------------------------------------------------------------------
// Main component
// -----------------------------------------------------------------------------

export function ServiceCard({
  service,
  variant = "standard",
  action,
  enquiryHref,
  className = "",
}: ServiceCardProps) {
  const defaultCtas = (
    <div className="flex flex-wrap items-center gap-2">
      <Link href={service.href} className={PRIMARY_LINK_CLASS}>
        View service
      </Link>
      {enquiryHref && (
        <Link href={enquiryHref} className={SECONDARY_LINK_CLASS}>
          Request enquiry
        </Link>
      )}
    </div>
  );

  const cta = action ?? defaultCtas;

  const meta: string[] = [];
  if (service.location) meta.push(service.location);
  if (service.deliveryFormat) meta.push(FORMAT_LABEL[service.deliveryFormat]);

  const titleClass =
    "line-clamp-2 font-semibold leading-snug text-black hover:underline hover:underline-offset-2 focus-visible:outline-2 focus-visible:outline-blue focus-visible:outline-offset-2";

  // ---------------------------------------------------------------------------
  // Compact variant
  // ---------------------------------------------------------------------------
  if (variant === "compact") {
    return (
      <Card className={`overflow-hidden gap-0 p-0 ${className}`.trim()}>
        <div className="flex gap-3 p-3">
          <div className="w-20 shrink-0">
            <Thumbnail
              url={service.imageUrl}
              alt=""
              aspect="square"
              featured={false}
            />
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <DivisionEyebrow division={service.division} />
            <Link href={service.href} className={`${titleClass} text-[14px]`}>
              {service.title}
            </Link>
            {service.provider && (
              <ProviderLine provider={service.provider} />
            )}
            {meta.length > 0 && (
              <p className="truncate text-[11px] text-grey-medium">
                {meta.join(" · ")}
              </p>
            )}
          </div>
        </div>
      </Card>
    );
  }

  // ---------------------------------------------------------------------------
  // Standard variant
  // ---------------------------------------------------------------------------
  return (
    <Card className={`overflow-hidden gap-0 p-0 ${className}`.trim()}>
      <Thumbnail
        url={service.imageUrl}
        alt={service.imageAlt ?? ""}
        aspect="video"
        featured={service.featured}
      />

      <div className="flex flex-1 flex-col gap-3 p-4">
        <DivisionEyebrow division={service.division} />

        <Link href={service.href} className={`${titleClass} text-[15px]`}>
          {service.title}
        </Link>

        {service.description && (
          <p className="line-clamp-2 text-[13px] leading-relaxed text-grey-medium">
            {service.description}
          </p>
        )}

        {(service.category || service.specialisation) && (
          <div className="flex flex-wrap items-center gap-1.5">
            {service.category && <CategoryBadge label={service.category} />}
            {service.specialisation && (
              <CategoryBadge label={service.specialisation} />
            )}
          </div>
        )}

        {service.provider && <ProviderLine provider={service.provider} />}

        {(meta.length > 0 || service.availability) && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            {meta.length > 0 && (
              <p className="text-[12px] text-grey-medium">{meta.join(" · ")}</p>
            )}
            {service.availability && (
              <AvailabilityLine text={service.availability} />
            )}
          </div>
        )}

        <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-[#E4E7EC] pt-3">
          {service.startingPrice ? (
            <PriceDisplay price={service.startingPrice} />
          ) : (
            <span />
          )}
          {cta}
        </div>
      </div>
    </Card>
  );
}