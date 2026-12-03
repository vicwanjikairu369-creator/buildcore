// =============================================================================
// BUILDCORE SOLUTIONS — Professional Credentials & Verification Types
//
// The domain model for the EngiConnect credential verification system.
//
// This file is the DESIGN FOUNDATION. It is not yet wired to:
//   * A database schema (no migrations exist yet).
//   * A review workflow (no admin tools exist yet).
//   * A UI (no components consume it yet).
//
// TRUST RULES (read before extending):
//   1. A credential is NOT verified because it was submitted.
//   2. `verified` must reflect an actual review decision by an authorised
//      reviewer. It is never the default. New submissions enter as
//      `submitted` and move forward only through the review workflow.
//   3. Public credential information (what the professional displays) is
//      SEPARATE from private review information (what an admin sees).
//   4. Evidence storage paths, tokens, and document URLs are NEVER on the
//      public type.
//
// Relationship to existing files:
//   * features/professionals/types.ts   — base ProfessionalCredential
//                                          and VerificationStatus (still valid).
//   * features/professionals/profile-validation.ts — submittedCredentialSchema
//                                          uses a subset of these states.
//   * This file                         — richer model for the future
//                                          verification workflow.
// =============================================================================

import type { VerificationStatus } from "./types";

// =============================================================================
// 1. CREDENTIAL CATEGORIES
// =============================================================================

/**
 * Broad classification of a credential. Kept as a union with an extensible
 * fallback so BuildCore can add categories (e.g., "health-safety") without
 * rewriting consumers.
 */
export type CredentialCategory =
  | "academic-qualification"   // Degree, diploma, certificate of study
  | "professional-licence"     // Regulated licence to practise
  | "certification"            // Industry certification (e.g., PMP, LEED)
  | "professional-membership"  // Association/body membership
  | "specialist-training"      // Short technical training
  | "other"
  | (string & {});

// =============================================================================
// 2. VERIFICATION STATUS
// =============================================================================

/**
 * The full review lifecycle for a single credential.
 *
 * Design note: this is a SUPERSET of the simpler `VerificationStatus` from
 * types.ts, which is still used at the profile level. Use `toGeneralStatus()`
 * when mapping a credential's state to the profile-level union.
 *
 *   submitted      → The professional has claimed it.
 *   under_review   → A reviewer has picked it up.
 *   verified       → A reviewer approved the claim.
 *   rejected       → A reviewer found the claim inaccurate.
 *   expired        → Previously verified; the credential's validity lapsed.
 *   unverified     → Present for compatibility; treated same as "submitted".
 */
export type CredentialVerificationStatus =
  | "unverified"     // compatibility with older types
  | "submitted"
  | "under_review"
  | "verified"
  | "rejected"
  | "expired";

/**
 * Map the credential-specific status to the coarser profile-level union.
 * Used whenever a credential needs to appear in the general professional
 * profile (which uses `VerificationStatus` from types.ts).
 */
export function toGeneralStatus(
  status: CredentialVerificationStatus
): VerificationStatus {
  switch (status) {
    case "unverified":
    case "submitted":
      return "unverified";
    case "under_review":
      return "pending";
    case "verified":
      return "verified";
    case "rejected":
      return "rejected";
    case "expired":
      return "expired";
    default: {
      const _exhaustive: never = status;
      void _exhaustive;
      return "unverified";
    }
  }
}

// =============================================================================
// 3. ISSUER
// =============================================================================

/**
 * The organisation that issued the credential. Awarding bodies range from
 * universities to professional regulators.
 *
 * Design note: an issuer may or may not be a BuildCore-registered company.
 * That's why `buildCoreCompanyId` is optional. Do NOT assume every issuer
 * is on the platform.
 */
export interface CredentialIssuer {
  /** Free-text name as it appears on the credential (e.g., "Engineers Board of Kenya"). */
  readonly name: string;
  /** Optional link to a BuildCore company profile, if the issuer is registered. */
  readonly buildCoreCompanyId?: string;
  /** Optional ISO 3166-1 alpha-2 country of the issuing body. */
  readonly country?: string;
}

// =============================================================================
// 4. DATES
// =============================================================================

/**
 * A credential's validity window. `expiryDate` is optional because many
 * credentials (e.g., university degrees) do not expire.
 */
export interface CredentialDates {
  /** ISO 8601 date (YYYY-MM-DD). When the credential was issued. */
  readonly issueDate?: string;
  /** ISO 8601 date. When the credential expires, if applicable. */
  readonly expiryDate?: string;
}

// =============================================================================
// 5. EVIDENCE METADATA (private)
// =============================================================================

/**
 * Metadata about the evidence attached to a credential.
 *
 * CRITICAL: This type must NEVER be exposed to public consumers.
 * Evidence includes identity documents, certificates, letters — always
 * private. The `storageRef` here is an internal pointer (e.g., a Supabase
 * Storage path), not a public URL. Access requires a signed URL request
 * through a future secure endpoint.
 *
 * Do NOT add a public `url` field to this type. If a public-facing
 * representation is ever needed, create a separate `CredentialEvidencePublic`
 * with explicit review.
 */
export interface CredentialEvidencePrivate {
  readonly id: string;
  /** The type of evidence for internal triage (e.g., "certificate-scan", "issuer-letter"). */
  readonly kind: "certificate-scan" | "issuer-letter" | "supporting-document";
  /** Internal storage reference. NEVER displayed, never public. */
  readonly storageRef: string;
  /** MIME type of the underlying file (for admin triage). */
  readonly mimeType?: string;
  /** File size in bytes (for admin triage). */
  readonly fileSize?: number;
  /** When the evidence was uploaded. */
  readonly uploadedAt: string;
}

// =============================================================================
// 6. VERIFICATION REVIEW METADATA (admin-only)
// =============================================================================

/**
 * The reviewer's audit trail. Never exposed publicly. Every state transition
 * (to `under_review`, to `verified`, to `rejected`) should append a review
 * record — a credential's history matters as much as its current state.
 */
export interface CredentialReviewRecord {
  readonly id: string;
  /** The reviewer's BuildCore user ID. Never a name, never an email. */
  readonly reviewerUserId: string;
  /** What the reviewer decided. */
  readonly decision: "under_review" | "verified" | "rejected" | "expired";
  /** ISO 8601 timestamp of the decision. */
  readonly decidedAt: string;
  /** Optional internal notes. NEVER exposed publicly. */
  readonly notes?: string;
}

// =============================================================================
// 7. THE CREDENTIAL RECORD — SPLIT PUBLIC / PRIVATE
// =============================================================================

/**
 * PUBLIC credential information.
 * Safe for display on a professional's public profile page. Contains
 * ONLY what the professional has agreed to show.
 *
 * Note: even a `verified` public credential does NOT include the evidence,
 * the reviewer, or the review notes.
 */
export interface CredentialPublic {
  readonly id: string;
  readonly category: CredentialCategory;
  /** Human-readable credential name (e.g., "BSc Civil Engineering"). */
  readonly name: string;
  readonly issuer: CredentialIssuer;
  /** Registration or licence number, if the professional chose to display it. */
  readonly registrationNumber?: string;
  readonly dates: CredentialDates;
  /** Public verification state — what the profile should display. */
  readonly verificationStatus: CredentialVerificationStatus;
  /** When the credential reached `verified`, if it did. */
  readonly verifiedAt?: string;
}

/**
 * PRIVATE credential record — what the OWNER sees on their own management
 * screen. Includes evidence metadata and review history but NEVER grants
 * access to another professional's credential data.
 */
export interface CredentialPrivate extends CredentialPublic {
  readonly ownerUserId: string;
  /** Evidence attached to this credential. Admin-only deep access. */
  readonly evidence: readonly CredentialEvidencePrivate[];
  /** Chronological review history. */
  readonly reviews: readonly CredentialReviewRecord[];
  /** When the professional last submitted or updated this credential. */
  readonly submittedAt: string;
  readonly updatedAt: string;
}

/**
 * ADMIN view of a credential. Composed of the private record plus the
 * reviewer's authoritative view over the evidence. The distinction exists
 * for type-level protection: an admin-only type must not be passed to a
 * public consumer by mistake.
 */
export interface CredentialAdminView extends CredentialPrivate {
  /** True when the credential has a review pending a final decision. */
  readonly isActionable: boolean;
}

// =============================================================================
// 8. INPUT TYPES (submission)
// =============================================================================

/**
 * What a professional submits when adding a credential. Note the absence of
 * `verificationStatus`, `verifiedAt`, `reviews`, and `evidence[].storageRef`
 * — those are server- or admin-controlled.
 *
 * Evidence is uploaded separately through the (not yet built) media pipeline;
 * this payload only carries the claim.
 */
export interface CredentialSubmissionInput {
  readonly category: CredentialCategory;
  readonly name: string;
  readonly issuer: CredentialIssuer;
  readonly registrationNumber?: string;
  readonly dates: CredentialDates;
  /** Optional evidence IDs already uploaded via the media pipeline. */
  readonly evidenceIds?: readonly string[];
}

/**
 * What an admin submits when recording a review decision.
 */
export interface CredentialReviewInput {
  readonly credentialId: string;
  readonly decision: "under_review" | "verified" | "rejected" | "expired";
  /** Optional internal notes. */
  readonly notes?: string;
}

// =============================================================================
// 9. TYPE GUARDS & HELPERS
// =============================================================================

/**
 * A credential is "trustworthy" only when its status is `verified`. Use this
 * everywhere a UI or service wants to gate on trust.
 */
export function isTrustedCredential(
  c: Pick<CredentialPublic, "verificationStatus">
): boolean {
  return c.verificationStatus === "verified";
}

/**
 * True when a credential can be publicly displayed — meaning it is either
 * verified or explicitly in a state the professional has chosen to show.
 *
 * Design note: BUILD CORE policy decision — do NOT display `submitted`,
 * `under_review`, `rejected`, or `unverified` credentials on a public
 * profile unless the professional opts in via a future setting. Until that
 * setting exists, treat `verified` and `expired` as the only public-safe
 * states (an expired credential is an honest badge, not a claim).
 */
export function isPubliclyDisplayable(
  c: Pick<CredentialPublic, "verificationStatus">
): boolean {
  return c.verificationStatus === "verified" || c.verificationStatus === "expired";
}

/**
 * True when the credential requires admin action (i.e., waiting on a decision).
 */
export function isActionable(
  c: Pick<CredentialPrivate, "verificationStatus">
): boolean {
  return (
    c.verificationStatus === "submitted" ||
    c.verificationStatus === "under_review"
  );
}