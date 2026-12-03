// =============================================================================
// BUILDCORE SOLUTIONS — EngiConnect Professional Domain Types
//
// The shared TypeScript foundation for the EngiConnect ecosystem.
// These types define the professional domain (profiles, verification,
// experience, portfolios) independent of the UI or database layer.
//
// Relationship to other files:
//   * lib/profiles/profile-types.ts — Base user identity (name, email, avatar)
//   * features/discovery/types.ts   — Search result representations
//   * This file                     — Deep professional domain types
// =============================================================================

import type { UserProfile } from "@/lib/profiles/profile-types";

// =============================================================================
// 1. CATEGORIES & SPECIALISATIONS
// =============================================================================

/**
 * Top-level professional categories.
 * Using a union allows for strict typing, while `string & {}` preserves
 * IDE auto-completion while allowing future extensibility without
 * breaking existing code.
 */
export type ProfessionalCategory = 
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
  | "contracting"
  | "technician"
  | "skilled-trade"
  | "other"
  // Extensibility fallback
  | (string & {});

/**
 * A specific specialisation within a category.
 */
export interface Specialisation {
  readonly id: string;
  readonly category: ProfessionalCategory;
  readonly name: string;
  readonly description?: string;
}

// =============================================================================
// 2. VERIFICATION INTEGRITY
// =============================================================================

/**
 * The strict verification lifecycle.
 * A professional MUST NOT be treated as verified until this reaches "verified".
 */
export type VerificationStatus = 
  | "unverified"    // Default state. Information claimed but not checked.
  | "pending"       // Submitted for review, awaiting admin action.
  | "verified"      // Checked and approved by BuildCore.
  | "rejected"      // Failed verification.
  | "expired";      // Previously verified, but credentials lapsed.

/**
 * A single credential or licence (e.g., from a professional board).
 */
export interface ProfessionalCredential {
  readonly id: string;
  readonly name: string;                 // e.g., "Registered Engineer"
  readonly issuingBody: string;          // e.g., "Engineers Board of Kenya"
  readonly registrationNumber?: string;
  readonly issuedDate?: string;          // ISO 8601
  readonly expiryDate?: string;          // ISO 8601
  readonly status: VerificationStatus;
  readonly verifiedAt?: string;          // ISO 8601 (when BuildCore verified it)
  readonly verifiedBy?: string;          // Admin user ID
  readonly documentUrl?: string;         // Link to uploaded certificate
}

// =============================================================================
// 3. WORK EXPERIENCE & EDUCATION
// =============================================================================

/**
 * A previous or current role.
 */
export interface WorkExperience {
  readonly id: string;
  readonly role: string;
  readonly organisationName: string;
  /** If the organisation is a verified BuildCore company, link to it */
  readonly organisationId?: string;
  readonly startDate: string;            // ISO 8601 (e.g., "2020-01-01")
  readonly endDate?: string | null;      // null = present
  readonly description?: string;
  readonly location?: string;
  readonly isVerified?: boolean;         // Did the employer confirm this?
}

/**
 * Academic or training qualification.
 */
export interface Education {
  readonly id: string;
  readonly institution: string;
  readonly qualification: string;        // e.g., "BSc Civil Engineering"
  readonly fieldOfStudy: string;
  readonly startYear?: number;
  readonly endYear?: number;
  readonly isVerified?: boolean;
}

// =============================================================================
// 4. PORTFOLIO & PROJECTS
// =============================================================================

/**
 * A project the professional has worked on.
 * This is the bridge to the BuildCore Projects division.
 */
export interface PortfolioProject {
  readonly id: string;
  readonly title: string;
  readonly description: string;
  readonly role: string;                 // e.g., "Lead Structural Engineer"
  readonly projectId?: string;           // Link to a real BuildCore Project if applicable
  readonly startDate?: string;
  readonly endDate?: string;
  readonly location?: string;
  readonly mediaUrls?: readonly string[];
}

// =============================================================================
// 5. COMPANY RELATIONSHIPS
// =============================================================================

/**
 * How a professional relates to a business entity.
 */
export type CompanyRelationshipType =
  | "owner"          // Owns the company
  | "director"       // On the board
  | "employee"       // Full-time / part-time staff
  | "contractor"     // Works on a contract basis
  | "affiliate";     // Associated but independent

/**
 * The link between a professional and a company.
 * A professional can have multiple of these.
 */
export interface CompanyAffiliation {
  readonly companyId: string;
  readonly companyName: string;          // Denormalized for quick display
  readonly relationship: CompanyRelationshipType;
  readonly isCurrent: boolean;
  readonly startDate?: string;
  readonly endDate?: string | null;
}

// =============================================================================
// 6. AVAILABILITY & SERVICE AREAS
// =============================================================================

export type AvailabilityStatus = 
  | "available"      // Open to work
  | "busy"           // Currently engaged, not taking new work
  | "unavailable"    // Not taking work
  | "open-to-offers";// Passive

export interface ServiceArea {
  /** ISO 3166-1 alpha-2 country code */
  readonly country: string; 
  /** Optional specific regions/cities */
  readonly regions?: readonly string[];
}

// =============================================================================
// 7. PUBLIC PROFESSIONAL PROFILE
// =============================================================================

/**
 * The public-facing record of a professional.
 * This is what powers the Discovery cards and the EngiConnect profile page.
 */
export interface ProfessionalProfile {
  /** Links back to the base BuildCore account */
  readonly userId: string;
  
  // --- Core Identity ---
  readonly displayName: string;
  readonly headline: string;             // e.g., "Senior Structural Engineer"
  readonly category: ProfessionalCategory;
  readonly specialisations: readonly Specialisation[];
  
  // --- Bio & Details ---
  readonly biography?: string;
  readonly skills: readonly string[];
  readonly yearsOfExperience?: number;
  
  // --- Media ---
  readonly avatarUrl?: string;
  readonly coverImageUrl?: string;
  
  // --- Location & Availability ---
  readonly primaryLocation: string;      // e.g., "Nairobi, Kenya"
  readonly serviceAreas: readonly ServiceArea[];
  readonly availability: AvailabilityStatus;
  
  // --- Sub-entities ---
  readonly credentials: readonly ProfessionalCredential[];
  readonly experience: readonly WorkExperience[];
  readonly education: readonly Education[];
  readonly portfolio: readonly PortfolioProject[];
  readonly affiliations: readonly CompanyAffiliation[];
  
  // --- Verification Status ---
  /** 
   * The OVERALL verification status of the professional.
   * Only "verified" if BuildCore has checked their primary credentials.
   */
  readonly verificationStatus: VerificationStatus;
  
  // --- Privacy & Visibility ---
  readonly visibility: "public" | "private" | "connections-only";
  
  // --- Metadata ---
  readonly createdAt: string;
  readonly updatedAt: string;
}

// =============================================================================
// 8. PRIVATE / PRIVATE ACCOUNT SETTINGS
// =============================================================================

/**
 * Settings and data only visible to the professional themselves.
 * Never included in public API responses or Discovery results.
 */
export interface ProfessionalPrivateSettings {
  readonly userId: string;
  readonly contactEmail?: string;
  readonly contactPhone?: string;
  readonly openToRecruiters: boolean;
  readonly notificationPreferences: {
    readonly email: boolean;
    readonly sms: boolean;
  };
}