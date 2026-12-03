import React from "react";
import Link from "next/link";
import Image from "next/image";
import { Rating } from "@/components/ui/Rating";

// --- Types ---
export type SupplierVerificationType = "identity" | "licence" | "both";

export type SupplierBusinessVerification = {
  type: SupplierVerificationType;
  /** If licence is part of the verification, e.g., "Business Permit", "Trading Licence" */
  licenceBody?: string;
};

export type SupplierRating = {
  value: number;
  /** Reviews count — required; rating not shown if this is 0 */
  reviewCount: number;
};

export type SupplierCardData = {
  id: string;
  /** Business name */
  name: string;
  /** Short business description (1–2 sentences) */
  description?: string;
  /** Business logo URL */
  logoUrl?: string;
  /** Primary supply category (parent-supplied label, not hardcoded) */
  category: string;
  /** Additional categories */
  additionalCategories?: string[];
  /** Business location (city, country) */
  location?: string;
  /** Areas the supplier serves (e.g., ["Nairobi", "Mombasa"]) */
  coverageAreas?: string[];
  /** Business verification — distinct from product certification */
  businessVerification?: SupplierBusinessVerification;
  /** Product certifications (e.g., ["KEBS", "ISO 9001"]) — separate from business verification */
  productCertifications?: string[];
  /** Number of products listed (only shown when > 0) */
  productCount?: number;
  /** Rating (only shown if reviewCount > 0) */
  rating?: SupplierRating;
  /** Small preview images of catalogue items */
  cataloguePreview?: string[];
  /** Link to the supplier profile page */
  href: string;
};

type SupplierCardProps = {
  supplier: SupplierCardData;
  variant?: "standard" | "compact";
  /** Callback when "Contact" is clicked. If omitted, no contact action shown. */
  onContactSupplier?: (supplierId: string) => void;
  /** Custom class */
  className?: string;
};

// --- Business logo fallback ---
const getInitials = (name: string): string => {
  return name
    .split(" ")
    .filter((w) => w.length > 0)
    .map((n) => n[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
};

function Logo({
  src,
  alt,
  size,
}: {
  src?: string;
  alt: string;
  size: "sm" | "lg";
}) {
  const sizeClass = size === "sm" ? "w-12 h-12 text-sm" : "w-16 h-16 md:w-20 md:h-20 text-lg";

  if (src) {
    return (
      <div
        className={`relative shrink-0 ${sizeClass.split(" ").slice(0, 2).join(" ")} rounded-lg overflow-hidden bg-white border border-[#E4E6EB]`}
      >
        <Image src={src} alt={alt} fill sizes={size === "sm" ? "48px" : "80px"} className="object-contain" />
      </div>
    );
  }

  return (
    <div
      className={`shrink-0 ${sizeClass} rounded-lg bg-[#0866FF] text-white font-semibold flex items-center justify-center`}
      aria-label={`${alt} (no logo)`}
    >
      {getInitials(alt)}
    </div>
  );
}

// --- Verification badge (business identity) ---
function BusinessVerificationBadge({ verification }: { verification?: SupplierBusinessVerification }) {
  if (!verification) return null;

  const label =
    verification.type === "licence" && verification.licenceBody
      ? `${verification.licenceBody} verified`
      : verification.type === "both" && verification.licenceBody
      ? `Verified · ${verification.licenceBody}`
      : "Verified business";

  return (
    <span
      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#16A36A]/10 text-[#16A36A] text-[10px] font-semibold"
      aria-label={label}
    >
      <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5} aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
      {label}
    </span>
  );
}

// --- Product certification chips (distinct from business verification) ---
function ProductCertifications({ certifications }: { certifications?: string[] }) {
  if (!certifications || certifications.length === 0) return null;
  return (
    <div className="flex items-center gap-1 flex-wrap">
      {certifications.slice(0, 2).map((cert) => (
        <span
          key={cert}
          className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium bg-[#0866FF]/10 text-[#0866FF]"
          aria-label={`Product certification: ${cert}`}
        >
          <svg className="w-2.5 h-2.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3} aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
          </svg>
          {cert}
        </span>
      ))}
      {certifications.length > 2 && (
        <span className="text-[10px] text-[#65676B]">+{certifications.length - 2}</span>
      )}
    </div>
  );
}

// --- Category chips ---
function CategoryChips({
  category,
  additional,
  limit,
}: {
  category: string;
  additional?: string[];
  limit: number;
}) {
  const all = [category, ...(additional || [])];
  const visible = all.slice(0, limit);
  const hidden = all.length - visible.length;

  return (
    <div className="flex flex-wrap gap-1">
      {visible.map((cat) => (
        <span
          key={cat}
          className="px-2 py-0.5 rounded text-[10px] font-medium bg-[#F2F4F7] text-[#65676B]"
        >
          {cat}
        </span>
      ))}
      {hidden > 0 && (
        <span className="px-2 py-0.5 text-[10px] font-medium text-[#65676B]">+{hidden}</span>
      )}
    </div>
  );
}

// --- Compact variant ---
function CompactCard({
  supplier,
  onContactSupplier,
}: {
  supplier: SupplierCardData;
  onContactSupplier?: (id: string) => void;
}) {
  const {
    id, name, category, additionalCategories, logoUrl, location, coverageAreas,
    businessVerification, productCertifications, productCount, rating, href,
  } = supplier;

  return (
    <article className="flex items-start gap-3 p-3 md:p-4 bg-white border border-[#E4E6EB] rounded-lg hover:border-[#0866FF] transition-colors">
      <Link
        href={href}
        className="shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0866FF] rounded-lg"
      >
        <Logo src={logoUrl} alt={name} size="sm" />
      </Link>

      <div className="flex-1 min-w-0">
        <div className="flex items-start justify-between gap-2 flex-wrap">
          <Link
            href={href}
            className="text-sm font-semibold text-[#171717] hover:text-[#0866FF] transition-colors truncate focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0866FF] rounded"
          >
            {name}
          </Link>
          <BusinessVerificationBadge verification={businessVerification} />
        </div>

        <div className="mt-1">
          <CategoryChips category={category} additional={additionalCategories} limit={2} />
        </div>

        <div className="flex items-center gap-2 flex-wrap mt-1 text-[10px] text-[#65676B]">
          {location && (
            <span className="flex items-center gap-0.5">
              <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
              {location}
            </span>
          )}
          {coverageAreas && coverageAreas.length > 0 && (
            <>
              {location && <span aria-hidden="true">·</span>}
              <span className="truncate">Serves {coverageAreas.slice(0, 2).join(", ")}</span>
            </>
          )}
          {productCount !== undefined && productCount > 0 && (
            <>
              {(location || coverageAreas) && <span aria-hidden="true">·</span>}
              <span>{productCount.toLocaleString()} products</span>
            </>
          )}
          {rating && rating.reviewCount > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <Rating value={rating.value} reviewCount={rating.reviewCount} size="sm" />
            </>
          )}
        </div>
      </div>

      <div className="shrink-0 flex flex-col gap-1">
        <Link
          href={href}
          className="px-2.5 py-1 text-xs font-medium text-[#171717] bg-[#F2F4F7] rounded hover:bg-[#E4E6EB] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0866FF] whitespace-nowrap"
        >
          View
        </Link>
        {onContactSupplier && (
          <button
            type="button"
            onClick={() => onContactSupplier(id)}
            className="px-2.5 py-1 text-xs font-semibold text-white bg-[#0866FF] rounded hover:bg-blue-600 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0866FF] focus-visible:ring-offset-1 whitespace-nowrap"
          >
            Contact
          </button>
        )}
      </div>
    </article>
  );
}

// --- Standard variant ---
function StandardCard({
  supplier,
  onContactSupplier,
}: {
  supplier: SupplierCardData;
  onContactSupplier?: (id: string) => void;
}) {
  const {
    id, name, description, logoUrl, category, additionalCategories,
    location, coverageAreas, businessVerification, productCertifications,
    productCount, rating, cataloguePreview, href,
  } = supplier;

  return (
    <article className="flex flex-col h-full bg-white border border-[#E4E6EB] rounded-xl p-4 md:p-5 hover:border-[#0866FF] hover:shadow-sm transition-all">
      {/* Header */}
      <div className="flex items-start gap-3 mb-3">
        <Link
          href={href}
          className="shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0866FF] rounded-lg"
        >
          <Logo src={logoUrl} alt={name} size="lg" />
        </Link>

        <div className="flex-1 min-w-0">
          <Link
            href={href}
            className="text-base font-semibold text-[#171717] hover:text-[#0866FF] transition-colors line-clamp-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0866FF] rounded"
          >
            {name}
          </Link>

          <div className="mt-1.5">
            <BusinessVerificationBadge verification={businessVerification} />
          </div>
        </div>
      </div>

      {/* Categories */}
      <div className="mb-2">
        <CategoryChips category={category} additional={additionalCategories} limit={3} />
      </div>

      {/* Product certifications — visually separate from business verification */}
      {productCertifications && productCertifications.length > 0 && (
        <div className="mb-2">
          <ProductCertifications certifications={productCertifications} />
        </div>
      )}

      {/* Description */}
      {description && (
        <p className="text-sm text-[#65676B] line-clamp-2 mb-3">{description}</p>
      )}

      {/* Meta row */}
      <div className="flex items-center gap-2 flex-wrap text-xs text-[#65676B] mb-3">
        {location && (
          <span className="flex items-center gap-1">
            <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
            {location}
          </span>
        )}
        {rating && rating.reviewCount > 0 && (
          <>
            {location && <span aria-hidden="true">·</span>}
            <Rating value={rating.value} reviewCount={rating.reviewCount} size="sm" />
          </>
        )}
      </div>

      {/* Coverage */}
      {coverageAreas && coverageAreas.length > 0 && (
        <p className="text-xs text-[#65676B] mb-3">
          <span className="font-medium text-[#171717]">Serves: </span>
          {coverageAreas.slice(0, 3).join(", ")}
          {coverageAreas.length > 3 && ` +${coverageAreas.length - 3} more`}
        </p>
      )}

      {/* Catalogue preview */}
      {cataloguePreview && cataloguePreview.length > 0 && (
        <div className="flex gap-1 mb-3">
          {cataloguePreview.slice(0, 4).map((img, i) => (
            <div key={i} className="relative w-12 h-12 rounded-md overflow-hidden border border-[#E4E6EB] bg-[#F2F4F7]">
              <Image src={img} alt="" fill sizes="48px" className="object-cover" />
            </div>
          ))}
          {cataloguePreview.length > 4 && (
            <div className="w-12 h-12 rounded-md border border-[#E4E6EB] bg-[#F2F4F7] flex items-center justify-center text-[10px] font-semibold text-[#65676B]">
              +{cataloguePreview.length - 4}
            </div>
          )}
        </div>
      )}

      {/* Footer: product count + actions */}
      <div className="mt-auto pt-3 border-t border-[#E4E6EB]">
        {productCount !== undefined && productCount > 0 && (
          <p className="text-xs text-[#65676B] mb-2">
            <span className="font-semibold text-[#171717]">{productCount.toLocaleString()}</span>{" "}
            products listed
          </p>
        )}
        <div className="flex items-center gap-2">
          <Link
            href={href}
            className={`${
              onContactSupplier ? "flex-1" : "w-full"
            } text-center px-3 py-2 text-sm font-medium text-[#171717] bg-[#F2F4F7] rounded-md hover:bg-[#E4E6EB] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0866FF] focus-visible:ring-offset-1`}
          >
            View Catalogue
          </Link>
          {onContactSupplier && (
            <button
              type="button"
              onClick={() => onContactSupplier(id)}
              className="flex-1 px-3 py-2 text-sm font-semibold text-white bg-[#0866FF] rounded-md hover:bg-blue-600 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0866FF] focus-visible:ring-offset-1"
            >
              Contact
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

// --- Main component ---
export function SupplierCard({
  supplier,
  variant = "standard",
  onContactSupplier,
  className = "",
}: SupplierCardProps) {
  return (
    <div className={className}>
      {variant === "compact" ? (
        <CompactCard supplier={supplier} onContactSupplier={onContactSupplier} />
      ) : (
        <StandardCard supplier={supplier} onContactSupplier={onContactSupplier} />
      )}
    </div>
  );
}