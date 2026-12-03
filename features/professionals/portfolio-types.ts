// =============================================================================
// BUILDCORE SOLUTIONS — EngiConnect Professional Portfolio Types
//
// Extended domain types for professional portfolios. This module sits
// alongside the base PortfolioProject definition in `features/professionals/types.ts`.
//
// While `types.ts` defines the core identity, this file defines the rich
// media, contribution, and verification models required for a credible
// professional showcase.
//
// Relationship to other files:
//   * features/professionals/types.ts — Base domain types
//   * features/projects/types.ts      — (Future) Core BuildCore project data
//   * This file                       — Portfolio-specific rich data
// =============================================================================

import type { VerificationStatus } from "./types";

// =============================================================================
// 1. CATEGORIES & CLASSIFICATIONS
// =============================================================================

/**
 * Top-level project categories. Designed to align with BuildCore's
 * divisions, but open to future expansion.
 */
export type PortfolioCategory =
  | "civil-engineering"
  | "structural-engineering"
  | "architecture"
  | "quantity-surveying"
  | "mechanical-engineering"
  | "electrical-engineering"
  | "geotechnical-engineering"
  | "project-management"
  | "construction-management"
  | "land-surveying"
  | "interior-design"
  | "urban-planning"
  | "other"
  | (string & {});

/**
 * The professional's participation arrangement.
 * This prevents a professional from accidentally claiming they *own*
 * a project they merely consulted on.
 */
export type ContributionRole =
  | "owner"          // The primary owner / client
  | "lead"           // Lead engineer / architect / PM
  | "team-member"    // Part of the core team
  | "consultant"     // Specialist brought in
  | "contractor"     // Executing contractor
  | "specialist"     // Supporting specialist
  | "observer";      // Trainee / observer

// =============================================================================
// 2. MEDIA & DOCUMENTS
// =============================================================================

/**
 * The types of media allowed in a portfolio.
 */
export type PortfolioMediaType =
  | "photograph"
  | "visualisation"
  | "drawing"
  | "rendering"
  | "video"
  | "document";

/**
 * A single media reference. We store a URL, never the binary data.
 * URLs are expected to point to a secure storage bucket (e.g., Supabase Storage
 * or Cloudinary) with appropriate access controls.
 */
export interface PortfolioMedia {
  readonly id: string;
  readonly type: PortfolioMediaType;
  /** Storage URL (signed or public depending on visibility) */
  readonly url: string;
  /** Optional thumbnail for videos/documents */
  readonly thumbnailUrl?: string;
  readonly title?: string;
  readonly description?: string;
  /** MIME type (e.g., "image/jpeg", "application/pdf") */
  readonly mimeType?: string;
  /** File size in bytes */
  readonly fileSize?: number;
  /** Whether this media is visible on the public portfolio */
  readonly isPublic: boolean;
}

// =============================================================================
// 3. PROJECT VERIFICATION
// =============================================================================

/**
 * The verification state of a portfolio claim.
 * This is STRICTLY distinct from a user uploading an entry.
 * A user submitting a portfolio entry starts at "self-reported".
 */
export type PortfolioVerificationStatus =
  | "self-reported"   // The professional entered it themselves.
  | "pending"         // A verification request has been sent.
  | "confirmed"       // The associated organisation confirmed.
  | "disputed"        // A party has claimed this is inaccurate.
  | "rejected";       // Verification was denied.

// =============================================================================
// 4. THE PORTFOLIO ENTRY
// =============================================================================

/**
 * A single, complete portfolio entry.
 * This is the expanded version of `PortfolioProject` from types.ts.
 */
export interface PortfolioEntry {
  readonly id: string;
  
  // --- Links ---
  /** The professional who owns this entry */
  readonly userId: string;
  /** Optional link to a verified BuildCore Project record */
  readonly buildCoreProjectId?: string;
  
  // --- Core Information ---
  readonly title: string;
  readonly description: string;
  readonly category: PortfolioCategory;
  readonly status: "completed" | "in-progress" | "planned" | "on-hold";
  
  // --- Professional Contribution ---
  readonly contributionRole: ContributionRole;
  readonly responsibilities?: string;
  readonly skillsDemonstrated: readonly string[];
  readonly toolsUsed?: readonly string[];
  
  // --- Dates & Location ---
  readonly startDate?: string;      // ISO 8601
  readonly endDate?: string;        // ISO 8601
  readonly location?: string;
  readonly country?: string;        // ISO 3166-1 alpha-2
  
  // --- Organisations Involved ---
  readonly associatedOrganisation?: {
    readonly id?: string;           // BuildCore Company ID
    readonly name: string;
  };
  
  // --- Media & Documents ---
  readonly media: readonly PortfolioMedia[];
  
  // --- Verification ---
  readonly verificationStatus: PortfolioVerificationStatus;
  readonly verifiedAt?: string;     // ISO 8601
  readonly verifiedBy?: string;     // Admin user ID
  
  // --- Visibility ---
  readonly visibility: "public" | "private" | "restricted";
  
  // --- Metadata ---
  readonly createdAt: string;
  readonly updatedAt: string;
}

// =============================================================================
// 5. INPUT TYPES
// =============================================================================

/**
 * The payload accepted when creating a new portfolio entry.
 * The client CANNOT set verificationStatus, verifiedAt, or userId.
 */
export interface CreatePortfolioEntryInput {
  readonly title: string;
  readonly description: string;
  readonly category: PortfolioCategory;
  readonly status: "completed" | "in-progress" | "planned" | "on-hold";
  readonly contributionRole: ContributionRole;
  readonly responsibilities?: string;
  readonly skillsDemonstrated: readonly string[];
  readonly toolsUsed?: readonly string[];
  readonly startDate?: string;
  readonly endDate?: string;
  readonly location?: string;
  readonly country?: string;
  readonly associatedOrganisation?: {
    readonly id?: string;
    readonly name: string;
  };
  readonly media?: readonly Omit<PortfolioMedia, "id">[];
  readonly visibility: "public" | "private" | "restricted";
}

/**
 * The payload accepted when updating a portfolio entry.
 * Every field is optional, but the same restrictions apply as above.
 */
export type UpdatePortfolioEntryInput = Partial<CreatePortfolioEntryInput>;

// =============================================================================
// 6. AGGREGATE TYPES
// =============================================================================

/**
 * A lightweight summary of a portfolio entry, used for lists and cards.
 * Excludes large media arrays and long descriptions.
 */
export interface PortfolioSummary {
  readonly id: string;
  readonly title: string;
  readonly category: PortfolioCategory;
  readonly contributionRole: ContributionRole;
  readonly status: PortfolioEntry["status"];
  readonly verificationStatus: PortfolioVerificationStatus;
  readonly primaryThumbnailUrl?: string;
  readonly startDate?: string;
  readonly endDate?: string;
}

/**
 * A collection of portfolio entries with aggregate metadata.
 */
export interface PortfolioCollection {
  readonly userId: string;
  readonly entries: readonly PortfolioEntry[];
  readonly totalEntries: number;
  /** Count of entries where verificationStatus === "confirmed" */
  readonly confirmedEntries: number;
  /** All unique skills across entries */
  readonly aggregatedSkills: readonly string[];
  /** All unique categories */
  readonly categoriesUsed: readonly PortfolioCategory[];
}

// =============================================================================
// 7. TYPE GUARDS
// =============================================================================

/**
 * True if the entry has been verified by an external party.
 */
export function isVerifiedPortfolio(entry: PortfolioEntry): boolean {
  return entry.verificationStatus === "confirmed";
}

/**
 * True if the entry is visible to the public.
 */
export function isPublicPortfolio(entry: PortfolioEntry): boolean {
  return entry.visibility === "public";
}

/**
 * Maps the portfolio verification state to the broader verification state
 * used elsewhere in the system (e.g., credential verification).
 */
export function mapToGeneralVerification(
  status: PortfolioVerificationStatus
): VerificationStatus {
  switch (status) {
    case "self-reported":
      return "unverified";
    case "pending":
      return "pending";
    case "confirmed":
      return "verified";
    case "disputed":
    case "rejected":
      return "rejected";
    default:
      return "unverified";
  }
}