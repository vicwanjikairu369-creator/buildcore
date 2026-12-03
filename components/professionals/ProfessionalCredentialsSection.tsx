"use client";

// =============================================================================
// BUILDCORE SOLUTIONS — Professional Credentials Section
//
// A composed section that wraps `CredentialList` with a heading and
// contextual description. Designed to be embedded in:
//   * A public professional profile page
//   * The authenticated professional's own dashboard
//
// AUTHORIZATION MODEL:
//   This is a CLIENT component. It receives `ownerUserId` as a prop derived
//   SERVER-SIDE by the parent (a Server Component with access to the
//   verified session). The section forwards that value to `CredentialList`,
//   which uses it as a UI hint only — real ownership enforcement happens in
//   the API (Files 186/187) and the service layer (File 184).
//
//   If `ownerUserId` is omitted, the section renders in public mode.
//   If `ownerUserId === professional.userId`, the section renders in owner mode.
//
// DEPENDENCY NOTE (File 189):
//   `CredentialList.tsx` currently has a small bug — a freshly submitted
//   credential is not editable until a reviewer rejects it, because the
//   `canEdit` gate omits the "submitted" status. This section does not fix
//   it (strict scope) but the bug is documented for the next credential
//   task.
// =============================================================================

import type { ProfessionalProfile } from "@/features/professionals/types";
import type { CredentialPublic } from "@/features/professionals/credential-types";
import { CredentialList } from "./CredentialList";

// =============================================================================
// PROPS
// =============================================================================

export interface ProfessionalCredentialsSectionProps {
  /**
   * The professional profile whose credentials are being shown.
   * Required: we use `userId` for fetching and `displayName` for the heading.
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
   * should call `listPublicCredentials(userId)` directly (File 184) and pass
   * the result here. There is no public credential collection endpoint yet.
   *
   * In OWNER mode, this prop is ignored — `CredentialList` fetches its own
   * data so that every status (including pending/rejected) is visible.
   */
  initialCredentials?: readonly CredentialPublic[];

  /** Defaults to true. Set false when the parent page already renders an
   * equivalent heading. */
  showHeading?: boolean;
}

// =============================================================================
// COMPONENT
// =============================================================================

export function ProfessionalCredentialsSection({
  professional,
  ownerUserId,
  initialCredentials,
  showHeading = true,
}: ProfessionalCredentialsSectionProps) {
  const isOwner = Boolean(ownerUserId) && ownerUserId === professional.userId;

  // Build the list heading based on the viewer's perspective.
  const listHeading = isOwner
    ? "Your credentials"
    : `${professional.displayName.split(" ")[0]}'s credentials`;

  return (
    <section
      aria-labelledby="credentials-section-heading"
      className="w-full border-t border-[#E4E6EB] pt-8 mt-8"
    >
      {/* Section heading */}
      {showHeading && (
        <div className="mb-6">
          <h2
            id="credentials-section-heading"
            className="text-xl font-semibold text-[#171717]"
          >
            Credentials
          </h2>
          <p className="text-sm text-[#65676B] mt-1 max-w-2xl">
            {isOwner
              ? "Add your qualifications, licences, certifications and memberships. Verified credentials build trust with clients and collaborators."
              : `Verified qualifications, licences and memberships held by ${professional.displayName}.`}
          </p>
        </div>
      )}

      {/* Composed list — inherits loading, empty, error, and owner actions */}
      <CredentialList
        userId={professional.userId}
        ownerUserId={isOwner ? ownerUserId : undefined}
        initialCredentials={isOwner ? undefined : initialCredentials}
        heading={listHeading}
      />
    </section>
  );
}