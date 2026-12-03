"use client";

// =============================================================================
// BUILDCORE SOLUTIONS — Professional Services Section
//
// A composed section that wraps `ServiceOfferingList` with a heading and
// contextual description. Designed to be embedded in:
//   * A public professional profile page
//   * The authenticated professional's own dashboard
//
// AUTHORIZATION MODEL:
//   This is a CLIENT component. It receives `ownerUserId` as a prop derived
//   SERVER-SIDE by the parent (a Server Component with access to the
//   verified session). The section forwards that value to
//   `ServiceOfferingList`, which uses it as a UI hint only — real ownership
//   enforcement happens in the API (Files 196/197) and the service layer
//   (File 195).
//
//   If `ownerUserId` is omitted, the section renders in public mode.
//   If `ownerUserId === professional.userId`, the section renders in owner
//   mode with management actions.
// =============================================================================

import type { ProfessionalProfile } from "@/features/professionals/types";
import type { PublicServiceOffering } from "@/features/professionals/service-offering-types";
import { ServiceOfferingList } from "./ServiceOfferingList";

// =============================================================================
// PROPS
// =============================================================================

export interface ProfessionalServicesSectionProps {
  /**
   * The professional profile whose offerings are being shown.
   * Required: we use `userId` for fetching and `displayName` for copy.
   */
  professional: Pick<ProfessionalProfile, "userId" | "displayName">;

  /**
   * The logged-in user's ID, derived SERVER-SIDE by the parent.
   * Omit for public viewing (or when no session exists).
   *
   * If `ownerUserId === professional.userId`, the section renders in
   * owner-management mode.
   */
  ownerUserId?: string;

  /**
   * In PUBLIC mode, this MUST be supplied. The parent Server Component
   * should call `listPublicServiceOfferings(userId)` directly (File 195)
   * and pass the result here. There is no public collection endpoint that
   * lists offerings across all professionals.
   *
   * In OWNER mode, this prop is ignored — `ServiceOfferingList` fetches
   * its own data via `?mine=true` (File 196) so that every status
   * (draft, published, archived) is visible.
   */
  initialOfferings?: readonly PublicServiceOffering[];

  /**
   * Defaults to true. Set false when the parent page already renders an
   * equivalent heading.
   */
  showHeading?: boolean;
}

// =============================================================================
// COMPONENT
// =============================================================================

export function ProfessionalServicesSection({
  professional,
  ownerUserId,
  initialOfferings,
  showHeading = true,
}: ProfessionalServicesSectionProps) {
  const isOwner = Boolean(ownerUserId) && ownerUserId === professional.userId;

  // Build the list heading based on the viewer's perspective.
  const listHeading = isOwner
    ? "Your service offerings"
    : `${professional.displayName.split(" ")[0]}'s services`;

  return (
    <section
      aria-labelledby="services-section-heading"
      className="w-full border-t border-[#E4E6EB] pt-8 mt-8"
    >
      {/* Section heading */}
      {showHeading && (
        <div className="mb-6">
          <h2
            id="services-section-heading"
            className="text-xl font-semibold text-[#171717]"
          >
            Services
          </h2>
          <p className="text-sm text-[#65676B] mt-1 max-w-2xl">
            {isOwner
              ? "Describe what you offer, where, and how. Publish offerings so clients can discover you through discovery."
              : `Services offered by ${professional.displayName}. All pricing is indicative only — contact the professional for a formal quotation.`}
          </p>
        </div>
      )}

      {/* Composed list — inherits loading, empty, error, and owner actions */}
      <ServiceOfferingList
        professionalUserId={professional.userId}
        ownerUserId={isOwner ? ownerUserId : undefined}
        initialOfferings={isOwner ? undefined : initialOfferings}
        heading={listHeading}
      />
    </section>
  );
}