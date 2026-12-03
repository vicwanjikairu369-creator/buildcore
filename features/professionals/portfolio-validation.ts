// =============================================================================
// BUILDCORE SOLUTIONS — EngiConnect Professional Portfolio Validation
//
// Zod schemas for validating incoming professional portfolio data.
// This is the boundary between untrusted client input and the database.
//
// Security & Integrity Rules:
//   1. NEVER trust `userId`, `verificationStatus`, `verifiedAt`, or
//      `verifiedBy` from the client. Those are server-controlled fields.
//   2. The client CANNOT mark their own portfolio entry as "confirmed".
//      New entries are always "self-reported" by default (server-set).
//   3. Media URLs are validated for format only — they are NOT uploaded here.
// =============================================================================

import { z } from "zod";
import type {
  CreatePortfolioEntryInput,
  UpdatePortfolioEntryInput,
} from "./portfolio-types";

// =============================================================================
// PRIMITIVE SCHEMAS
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

// =============================================================================
// CATEGORY & ROLE ENUMS
// =============================================================================

// We use z.string() with a length check to allow the extensible
// union defined in portfolio-types.ts (which permits future categories).
const portfolioCategorySchema = z
  .string()
  .trim()
  .min(1, "Project category is required.")
  .max(64, "Category is too long.");

const contributionRoleSchema = z.enum([
  "owner",
  "lead",
  "team-member",
  "consultant",
  "contractor",
  "specialist",
  "observer",
], {
  message: "Invalid contribution role.",
});

const projectStatusSchema = z.enum(["completed", "in-progress", "planned", "on-hold"], {
  message: "Invalid project status.",
});

const visibilitySchema = z.enum(["public", "private", "restricted"], {
  message: "Invalid visibility setting.",
});

// =============================================================================
// MEDIA SCHEMA
// =============================================================================

/**
 * Validates a single media reference. Note that `id` is optional here
 * because it's assigned by the database on insert.
 */
const portfolioMediaSchema = z.object({
  type: z.enum(["photograph", "visualisation", "drawing", "rendering", "video", "document"]),
  url: z.string().url("Media URL must be a valid URL."),
  thumbnailUrl: z.string().url("Thumbnail URL must be a valid URL.").optional(),
  title: trimmedString(0, 150, "Media title").optional(),
  description: trimmedString(0, 500, "Media description").optional(),
  mimeType: z.string().optional(),
  fileSize: z.number().int().nonnegative().optional(),
  isPublic: z.boolean().default(true),
});

// =============================================================================
// CREATE SCHEMA
// =============================================================================

/**
 * Validates the payload for creating a new portfolio entry.
 * Only accepts fields present in CreatePortfolioEntryInput.
 */
const createPortfolioEntrySchema = z.object({
  title: trimmedString(2, 200, "Title"),
  description: trimmedString(10, 5000, "Description"),
  category: portfolioCategorySchema,
  status: projectStatusSchema,
  contributionRole: contributionRoleSchema,
  responsibilities: trimmedString(0, 2000, "Responsibilities").optional(),
  skillsDemonstrated: z
    .array(trimmedString(1, 100, "Skill"))
    .max(30, "Maximum 30 skills per project.")
    .default([]),
  toolsUsed: z
    .array(trimmedString(1, 100, "Tool"))
    .max(30, "Maximum 30 tools per project.")
    .optional(),
  startDate: isoDateString.optional(),
  endDate: isoDateString.optional(),
  location: trimmedString(0, 150, "Location").optional(),
  country: z.string().length(2, "Country must be a 2-letter ISO code.").optional(),
  associatedOrganisation: z
    .object({
      id: z.string().uuid().optional(),
      name: trimmedString(2, 200, "Organisation name"),
    })
    .optional(),
  media: z.array(portfolioMediaSchema).max(20, "Maximum 20 media items.").default([]),
  visibility: visibilitySchema.default("public"),
}).refine(
  (data) => {
    // If both dates are present, endDate must be on or after startDate.
    if (data.startDate && data.endDate) {
      return data.endDate >= data.startDate;
    }
    return true;
  },
  {
    message: "End date must be on or after start date.",
    path: ["endDate"],
  }
).refine(
  (data) => {
    // If status is "completed", an end date should generally be provided.
    // We don't hard-fail on this, but we could add a warning if desired.
    return true;
  },
  {
    message: "",
    path: [],
  }
);

// =============================================================================
// UPDATE SCHEMA
// =============================================================================

/**
 * Validates the payload for updating an existing portfolio entry.
 * All fields are optional, but any provided field must be valid.
 */
const updatePortfolioEntrySchema = z.object({
  title: trimmedString(2, 200, "Title").optional(),
  description: trimmedString(10, 5000, "Description").optional(),
  category: portfolioCategorySchema.optional(),
  status: projectStatusSchema.optional(),
  contributionRole: contributionRoleSchema.optional(),
  responsibilities: trimmedString(0, 2000, "Responsibilities").optional(),
  skillsDemonstrated: z
    .array(trimmedString(1, 100, "Skill"))
    .max(30, "Maximum 30 skills per project.")
    .optional(),
  toolsUsed: z
    .array(trimmedString(1, 100, "Tool"))
    .max(30, "Maximum 30 tools per project.")
    .optional(),
  startDate: isoDateString.optional(),
  endDate: isoDateString.optional(),
  location: trimmedString(0, 150, "Location").optional(),
  country: z.string().length(2, "Country must be a 2-letter ISO code.").optional(),
  associatedOrganisation: z
    .object({
      id: z.string().uuid().optional(),
      name: trimmedString(2, 200, "Organisation name"),
    })
    .optional(),
  media: z.array(portfolioMediaSchema).max(20, "Maximum 20 media items.").optional(),
  visibility: visibilitySchema.optional(),
}).refine(
  (data) => {
    if (data.startDate && data.endDate) {
      return data.endDate >= data.startDate;
    }
    return true;
  },
  {
    message: "End date must be on or after start date.",
    path: ["endDate"],
  }
);

// =============================================================================
// EXPORTED HELPERS
// =============================================================================

export type ValidationIssue = { path: string; message: string };

/**
 * Safely validates a portfolio entry creation payload.
 * Returns a discriminated union.
 */
export function validateCreatePortfolioEntry(
  input: unknown
):
  | { ok: true; data: CreatePortfolioEntryInput }
  | { ok: false; issues: readonly ValidationIssue[] } {
  const result = createPortfolioEntrySchema.safeParse(input);

  if (result.success) {
    return { ok: true, data: result.data as CreatePortfolioEntryInput };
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
 * Safely validates a portfolio entry update payload.
 * All fields are optional; only provided fields are validated.
 */
export function validateUpdatePortfolioEntry(
  input: unknown
):
  | { ok: true; data: UpdatePortfolioEntryInput }
  | { ok: false; issues: readonly ValidationIssue[] } {
  const result = updatePortfolioEntrySchema.safeParse(input);

  if (result.success) {
    return { ok: true, data: result.data as UpdatePortfolioEntryInput };
  }

  return {
    ok: false,
    issues: result.error.issues.map((issue) => ({
      path: issue.path.join("."),
      message: issue.message,
    })),
  };
}