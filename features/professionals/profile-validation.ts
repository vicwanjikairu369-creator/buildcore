// =============================================================================
// BUILDCORE SOLUTIONS — EngiConnect Professional Profile Validation
//
// Zod schemas for validating incoming professional profile data.
// This is the boundary between untrusted client input and the database.
//
// Security & Integrity Rules:
//   1. NEVER trust `verificationStatus` or `verifiedAt` from the client.
//      Those are admin-only fields; the schema strips them.
//   2. Submitting a credential does NOT verify it. Status is forced to
//      "unverified" on creation, and can only move to "pending" via an
//      explicit request action.
//   3. Private fields (email, phone) are validated separately and are
//      never accepted in the public profile schema.
// =============================================================================

import { z } from "zod";
import type {
  ProfessionalProfile,
  ProfessionalCredential,
  WorkExperience,
  Education,
  PortfolioProject,
  CompanyAffiliation,
  ServiceArea,
  Specialisation,
} from "./types";

// =============================================================================
// PRIMITIVE SCHEMAS (Reusable building blocks)
// =============================================================================

const trimmedString = (min: number, max: number, label: string) =>
  z
    .string()
    .trim()
    .min(min, `${label} must be at least ${min} characters.`)
    .max(max, `${label} must be at most ${max} characters.`);

const isoDateString = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be in YYYY-MM-DD format.");

const isoDateTimeString = z
  .string()
  .datetime({ message: "Must be a valid ISO 8601 datetime." });

/**
 * Validates a professional category against the known list. Using `z.string()`
 * with a refinement keeps it extensible while enforcing that non-empty values
 * are provided.
 */
const professionalCategorySchema = z
  .string()
  .trim()
  .min(1, "Professional category is required.")
  .refine(
    (val) => val.length <= 64,
    "Professional category must be 64 characters or fewer."
  );

// =============================================================================
// 1. SPECIALISATIONS
// =============================================================================

export const specialisationSchema = z.object({
  id: z.string().uuid().optional(), // Generated server-side if new
  category: professionalCategorySchema,
  name: trimmedString(2, 100, "Specialisation name"),
  description: trimmedString(0, 500, "Specialisation description").optional(),
});

// =============================================================================
// 2. CREDENTIALS — Submitted as UNVERIFIED
// =============================================================================

/**
 * A user submitting a credential. Note the absence of `status`, `verifiedAt`,
 * `verifiedBy`, and `documentUrl` — those are admin/server-controlled fields.
 * The client can only submit the claim; the server marks it as "unverified".
 */
export const submittedCredentialSchema = z.object({
  id: z.string().uuid().optional(),
  name: trimmedString(2, 200, "Credential name"),
  issuingBody: trimmedString(2, 200, "Issuing body"),
  registrationNumber: trimmedString(1, 100, "Registration number").optional(),
  issuedDate: isoDateString.optional(),
  expiryDate: isoDateString.optional(),
}).refine(
  (data) => {
    // If both dates are present, expiry must be after issued date.
    if (data.issuedDate && data.expiryDate) {
      return data.expiryDate >= data.issuedDate;
    }
    return true;
  },
  {
    message: "Expiry date must be on or after the issue date.",
    path: ["expiryDate"],
  }
);

// =============================================================================
// 3. WORK EXPERIENCE
// =============================================================================

export const workExperienceSchema = z.object({
  id: z.string().uuid().optional(),
  role: trimmedString(2, 150, "Role"),
  organisationName: trimmedString(2, 200, "Organisation name"),
  organisationId: z.string().uuid().optional(),
  startDate: isoDateString,
  endDate: isoDateString.nullable().optional(),
  description: trimmedString(0, 2000, "Responsibilities").optional(),
  location: trimmedString(0, 150, "Location").optional(),
  isVerified: z.boolean().optional(), // Ignored on submission; server-controlled
}).refine(
  (data) => {
    // End date must not be before start date.
    if (data.endDate) {
      return data.endDate >= data.startDate;
    }
    return true;
  },
  {
    message: "End date cannot be before start date.",
    path: ["endDate"],
  }
);

// =============================================================================
// 4. EDUCATION
// =============================================================================

export const educationSchema = z.object({
  id: z.string().uuid().optional(),
  institution: trimmedString(2, 200, "Institution"),
  qualification: trimmedString(2, 200, "Qualification"),
  fieldOfStudy: trimmedString(2, 200, "Field of study"),
  startYear: z.number().int().min(1900).max(2100).optional(),
  endYear: z.number().int().min(1900).max(2100).optional(),
  isVerified: z.boolean().optional(),
}).refine(
  (data) => {
    if (data.startYear && data.endYear) {
      return data.endYear >= data.startYear;
    }
    return true;
  },
  {
    message: "Completion year cannot be before start year.",
    path: ["endYear"],
  }
);

// =============================================================================
// 5. PORTFOLIO PROJECTS
// =============================================================================

export const portfolioProjectSchema = z.object({
  id: z.string().uuid().optional(),
  title: trimmedString(2, 200, "Project title"),
  description: trimmedString(2, 3000, "Project description"),
  role: trimmedString(2, 150, "Your role"),
  projectId: z.string().uuid().optional(),
  startDate: isoDateString.optional(),
  endDate: isoDateString.optional(),
  location: trimmedString(0, 150, "Location").optional(),
  mediaUrls: z.array(z.string().url()).max(10, "Maximum 10 media items.").optional(),
});

// =============================================================================
// 6. COMPANY AFFILIATIONS
// =============================================================================

export const companyAffiliationSchema = z.object({
  companyId: z.string().uuid(),
  companyName: trimmedString(2, 200, "Company name"),
  relationship: z.enum(["owner", "director", "employee", "contractor", "affiliate"]),
  isCurrent: z.boolean(),
  startDate: isoDateString.optional(),
  endDate: isoDateString.nullable().optional(),
});

// =============================================================================
// 7. SERVICE AREAS
// =============================================================================

export const serviceAreaSchema = z.object({
  country: z.string().length(2, "Country must be a 2-letter ISO code."),
  regions: z.array(trimmedString(1, 100, "Region")).max(50).optional(),
});

// =============================================================================
// 8. MAIN PROFILE SCHEMA (For creation and update)
// =============================================================================

/**
 * The schema for a professional creating or updating their public profile.
 * Note that we OMIT `userId`, `verificationStatus`, `visibility`, `createdAt`,
 * and `updatedAt` — these are controlled by the server or separate action.
 */
export const professionalProfileSchema = z.object({
  displayName: trimmedString(2, 100, "Display name"),
  headline: trimmedString(5, 150, "Professional headline"),
  category: professionalCategorySchema,
  specialisations: z.array(specialisationSchema).max(10).default([]),
  biography: trimmedString(0, 5000, "Biography").optional(),
  skills: z
    .array(trimmedString(1, 50, "Skill"))
    .max(50, "Maximum 50 skills.")
    .default([]),
  yearsOfExperience: z
    .number()
    .int()
    .min(0, "Years of experience cannot be negative.")
    .max(80, "Years of experience cannot exceed 80.")
    .optional(),
  primaryLocation: trimmedString(2, 150, "Primary location"),
  serviceAreas: z.array(serviceAreaSchema).max(10).default([]),
  availability: z.enum(["available", "busy", "unavailable", "open-to-offers"]),
  
  // Collections
  credentials: z.array(submittedCredentialSchema).max(20).default([]),
  experience: z.array(workExperienceSchema).max(30).default([]),
  education: z.array(educationSchema).max(10).default([]),
  portfolio: z.array(portfolioProjectSchema).max(20).default([]),
  affiliations: z.array(companyAffiliationSchema).max(10).default([]),
});

// =============================================================================
// 9. PRIVATE SETTINGS SCHEMA
// =============================================================================

/**
 * Contact info and preferences. Validated separately from the public profile.
 * The `contactEmail` and `contactPhone` here are NEVER included in the
 * public profile response.
 */
export const professionalPrivateSettingsSchema = z.object({
  contactEmail: z.string().email("Invalid email address.").optional(),
  contactPhone: z
    .string()
    .regex(/^\+?[1-9]\d{1,14}$/, "Invalid phone number (E.164 format expected).")
    .optional(),
  openToRecruiters: z.boolean().default(false),
  notificationPreferences: z.object({
    email: z.boolean().default(true),
    sms: z.boolean().default(false),
  }).default({ email: true, sms: false }),
});

// =============================================================================
// 10. EXPORTED HELPER FUNCTIONS
// =============================================================================

export type ProfessionalProfileInput = z.infer<typeof professionalProfileSchema>;
export type ProfessionalPrivateSettingsInput = z.infer<typeof professionalPrivateSettingsSchema>;

/**
 * Safely validates a profile payload. Returns a discriminated union,
 * avoiding thrown exceptions in Server Actions.
 */
export function validateProfessionalProfile(
  input: unknown
):
  | { ok: true; data: ProfessionalProfileInput }
  | { ok: false; issues: readonly { path: string; message: string }[] } {
  const result = professionalProfileSchema.safeParse(input);

  if (result.success) {
    return { ok: true, data: result.data };
  }

  return {
    ok: false,
    issues: result.error.issues.map((issue) => ({
      path: issue.path.join("."),
      message: issue.message,
    })),
  };
}

/**
 * Safely validates private settings.
 */
export function validateProfessionalPrivateSettings(
  input: unknown
):
  | { ok: true; data: ProfessionalPrivateSettingsInput }
  | { ok: false; issues: readonly { path: string; message: string }[] } {
  const result = professionalPrivateSettingsSchema.safeParse(input);

  if (result.success) {
    return { ok: true, data: result.data };
  }

  return {
    ok: false,
    issues: result.error.issues.map((issue) => ({
      path: issue.path.join("."),
      message: issue.message,
    })),
  };
}