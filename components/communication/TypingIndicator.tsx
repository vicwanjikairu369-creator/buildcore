import { Avatar } from "@/components/ui/Avatar";

// =============================================================================
// BUILDCORE SOLUTIONS — TypingIndicator
// Small, subtle indicator showing that one or more participants are typing.
// 
// Responsibilities:
// - Render a 3-dot bouncing animation.
// - Display text context (e.g., "Jane is typing...", "3 people are typing...").
// - Support reduced-motion preferences.
// - Provide screen-reader accessible status.
// 
// NOT responsible for:
// - Timer logic or polling.
// - Real-time websocket connections.
// - Knowing WHO is actually typing (the parent controls when this is visible).
// 
// Palette: white / black / blue / grey-light / grey-medium / green / amber.
// No purple.
// =============================================================================

export interface TypingIndicatorProps {
  /** Name of the person typing. If omitted, defaults to "Someone". */
  participantName?: string;
  /** Optional avatar URL for the participant. */
  avatarUrl?: string;
  /** Custom text override (e.g., "Jane and John are typing..."). */
  customText?: string;
  /** Visual variant. */
  variant?: "default" | "compact";
  /** Additional CSS classes for the container. */
  className?: string;
}

// -----------------------------------------------------------------------------
// Main Component
// -----------------------------------------------------------------------------

export function TypingIndicator({
  participantName,
  avatarUrl,
  customText,
  variant = "default",
  className = "",
}: TypingIndicatorProps) {
  
  // Build the accessible label text
  const accessibleText = customText || (participantName ? `${participantName} is typing` : "Someone is typing");
  
  // Display text (adds ellipsis to match the visual animation)
  const displayText = customText || (participantName ? `${participantName} is typing…` : "Someone is typing…");

  return (
    <div 
      className={`flex items-end gap-2 ${className}`.trim()}
      role="status"
      aria-live="polite"
      aria-atomic="true"
    >
      {/* Avatar (Only render if variant is default and avatarUrl exists) */}
      {variant === "default" && avatarUrl && (
        <Avatar src={avatarUrl} name={participantName} size="sm" />
      )}

      {/* Bubble */}
      <div className="flex items-center gap-2 rounded-[6px] rounded-bl-[0px] bg-grey-light px-3 py-2 text-[12px] text-grey-medium">
        {/* Bouncing Dots */}
        <div className="flex items-center gap-0.5" aria-hidden="true">
          <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-grey-medium motion-reduce:animate-none motion-reduce:opacity-50" style={{ animationDelay: "0ms", animationDuration: "1000ms" }} />
          <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-grey-medium motion-reduce:animate-none motion-reduce:opacity-50" style={{ animationDelay: "150ms", animationDuration: "1000ms" }} />
          <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-grey-medium motion-reduce:animate-none motion-reduce:opacity-50" style={{ animationDelay: "300ms", animationDuration: "1000ms" }} />
        </div>

        {/* Text */}
        <span className="sr-only">{accessibleText}</span>
        <span aria-hidden="true">{displayText}</span>
      </div>
    </div>
  );
}