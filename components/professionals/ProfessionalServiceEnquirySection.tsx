"use client";

// =============================================================================
// BUILDCORE SOLUTIONS — Professional Service Enquiries Section
//
// A dashboard section that wraps `ServiceEnquiryInbox` with a heading and
// contextual copy. Designed for the authenticated professional's dashboard.
//
// INTEGRATION:
//   * The inbox (File 209) handles all fetching, filtering, status actions,
//     and state rendering.
//   * This section provides:
//       - A clear section heading ("Enquiries")
//       - A short contextual paragraph explaining the section's purpose
//       - A link to the full enquiries management page (if the project
//         supports one — currently NOT built, so the link is omitted)
//
// AUTHORIZATION:
//   This is a CLIENT component. It does NOT enforce ownership — the inbox
//   and underlying APIs derive the professional's identity from the
//   authenticated session (via `supabase.auth.getUser()`). The parent
//   dashboard page is expected to be a protected Server Component that
//   only renders for authenticated professionals.
//
// DATABASE:
//   The enquiry table is defined by migrations 0006 and 0007. The API remains
//   responsible for surfacing a clear unavailable state if storage is missing.
// =============================================================================

import { ServiceEnquiryInbox } from "./ServiceEnquiryInbox";

// =============================================================================
// PROPS
// =============================================================================

export interface ProfessionalServiceEnquiriesSectionProps {
  /** Optional heading override. Defaults to "Enquiries". */
  heading?: string;
  /** Enquiry ID carried by a trusted notification deep link. */
  initialEnquiryId?: string;
  /**
   * Optional flag to hide the section heading block. Defaults to false —
   * show the heading unless the parent page has an equivalent heading.
   */
  showHeading?: boolean;
}

// =============================================================================
// COMPONENT
// =============================================================================

export function ProfessionalServiceEnquiriesSection({
  heading = "Enquiries",
  showHeading = true,
  initialEnquiryId,
}: ProfessionalServiceEnquiriesSectionProps) {
  return (
    <section
      aria-labelledby="enquiries-section-heading"
      className="w-full border-t border-[#E4E6EB] pt-8 mt-8"
    >
      {/* Section heading with context */}
      {showHeading && (
        <div className="mb-6">
          <h2
            id="enquiries-section-heading"
            className="text-xl font-semibold text-[#171717]"
          >
            {heading}
          </h2>
          <p className="text-sm text-[#65676B] mt-1 max-w-2xl">
            Customers enquiring about your published services appear here.
            Respond promptly to build trust and convert interest into
            engagements.
          </p>
        </div>
      )}

      {/*
        The inbox fetches enquiries for the authenticated professional via
        `GET /api/professionals/service-enquiries?role=professional`.
        It also handles filtering, expanding, and status transitions
        (open / respond / convert / close) via the individual enquiry API.
        No data or logic is duplicated here.
      */}
      <ServiceEnquiryInbox initialEnquiryId={initialEnquiryId} />
    </section>
  );
}