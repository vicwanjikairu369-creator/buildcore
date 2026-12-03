import React from "react";
import Link from "next/link";
import Image from "next/image";
import { StatusIndicator, StatusVariant } from "@/components/ui/StatusIndicator";

// --- Types ---
export type PropertyCategory =
  | "apartment"
  | "house"
  | "villa"
  | "townhouse"
  | "land"
  | "commercial"
  | "other";

export type ListingStatus =
  | "active"
  | "pending"
  | "under-offer"
  | "sold"
  | "rented"
  | "withdrawn";

export type RentalPeriod = "day" | "week" | "month" | "year";

export type PropertyPrice =
  | {
      amount: number;
      currency: string;
      /** Optional override (e.g., "Price on request", "Ksh 12.5M") */
      display?: string;
    }
  | {
      /** If the price should not be shown as a number (e.g., "Negotiable", "Price on request") */
      display: string;
      amount?: never;
      currency?: never;
    };

export type PropertyListing =
  | { purpose: "sale"; price?: PropertyPrice }
  | { purpose: "rent"; price?: PropertyPrice; period: RentalPeriod };

export type PropertyAgent = {
  name: string;
  avatarUrl?: string;
  /** Only true if the parent has confirmed verification */
  isVerified?: boolean;
};

export type PropertyCardData = {
  id: string;
  title: string;
  description?: string;
  category: PropertyCategory;
  /** Optional override for category display label */
  categoryLabel?: string;
  imageUrl?: string;
  /** Total count of additional images in the gallery (for "+N" overlay) */
  additionalImageCount?: number;
  location?: string;
  /** Sale or rental with price + period (rental only) */
  listing: PropertyListing;
  /** Listing status */
  status: ListingStatus;
  /** Verified flag — separate from status */
  verified?: boolean;
  /** Property specifications */
  specifications?: {
    bedrooms?: number;
    bathrooms?: number;
    area?: { value: number; unit: string };
  };
  /** Feature tags (e.g., "Parking", "Swimming Pool", "Solar") */
  features?: string[];
  /** Agent/organisation info */
  agent?: PropertyAgent;
  /** Link to the property detail page */
  href: string;
};

type PropertyCardProps = {
  property: PropertyCardData;
  variant?: "standard" | "compact";
  /** Featured visual treatment */
  featured?: boolean;
  /** Optional contact action — renders only when provided */
  onContactAgent?: (propertyId: string) => void;
  /** Custom class */
  className?: string;
};

// --- Category config ---
const CATEGORY_CONFIG: Record<
  PropertyCategory,
  { label: string; icon: React.ReactNode }
> = {
  apartment: {
    label: "Apartment",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="w-8 h-8">
        <path strokeLinecap="round" strokeLinejoin="round" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
      </svg>
    ),
  },
  house: {
    label: "House",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="w-8 h-8">
        <path strokeLinecap="round" strokeLinejoin="round" d="M3 12l9-9 9 9M5 10v10a1 1 0 001 1h3a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1h3a1 1 0 001-1V10" />
      </svg>
    ),
  },
  villa: {
    label: "Villa",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="w-8 h-8">
        <path strokeLinecap="round" strokeLinejoin="round" d="M3 21h18M3 21V10l9-6 9 6v11M9 21v-6h6v6M9 11h.01M15 11h.01" />
      </svg>
    ),
  },
  townhouse: {
    label: "Townhouse",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="w-8 h-8">
        <path strokeLinecap="round" strokeLinejoin="round" d="M3 21h18M3 21V10l4-3 4 3v11M11 21V10l4-3 4 3v11M7 13h.01M7 17h.01M15 13h.01M15 17h.01" />
      </svg>
    ),
  },
  land: {
    label: "Land",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="w-8 h-8">
        <path strokeLinecap="round" strokeLinejoin="round" d="M3 21h18M5 21V7l7-4 7 4v14M9 9h.01M9 13h.01M9 17h.01M15 9h.01M15 13h.01M15 17h.01" />
      </svg>
    ),
  },
  commercial: {
    label: "Commercial",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="w-8 h-8">
        <path strokeLinecap="round" strokeLinejoin="round" d="M3 21h18M3 21V8l9-5 9 5v13M8 10h2M14 10h2M8 14h2M14 14h2M8 18h2M14 18h2" />
      </svg>
    ),
  },
  other: {
    label: "Property",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="w-8 h-8">
        <path strokeLinecap="round" strokeLinejoin="round" d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
      </svg>
    ),
  },
};

// --- Status mapping ---
const STATUS_MAP: Record<ListingStatus, { variant: StatusVariant; label: string }> = {
  active: { variant: "active", label: "Active" },
  pending: { variant: "pending", label: "Pending" },
  "under-offer": { variant: "under-review", label: "Under Offer" },
  sold: { variant: "completed", label: "Sold" },
  rented: { variant: "completed", label: "Rented" },
  withdrawn: { variant: "inactive", label: "Withdrawn" },
};

const RENTAL_PERIOD_LABEL: Record<RentalPeriod, string> = {
  day: "day",
  week: "week",
  month: "month",
  year: "year",
};

// --- Price formatter ---
const formatPrice = (price?: PropertyPrice, listing?: PropertyListing): string | null => {
  if (!price) return null;
  if ("display" in price && price.display && price.amount === undefined) {
    return price.display;
  }
  if (price.display) return price.display;
  if (price.amount === undefined) return null;

  const base = `${price.currency || ""} ${price.amount.toLocaleString()}`.trim();
  if (listing?.purpose === "rent") {
    return `${base} / ${RENTAL_PERIOD_LABEL[listing.period]}`;
  }
  return base;
};

// --- Category placeholder ---
function CategoryPlaceholder({ category }: { category: PropertyCategory }) {
  return (
    <div className="w-full h-full flex items-center justify-center bg-[#F2F4F7] text-[#65676B]">
      {CATEGORY_CONFIG[category].icon}
    </div>
  );
}

// --- Specs row ---
function SpecsRow({
  specs,
  className = "",
}: {
  specs?: PropertyCardData["specifications"];
  className?: string;
}) {
  if (!specs) return null;
  const parts: string[] = [];
  if (specs.bedrooms !== undefined) parts.push(`${specs.bedrooms} bd`);
  if (specs.bathrooms !== undefined) parts.push(`${specs.bathrooms} ba`);
  if (specs.area) parts.push(`${specs.area.value} ${specs.area.unit}`);
  if (parts.length === 0) return null;

  return (
    <div className={`flex items-center gap-1.5 text-xs text-[#65676B] ${className}`}>
      {specs.bedrooms !== undefined && (
        <span className="flex items-center gap-1">
          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1h3a1 1 0 001-1V10M9 21h6" />
          </svg>
          {specs.bedrooms} bd
        </span>
      )}
      {specs.bathrooms !== undefined && (
        <>
          <span aria-hidden="true">·</span>
          <span className="flex items-center gap-1">
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
            {specs.bathrooms} ba
          </span>
        </>
      )}
      {specs.area && (
        <>
          <span aria-hidden="true">·</span>
          <span>
            {specs.area.value} {specs.area.unit}
          </span>
        </>
      )}
    </div>
  );
}

// --- Verification badge ---
function VerifiedBadge() {
  return (
    <span
      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#16A36A]/10 text-[#16A36A] text-[10px] font-semibold"
      aria-label="Verified listing"
    >
      <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5} aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
      Verified
    </span>
  );
}

// --- Purpose badge ---
function PurposeBadge({ listing }: { listing: PropertyListing }) {
  const label = listing.purpose === "sale" ? "For Sale" : "For Rent";
  const classes =
    listing.purpose === "sale"
      ? "bg-[#0866FF] text-white"
      : "bg-[#E6A23C] text-white";
  return (
    <span className={`px-2 py-0.5 rounded text-[10px] font-semibold ${classes}`}>
      {label}
    </span>
  );
}

// --- Compact variant ---
function CompactCard({
  property,
  onContactAgent,
}: {
  property: PropertyCardData;
  onContactAgent?: (propertyId: string) => void;
}) {
  const { id, title, category, imageUrl, location, listing, status, verified, specifications, href } = property;
  const priceLabel = formatPrice(listing.price, listing);
  const { variant: statusVariant, label: statusLabel } = STATUS_MAP[status];

  return (
    <article className="flex gap-3 p-3 bg-white border border-[#E4E6EB] rounded-lg hover:border-[#0866FF] transition-colors">
      {/* Thumbnail */}
      <Link
        href={href}
        className="shrink-0 w-24 h-20 rounded-md overflow-hidden bg-[#F2F4F7] relative focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0866FF]"
      >
        {imageUrl ? (
          <Image src={imageUrl} alt={title} fill sizes="96px" className="object-cover" />
        ) : (
          <CategoryPlaceholder category={category} />
        )}
        <div className="absolute top-1 left-1">
          <PurposeBadge listing={listing} />
        </div>
      </Link>

      {/* Content */}
      <div className="flex-1 min-w-0">
        <div className="flex items-start justify-between gap-2">
          <Link
            href={href}
            className="text-sm font-semibold text-[#171717] hover:text-[#0866FF] truncate focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0866FF] rounded"
          >
            {title}
          </Link>
          <StatusIndicator status={statusVariant} label={statusLabel} variant="compact" />
        </div>

        {location && (
          <p className="text-xs text-[#65676B] truncate mt-0.5 flex items-center gap-0.5">
            <svg className="w-3 h-3 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
            {location}
          </p>
        )}

        <SpecsRow specs={specifications} className="mt-1" />

        <div className="flex items-center justify-between mt-1.5 gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            {priceLabel && (
              <span className="text-sm font-semibold text-[#171717] tabular-nums truncate">
                {priceLabel}
              </span>
            )}
            {verified && <VerifiedBadge />}
          </div>
          {onContactAgent && (
            <button
              type="button"
              onClick={() => onContactAgent(id)}
              className="shrink-0 text-xs font-medium text-[#0866FF] hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0866FF] rounded px-1"
            >
              Contact
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

// --- Standard variant ---
function StandardCard({
  property,
  featured,
  onContactAgent,
}: {
  property: PropertyCardData;
  featured?: boolean;
  onContactAgent?: (propertyId: string) => void;
}) {
  const {
    id, title, category, categoryLabel, description, imageUrl, additionalImageCount,
    location, listing, status, verified, specifications, features, agent, href,
  } = property;

  const priceLabel = formatPrice(listing.price, listing);
  const { variant: statusVariant, label: statusLabel } = STATUS_MAP[status];

  return (
    <article
      className={`flex flex-col h-full bg-white border rounded-xl overflow-hidden transition-all ${
        featured
          ? "border-[#0866FF]/30 ring-1 ring-[#0866FF]/10 shadow-sm"
          : "border-[#E4E6EB] hover:border-[#0866FF] hover:shadow-sm"
      }`}
    >
      {/* Hero image */}
      <Link
        href={href}
        className="relative block w-full aspect-[4/3] bg-[#F2F4F7] focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#0866FF]"
      >
        {imageUrl ? (
          <Image
            src={imageUrl}
            alt={title}
            fill
            sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 33vw"
            className="object-cover"
          />
        ) : (
          <CategoryPlaceholder category={category} />
        )}

        {/* Top badges */}
        <div className="absolute top-3 left-3 right-3 flex items-start justify-between gap-2">
          <PurposeBadge listing={listing} />
          <StatusIndicator status={statusVariant} label={statusLabel} variant="compact" />
        </div>

        {/* Bottom badges */}
        <div className="absolute bottom-3 left-3 right-3 flex items-end justify-between gap-2">
          <div className="flex gap-1.5 flex-wrap">
            <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-white/95 text-[#171717]">
              {categoryLabel || CATEGORY_CONFIG[category].label}
            </span>
            {verified && <VerifiedBadge />}
            {featured && (
              <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-[#0866FF] text-white">
                Featured
              </span>
            )}
          </div>
          {additionalImageCount !== undefined && additionalImageCount > 0 && (
            <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-black/70 text-white flex items-center gap-1">
              <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
              +{additionalImageCount}
            </span>
          )}
        </div>
      </Link>

      {/* Content */}
      <div className="flex-1 flex flex-col p-4 md:p-5">
        {/* Price */}
        {priceLabel && (
          <p className="text-lg md:text-xl font-bold text-[#171717] tabular-nums mb-1">
            {priceLabel}
          </p>
        )}

        {/* Title */}
        <Link
          href={href}
          className="text-sm font-semibold text-[#171717] hover:text-[#0866FF] transition-colors line-clamp-2 mb-1.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0866FF] rounded"
        >
          {title}
        </Link>

        {/* Location */}
        {location && (
          <p className="text-xs text-[#65676B] flex items-center gap-1 mb-2">
            <svg className="w-3 h-3 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
            <span className="truncate">{location}</span>
          </p>
        )}

        {/* Description */}
        {description && (
          <p className="text-sm text-[#65676B] line-clamp-2 mb-3">{description}</p>
        )}

        {/* Specs */}
        <SpecsRow specs={specifications} className="mb-3" />

        {/* Features */}
        {features && features.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mb-3">
            {features.slice(0, 3).map((feature) => (
              <span
                key={feature}
                className="px-2 py-0.5 rounded text-[10px] font-medium bg-[#F2F4F7] text-[#65676B]"
              >
                {feature}
              </span>
            ))}
            {features.length > 3 && (
              <span className="px-2 py-0.5 rounded text-[10px] font-medium text-[#65676B]">
                +{features.length - 3} more
              </span>
            )}
          </div>
        )}

        {/* Agent + actions */}
        <div className="mt-auto pt-3 border-t border-[#E4E6EB]">
          {agent && (
            <div className="flex items-center gap-2 mb-2.5">
              {agent.avatarUrl ? (
                <div className="relative w-6 h-6 rounded-full overflow-hidden bg-[#F2F4F7] shrink-0">
                  <Image src={agent.avatarUrl} alt={agent.name} fill sizes="24px" className="object-cover" />
                </div>
              ) : (
                <div className="w-6 h-6 rounded-full bg-[#0866FF] text-white text-[9px] font-semibold flex items-center justify-center shrink-0">
                  {agent.name.split(" ").map((n) => n[0]).slice(0, 2).join("").toUpperCase()}
                </div>
              )}
              <span className="text-xs text-[#65676B] truncate">
                {agent.name}
                {agent.isVerified && (
                  <span className="ml-1 text-[#16A36A]" aria-label="Verified agent">✓</span>
                )}
              </span>
            </div>
          )}
          <div className="flex gap-2">
            <Link
              href={href}
              className={`${
                onContactAgent ? "flex-1" : "w-full"
              } text-center px-3 py-2 text-sm font-medium text-[#171717] bg-[#F2F4F7] rounded-md hover:bg-[#E4E6EB] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0866FF] focus-visible:ring-offset-1`}
            >
              View Property
            </Link>
            {onContactAgent && (
              <button
                type="button"
                onClick={() => onContactAgent(id)}
                className="flex-1 px-3 py-2 text-sm font-semibold text-white bg-[#0866FF] rounded-md hover:bg-blue-600 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0866FF] focus-visible:ring-offset-1"
              >
                Contact
              </button>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}

// --- Main component ---
export function PropertyCard({
  property,
  variant = "standard",
  featured = false,
  onContactAgent,
  className = "",
}: PropertyCardProps) {
  return (
    <div className={className}>
      {variant === "compact" ? (
        <CompactCard property={property} onContactAgent={onContactAgent} />
      ) : (
        <StandardCard property={property} featured={featured} onContactAgent={onContactAgent} />
      )}
    </div>
  );
}