// =============================================================================
// BUILDCORE SOLUTIONS — Professional Credential Validation
//
// Zod schemas for validating credential submissions and admin review
// decisions. This is the boundary between untrusted input and the (future)
// service layer.
//
// SECURITY RULES enforced here:
//   1. A submission CANNOT carry `verificationStatus`, `verifiedAt`, or any
//      review field. Every credential starts at `unverified` server-side.
//   2. `storageRef` on evidence is NEVER accepted from the client. Evidence
//      is uploaded via a separate pipeline; the client only passes evidence IDs.
//   3. The review payload accepts ONLY `decision`, `credentialId`, and
//      optional `notes`. The reviewer identity is derived server-side.
//   4. Public/private separation from File 182 is preserved: the submission
//      schema produces a subset of CredentialSubmissionInput, never a
//      CredentialPublic or CredentialPrivate.
// =============================================================================

import { z } from "zod";
import type {
  CredentialCategory,
  CredentialVerificationStatus,
  CredentialSubmissionInput,
  CredentialReviewInput,
} from "./credential-types";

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

/**
 * ISO 3166-1 alpha-2 country code. Uppercased before validation.
 */
const countryCodeSchema = z
  .string()
  .trim()
  .transform((s) => s.toUpperCase())
  .refine((s) => /^[A-Z]{2}$/.test(s), "Country must be a 2-letter ISO code.");

// =============================================================================
// CATEGORY & STATUS
// =============================================================================

/**
 * Credential categories allowed in submissions.
 * Kept as z.string() with a length check so the extensible union in
 * File 182 remains usable (e.g., "health-safety" doesn't need a code change).
 */
const credentialCategorySchema = z
  .string()
  .trim()
  .min(1, "Credential category is required.")
  .max(64, "Category is too long.");

/**
 * The statuses that CANNOT be supplied by a client. Defined for reference
 * and for the review schema; not used in submissions.
 */
const SERVER_CONTROLLED_STATUSES: readonly CredentialVerificationStatus[] = [
  "verified",
  "rejected",
  "expired",
] as const;

// =============================================================================
// ISSUER SCHEMA
// =============================================================================

const credentialIssuerSchema = z.object({
  name: trimmedString(2, 200, "Issuer name"),
  buildCoreCompanyId: z.string().uuid("Issuer company ID must be a UUID.").optional(),
  country: countryCodeSchema.optional(),
});

// =============================================================================
// DATES SCHEMA
// =============================================================================

const credentialDatesSchema = z
  .object({
    issueDate: isoDateString.optional(),
    expiryDate: isoDateString.optional(),
  })
  .refine(
    (d) => {
      // If both dates are provided, expiry must not precede issue.
      if (d.issueDate && d.expiryDate) {
        return d.expiryDate >= d.issueDate;
      }
      return true;
    },
    {
      message: "Expiry date must be on or after the issue date.",
      path: ["expiryDate"],
    }
  )
  .refine(
    (d) => {
      // At least one date must be provided — a credential with no dates is
      // ambiguous. This is a policy decision, not a schema limitation.
      return Boolean(d.issueDate || d.expiryDate);
    },
    {
      message: "At least one of issue date or expiry date is required.",
      path: ["issueDate"],
    }
  );

// =============================================================================
// SUBMISSION SCHEMA — what a professional can submit
// =============================================================================

/**
 * Fields NOT in this schema:
 *   * verificationStatus, verifiedAt          — server-assigned
 *   * reviews, reviewerUserId, decidedAt      — admin-only
 *   * evidence[].storageRef, mimeType, fileSize — populated by the upload
 *                                                 pipeline server-side
 *   * ownerUserId                             — derived from the session
 */
export const credentialSubmissionSchema = z.object({
  category: credentialCategorySchema,
  name: trimmedString(2, 200, "Credential name"),
  issuer: credentialIssuerSchema,
  registrationNumber: trimmedString(1, 100, "Registration number").optional(),
  dates: credentialDatesSchema,
  /**
   * Evidence is referenced by ID only — the actual file is uploaded
   * separately. `storageRef` is NEVER accepted from the client.
   */
  evidenceIds: z
    .array(z.string().min(1, "Evidence ID must not be empty.").max(128))
    .max(10, "Maximum 10 evidence attachments.")
    .optional(),
});

/**
 * Reject any field the client must not supply. Zod by default strips unknown
 * fields — but for security we want to FAIL LOUDLY when a client attempts to
 * set a server-controlled field, so the developer notices during testing.
 */
const FORBIDDEN_SUBMISSION_KEYS = [
  "verificationStatus",
  "verification_status",
  "verifiedAt",
  "verified_at",
  "verifiedBy",
  "verified_by",
  "reviews",
  "reviewerUserId",
  "reviewer_user_id",
  "ownerUserId",
  "owner_user_id",
  "status",
] as const;

/**
 * Wraps the base schema with an explicit "no forbidden keys" pre-check.
 * Fails with a clear message naming every offending key.
 */
export const credentialSubmissionStrictSchema = z.preprocess((input) => {
  if (input && typeof input === "object" && !Array.isArray(input)) {
    const provided = Object.keys(input as Record<string, unknown>);
    const offending = provided.filter((k) =>
      (FORBIDDEN_SUBMISSION_KEYS as readonly string[]).includes(k)
    );
    if (offending.length > 0) {
      throw new z.ZodError([
        {
          code: "custom",
          message: `Server-controlled fields cannot be submitted: ${offending.join(", ")}.`,
          path: [],
        },
      ]);
    }
  }
  return input;
}, credentialSubmissionSchema);

// =============================================================================
// REVIEW SCHEMA — what an admin can submit
// =============================================================================

/**
 * The only fields an admin can supply when recording a review decision.
 * The reviewer's identity (`reviewerUserId`) is set server-side from the
 * session — never accepted in the payload.
 */
export const credentialReviewSchema = z.object({
  credentialId: z.string().uuid("Invalid credential ID."),
  decision: z.enum(
    ["under_review", "verified", "rejected", "expired"],
    {
      message:
        "Decision must be one of: under_review, verified, rejected, expired.",
    }
  ),
  notes: trimmedString(0, 2000, "Review notes").optional(),
});

// Also reject any attempt to set `reviewerUserId`, `decidedAt`, or `id`.
const FORBIDDEN_REVIEW_KEYS = [
  "reviewerUserId",
  "reviewer_user_id",
  "decidedAt",
  "decided_at",
  "id",
] as const;

export const credentialReviewStrictSchema = z.preprocess((input) => {
  if (input && typeof input === "object" && !Array.isArray(input)) {
    const provided = Object.keys(input as Record<string, unknown>);
    const offending = provided.filter((k) =>
      (FORBIDDEN_REVIEW_KEYS as readonly string[]).includes(k)
    );
    if (offending.length > 0) {
      throw new z.ZodError([
        {
          code: "custom",
          message: `Server-controlled fields cannot be supplied: ${offending.join(", ")}.`,
          path: [],
        },
      ]);
    }
  }
  return input;
}, credentialReviewSchema);

// =============================================================================
// EXPORTED VALIDATION FUNCTIONS
// =============================================================================

export interface ValidationIssue {
  readonly path: string;
  readonly message: string;
}

/**
 * Validate a credential submission from a professional.
 * Returns a discriminated union, never throws.
 */
export function validateCredentialSubmission(
  input: unknown
):
  | { ok: true; data: CredentialSubmissionInput }
  | { ok: false; issues: readonly ValidationIssue[] } {
  const result = credentialSubmissionStrictSchema.safeParse(input);

  if (result.success) {
    return { ok: true, data: result.data as CredentialSubmissionInput };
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
 * Validate an admin review decision.
 * Returns a discriminated union, never throws.
 */
export function validateCredentialReview(
  input: unknown
):
  | { ok: true; data: CredentialReviewInput }
  | { ok: false; issues: readonly ValidationIssue[] } {
  const result = credentialReviewStrictSchema.safeParse(input);

  if (result.success) {
    return { ok: true, data: result.data as CredentialReviewInput };
  }

  return {
    ok: false,
    issues: result.error.issues.map((issue) => ({
      path: issue.path.join("."),
      message: issue.message,
    })),
  };
}

// =============================================================================
// HELPERS FOR CONSUMERS
// =============================================================================

/**
 * Check whether a decision transition is legal. Not used by the schema
 * itself — the schema validates the *shape* of a decision. The service layer
 * will use this to enforce lifecycle rules (e.g., cannot re-verify an
 * already-verified credential without explicit force).
 */
export function isLegalDecisionTransition(
  current: CredentialVerificationStatus,
  next: "under_review" | "verified" | "rejected" | "expired"
): boolean {
  // "expired" can follow "verified" only — nothing expires before it's
  // verified, and expired items can be re-verified after review.
  if (next === "expired") return current === "verified";
  // Nothing may transition TO "rejected" from "expired" (an expired
  // credential is not rejected; it lapsed).
  if (next === "rejected") return current !== "expired";
  // "verified" and "under_review" are broadly allowed except from "expired"
  // which must first be re-submitted.
  if (next === "verified") return current !== "expired";
  if (next === "under_review") return true;
  return false;
}