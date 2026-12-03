"use client";

// =============================================================================
// BUILDCORE SOLUTIONS — Professional Portfolio Section
//
// A composed section that wraps `PortfolioList` with a heading and a short
// contextual description. It is designed to be embedded in:
//   * A public professional profile page
//   * The authenticated professional's own dashboard
//
// AUTHORIZATION MODEL:
//   This is a CLIENT component. It receives `ownerUserId` as a prop derived
//   SERVER-SIDE by the parent (a Server Component with access to the verified
//   session). The section forwards that value to `PortfolioList`, which uses
//   it only as a UI hint — real ownership enforcement happens in the API.
//
//   If `ownerUserId` is omitted, the section renders in public mode.
//   If `ownerUserId === professional.userId`, the section renders in owner mode.
// =============================================================================

import type { ProfessionalProfile } from "@/features/professionals/types";
import type { PortfolioEntry } from "@/features/professionals/portfolio-types";
import { PortfolioList } from "./PortfolioList";

// =============================================================================
// PROPS
// =============================================================================

export interface ProfessionalPortfolioSectionProps {
  /**
   * The professional profile whose portfolio is being shown.
   * Required: we use `userId` to fetch and `displayName` for the heading copy.
   */
  professional: Pick<ProfessionalProfile, "userId" | "displayName">;

  /**
   * The logged-in user's ID, derived SERVER-SIDE by the parent.
   * Omit for public viewing (or when no session exists).
   *
   * If `ownerUserId === professional.userId`, the section renders in
   * owner-management mode (create/edit/delete).
   */
  ownerUserId?: string;

  /**
   * Optional server-rendered entries. When present, `PortfolioList` skips
   * its own fetch and renders immediately. This is the preferred pattern
   * to avoid double-fetching.
   */
  initialEntries?: readonly PortfolioEntry[];

  /**
   * Optional display configuration.
   *   * showHeading: defaults to true. Set to false when the parent page
   *     already renders an equivalent heading.
   */
  showHeading?: boolean;
}

// =============================================================================
// COMPONENT
// =============================================================================

export function ProfessionalPortfolioSection({
  professional,
  ownerUserId,
  initialEntries,
  showHeading = true,
}: ProfessionalPortfolioSectionProps) {
  const isOwner = Boolean(ownerUserId) && ownerUserId === professional.userId;

  // Build the list heading based on the viewer's perspective.
  const listHeading = isOwner
    ? "Your portfolio"
    : `${professional.displayName.split(" ")[0]}'s portfolio`;

  return (
    <section
      aria-labelledby="portfolio-section-heading"
      className="w-full border-t border-[#E4E6EB] pt-8 mt-8"
    >
      {/* Section heading */}
      {showHeading && (
        <div className="mb-6">
          <h2
            id="portfolio-section-heading"
            className="text-xl font-semibold text-[#171717]"
          >
            Portfolio
          </h2>
          <p className="text-sm text-[#65676B] mt-1 max-w-2xl">
            {isOwner
              ? "Showcase the real projects you have contributed to. Verified entries build trust with clients and collaborators."
              : `A selection of projects ${professional.displayName} has contributed to across engineering, architecture, and related disciplines.`}
          </p>
        </div>
      )}

      {/* Composed list — inherits all loading, empty, error, and owner actions */}
      <PortfolioList
        userId={professional.userId}
        ownerUserId={isOwner ? ownerUserId : undefined}
        initialEntries={initialEntries}
        heading={listHeading}
      />
    </section>
  );
}