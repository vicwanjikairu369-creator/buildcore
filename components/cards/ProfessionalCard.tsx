import React from "react";
import Link from "next/link";
import Image from "next/image";
import { Rating } from "@/components/ui/Rating";
import { StatusIndicator } from "@/components/ui/StatusIndicator";

// --- Types ---
export type ProfessionalVerificationType = "platform" | "registration" | "both";

export type ProfessionalVerification = {
  /** Which kind of verification the professional has completed */
  type: ProfessionalVerificationType;
  /** Professional body (e.g., "EBK", "BORAQS", "NCA") — required if type includes "registration" */
  registrationBody?: string;
  /** Registration number — displayed only if type includes "registration" and the parent supplies it */
  registrationNumber?: string;
};

export type ProfessionalRating = {
  /** Numeric rating (0 to 5) */
  value: number;
  /** Number of reviews — required; rating not shown if this is 0 */
  reviewCount: number;
};

export type ProfessionalAvailability = "available" | "busy" | "unavailable";

export type ProfessionalCardData = {
  id: string;
  /** Display name (e.g., "Eng. Jane Smith") */
  name: string;
  /** Professional title (e.g., "Structural Engineer") */
  title?: string;
  /** Primary specialisation */
  specialisation?: string;
  /** Short professional summary (1–2 sentences) */
  summary?: string;
  /** Location (city, country) */
  location?: string;
  /** Profile photo URL */
  photoUrl?: string;
  /** Skills / expertise tags (shown: first 3 in standard, 2 in compact) */
  skills?: string[];
  /** Years of experience */
  yearsExperience?: number;
  /** Verification status */
  verification?: ProfessionalVerification;
  /** Rating (only shown if reviewCount > 0) */
  rating?: ProfessionalRating;
  /** Availability status */
  availability?: ProfessionalAvailability;
  /** Link to full profile */
  href: string;
};

type ProfessionalCardProps = {
  professional: ProfessionalCardData;
  /** Display variant */
  variant?: "standard" | "compact";
  /** Callback when "Request Enquiry" is clicked. If omitted, the action button is not shown. */
  onEnquire?: (professionalId: string) => void;
  /** Custom class */
  className?: string;
};

// --- Verification label ---
const getVerificationLabel = (v?: ProfessionalVerification): string | null => {
  if (!v) return null;
  if (v.type === "platform") return "Verified identity";
  if (v.type === "both" && v.registrationBody) return `Verified · ${v.registrationBody}`;
  if (v.type === "registration" && v.registrationBody) return `${v.registrationBody} registered`;
  if (v.type === "registration") return "Registration verified";
  return "Verified";
};

// --- Availability config ---
const AVAILABILITY_CONFIG: Record<
  ProfessionalAvailability,
  { label: string; dot: string; text: string }
> = {
  available: { label: "Available", dot: "bg-[#16A36A]", text: "text-[#16A36A]" },
  busy: { label: "Busy", dot: "bg-[#E6A23C]", text: "text-[#B45309]" },
  unavailable: { label: "Unavailable", dot: "bg-[#65676B]", text: "text-[#65676B]" },
};

// --- Initials fallback ---
const getInitials = (name: string): string => {
  return name
    .replace(/^(Eng\.|Arch\.|Dr\.|Mr\.|Ms\.|Mrs\.)\s+/i, "")
    .split(" ")
    .map((n) => n[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
};

// --- Photo or fallback ---
function Photo({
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
      <div className={`relative shrink-0 ${sizeClass.split(" ").slice(0, 2).join(" ")} rounded-full overflow-hidden border border-[#E4E6EB]`}>
        <Image
          src={src}
          alt={alt}
          fill
          sizes={size === "sm" ? "48px" : "80px"}
          className="object-cover"
        />
      </div>
    );
  }

  return (
    <div
      className={`shrink-0 ${sizeClass} rounded-full bg-[#0866FF] text-white font-semibold flex items-center justify-center`}
      aria-label={`${alt} (no photo)`}
    >
      {getInitials(alt)}
    </div>
  );
}

// --- Verification badge ---
function VerificationBadge({ verification }: { verification?: ProfessionalVerification }) {
  const label = getVerificationLabel(verification);
  if (!label) return null;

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

// --- Availability badge ---
function AvailabilityBadge({ availability }: { availability?: ProfessionalAvailability }) {
  if (!availability) return null;
  const config = AVAILABILITY_CONFIG[availability];
  return (
    <span className={`inline-flex items-center gap-1 text-[10px] font-medium ${config.text}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${config.dot}`} aria-hidden="true" />
      {config.label}
    </span>
  );
}

// --- Skill chips ---
function SkillChips({ skills, limit }: { skills?: string[]; limit: number }) {
  if (!skills || skills.length === 0) return null;
  const visible = skills.slice(0, limit);
  return (
    <div className="flex flex-wrap gap-1.5">
      {visible.map((skill) => (
        <span
          key={skill}
          className="px-2 py-0.5 rounded text-[10px] font-medium bg-[#F2F4F7] text-[#65676B]"
        >
          {skill}
        </span>
      ))}
    </div>
  );
}

// --- Compact variant (list row) ---
function CompactCard({
  professional,
  onEnquire,
}: {
  professional: ProfessionalCardData;
  onEnquire?: (id: string) => void;
}) {
  const { id, name, title, specialisation, location, photoUrl, verification, rating, availability, skills, href } = professional;

  return (
    <article className="flex items-start gap-3 p-3 md:p-4 bg-white border border-[#E4E6EB] rounded-lg hover:border-[#0866FF] transition-colors">
      <Link href={href} className="shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0866FF] rounded-full">
        <Photo src={photoUrl} alt={name} size="sm" />
      </Link>

      <div className="flex-1 min-w-0">
        {/* Name + verification */}
        <div className="flex items-center gap-2 flex-wrap mb-0.5">
          <Link
            href={href}
            className="text-sm font-semibold text-[#171717] hover:text-[#0866FF] transition-colors truncate focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0866FF] rounded"
          >
            {name}
          </Link>
          <VerificationBadge verification={verification} />
        </div>

        {/* Title / specialisation */}
        {(title || specialisation) && (
          <p className="text-xs text-[#65676B] truncate">
            {[title, specialisation].filter(Boolean).join(" · ")}
          </p>
        )}

        {/* Meta row: location, availability, rating */}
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
          {availability && (
            <>
              {location && <span aria-hidden="true">·</span>}
              <AvailabilityBadge availability={availability} />
            </>
          )}
          {rating && rating.reviewCount > 0 && (
            <>
              {(location || availability) && <span aria-hidden="true">·</span>}
              <Rating value={rating.value} reviewCount={rating.reviewCount} size="sm" />
            </>
          )}
        </div>

        {/* Skills */}
        {skills && skills.length > 0 && (
          <div className="mt-2">
            <SkillChips skills={skills} limit={2} />
          </div>
        )}
      </div>

      {/* Actions */}
      <div className="shrink-0 flex flex-col gap-1">
        <Link
          href={href}
          className="px-2.5 py-1 text-xs font-medium text-[#171717] bg-[#F2F4F7] rounded hover:bg-[#E4E6EB] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0866FF] whitespace-nowrap"
        >
          View
        </Link>
        {onEnquire && (
          <button
            type="button"
            onClick={() => onEnquire(id)}
            className="px-2.5 py-1 text-xs font-semibold text-white bg-[#0866FF] rounded hover:bg-blue-600 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0866FF] focus-visible:ring-offset-1 whitespace-nowrap"
          >
            Enquire
          </button>
        )}
      </div>
    </article>
  );
}

// --- Standard variant (grid card) ---
function StandardCard({
  professional,
  onEnquire,
}: {
  professional: ProfessionalCardData;
  onEnquire?: (id: string) => void;
}) {
  const {
    id, name, title, specialisation, summary, location, photoUrl,
    verification, rating, availability, skills, yearsExperience, href,
  } = professional;

  return (
    <article className="flex flex-col h-full bg-white border border-[#E4E6EB] rounded-xl p-4 md:p-5 hover:border-[#0866FF] hover:shadow-sm transition-all">
      {/* Header */}
      <div className="flex items-start gap-3 mb-3">
        <Link href={href} className="shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0866FF] rounded-full">
          <Photo src={photoUrl} alt={name} size="lg" />
        </Link>

        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-1.5 flex-wrap">
            <Link
              href={href}
              className="text-base font-semibold text-[#171717] hover:text-[#0866FF] transition-colors truncate focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0866FF] rounded"
            >
              {name}
            </Link>
            <AvailabilityBadge availability={availability} />
          </div>

          {title && (
            <p className="text-sm text-[#65676B] truncate mt-0.5">{title}</p>
          )}

          <div className="mt-1.5">
            <VerificationBadge verification={verification} />
          </div>
        </div>
      </div>

      {/* Specialisation + years */}
      {(specialisation || (yearsExperience !== undefined && yearsExperience > 0)) && (
        <p className="text-xs text-[#65676B] mb-2">
          {specialisation}
          {specialisation && yearsExperience !== undefined && yearsExperience > 0 && " · "}
          {yearsExperience !== undefined && yearsExperience > 0 && `${yearsExperience} yrs experience`}
        </p>
      )}

      {/* Registration line */}
      {verification?.type === "registration" || verification?.type === "both" ? (
        verification.registrationNumber && verification.registrationBody ? (
          <p className="text-[10px] text-[#65676B] mb-2 font-mono">
            {verification.registrationBody} · {verification.registrationNumber}
          </p>
        ) : null
      ) : null}

      {/* Summary */}
      {summary && (
        <p className="text-sm text-[#65676B] line-clamp-3 mb-3">{summary}</p>
      )}

      {/* Skills */}
      {skills && skills.length > 0 && (
        <div className="mb-3">
          <SkillChips skills={skills} limit={3} />
        </div>
      )}

      {/* Location + rating */}
      <div className="flex items-center gap-2 flex-wrap text-xs text-[#65676B] mb-3 mt-auto">
        {location && (
          <span className="flex items-center gap-1">
            <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
            {location}
          </span>
        )}
        {location && rating && rating.reviewCount > 0 && <span aria-hidden="true">·</span>}
        {rating && rating.reviewCount > 0 && (
          <Rating value={rating.value} reviewCount={rating.reviewCount} size="sm" />
        )}
      </div>

      {/* Actions */}
      <div className="flex items-center gap-2 pt-3 border-t border-[#E4E6EB] mt-auto">
        <Link
          href={href}
          className="flex-1 text-center px-3 py-2 text-sm font-medium text-[#171717] bg-[#F2F4F7] rounded-md hover:bg-[#E4E6EB] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0866FF] focus-visible:ring-offset-1"
        >
          View Profile
        </Link>
        {onEnquire && (
          <button
            type="button"
            onClick={() => onEnquire(id)}
            className="flex-1 px-3 py-2 text-sm font-semibold text-white bg-[#0866FF] rounded-md hover:bg-blue-600 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0866FF] focus-visible:ring-offset-1"
          >
            Enquire
          </button>
        )}
      </div>
    </article>
  );
}

// --- Main component ---
export function ProfessionalCard({
  professional,
  variant = "standard",
  onEnquire,
  className = "",
}: ProfessionalCardProps) {
  return (
    <div className={className}>
      {variant === "compact" ? (
        <CompactCard professional={professional} onEnquire={onEnquire} />
      ) : (
        <StandardCard professional={professional} onEnquire={onEnquire} />
      )}
    </div>
  );
}