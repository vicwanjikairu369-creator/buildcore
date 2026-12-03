import React from "react";

// --- Types ---
export type StatusVariant =
  | "active"
  | "inactive"
  | "pending"
  | "approved"
  | "rejected"
  | "completed"
  | "in-progress"
  | "cancelled"
  | "under-review"
  | "verified"
  | "unverified"
  | "draft"
  | "published"
  | "failed"
  | "processing";

type DisplayVariant = "default" | "compact" | "subtle";

type StatusIndicatorProps = {
  /** The status key */
  status: StatusVariant | string;
  /** Optional custom label (overrides the default) */
  label?: string;
  /** Display variant */
  variant?: DisplayVariant;
  /** Show a small colored dot */
  showDot?: boolean;
  /** Optional icon */
  icon?: React.ReactNode;
  /** Optional tooltip text (native title attribute) */
  description?: string;
  /** Custom CSS classes */
  className?: string;
};

// --- Semantic Config ---
type SemanticColor = "success" | "warning" | "danger" | "info" | "neutral";

const STATUS_MAP: Record<StatusVariant, { label: string; color: SemanticColor }> = {
  active: { label: "Active", color: "success" },
  inactive: { label: "Inactive", color: "neutral" },
  pending: { label: "Pending", color: "warning" },
  approved: { label: "Approved", color: "success" },
  rejected: { label: "Rejected", color: "danger" },
  completed: { label: "Completed", color: "success" },
  "in-progress": { label: "In Progress", color: "info" },
  cancelled: { label: "Cancelled", color: "neutral" },
  "under-review": { label: "Under Review", color: "warning" },
  verified: { label: "Verified", color: "success" },
  unverified: { label: "Unverified", color: "neutral" },
  draft: { label: "Draft", color: "neutral" },
  published: { label: "Published", color: "info" },
  failed: { label: "Failed", color: "danger" },
  processing: { label: "Processing", color: "info" },
};

// --- Color Palettes ---
const COLOR_STYLES: Record<SemanticColor, { bg: string; text: string; dot: string; border: string }> = {
  success: {
    bg: "bg-[#16A36A]/10",
    text: "text-[#16A36A]",
    dot: "bg-[#16A36A]",
    border: "border-[#16A36A]/20",
  },
  warning: {
    bg: "bg-[#E6A23C]/10",
    text: "text-[#B45309]",
    dot: "bg-[#E6A23C]",
    border: "border-[#E6A23C]/20",
  },
  danger: {
    bg: "bg-[#D92D20]/10",
    text: "text-[#D92D20]",
    dot: "bg-[#D92D20]",
    border: "border-[#D92D20]/20",
  },
  info: {
    bg: "bg-[#0866FF]/10",
    text: "text-[#0866FF]",
    dot: "bg-[#0866FF]",
    border: "border-[#0866FF]/20",
  },
  neutral: {
    bg: "bg-[#F2F4F7]",
    text: "text-[#65676B]",
    dot: "bg-[#65676B]",
    border: "border-[#E4E6EB]",
  },
};

export function StatusIndicator({
  status,
  label,
  variant = "default",
  showDot = true,
  icon,
  description,
  className = "",
}: StatusIndicatorProps) {
  // Resolve status: if it's a known key, use the map. If not, fallback to neutral with the raw string.
  const config = STATUS_MAP[status as StatusVariant] || {
    label: status,
    color: "neutral" as SemanticColor,
  };

  const displayLabel = label || config.label;
  const colors = COLOR_STYLES[config.color];

  // Variant sizing
  const variantStyles = {
    default: "px-2.5 py-0.5 text-xs font-medium gap-1.5",
    compact: "px-2 py-0.5 text-[10px] font-medium gap-1",
    subtle: "px-1.5 py-0 text-[10px] font-medium gap-1 bg-transparent border-0",
  };

  const dotSizes = {
    default: "w-1.5 h-1.5",
    compact: "w-1.5 h-1.5",
    subtle: "w-1 h-1",
  };

  // Subtle variant removes background but keeps text color
  const backgroundClass = variant === "subtle" ? "bg-transparent" : colors.bg;
  const borderClass = variant === "subtle" ? "border-transparent" : colors.border;

  return (
    <span
      title={description}
      className={`inline-flex items-center rounded-full border ${backgroundClass} ${borderClass} ${colors.text} ${variantStyles[variant]} ${className}`}
    >
      {icon ? (
        <span className="shrink-0">{icon}</span>
      ) : showDot ? (
        <span className={`rounded-full shrink-0 ${colors.dot} ${dotSizes[variant]}`} aria-hidden="true" />
      ) : null}
      <span className="whitespace-nowrap">{displayLabel}</span>
    </span>
  );
}