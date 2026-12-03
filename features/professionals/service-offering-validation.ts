// =============================================================================
// BUILDCORE SOLUTIONS — Professional Service Offering Validation
//
// Zod schemas for validating service offering submissions and updates.
// This is the boundary between untrusted client input and the (future)
// service layer.
//
// SECURITY RULES enforced here:
//   1. A submission CANNOT carry `professionalUserId` or `ownerUserId` —
//      the service derives the caller's identity from the session.
//   2. A submission CANNOT set moderation or verification fields (there
//      are none in the type, but the strict preprocessor blocks attempts
//      to smuggle them in).
//   3. Publication status IS accepted from the client (the owner decides
//      whether their offering is a draft or published) — but the service
//      may still override it based on policy.
//   4. Pricing is validated as a discriminated union — a "quotation-required"
//      offering cannot carry an amount, a "fixed" offering must have one.
// =============================================================================

import { z } from "zod";
import type {
  CreateServiceOfferingInput,
  UpdateServiceOfferingInput,
  ServicePricing,
} from "./service-offering-types";

// =============================================================================
// PRIMITIVE SCHEMAS
// =============================================================================

const trimmedString = (min: number, max: number, label: string) =>
  z
    .string()
    .trim()
    .min(min, `${label} must be at least ${min} characters.`)
    .max(max, `${label} must be at most ${max} characters.`);

/**
 * ISO 4217 currency code — 3 uppercase letters. Validated by shape, not
 * against a hardcoded allowlist. This keeps international currencies
 * supported without code changes (matches File 168/183 conventions).
 */
const currencyCodeSchema = z
  .string()
  .trim()
  .transform((s) => s.toUpperCase())
  .refine((s) => /^[A-Z]{3}$/.test(s), "Currency must be a 3-letter ISO 4217 code.");

/**
 * ISO 3166-1 alpha-2 country code. Uppercased before validation.
 */
const countryCodeSchema = z
  .string()
  .trim()
  .transform((s) => s.toUpperCase())
  .refine((s) => /^[A-Z]{2}$/.test(s), "Country must be a 2-letter ISO code.");

/**
 * Category accepts any non-empty short string to preserve the extensible
 * union from File 193. The service layer may narrow this to a published
 * taxonomy later.
 */
const categorySchema = z
  .string()
  .trim()
  .min(1, "Category is required.")
  .max(64, "Category is too long.");

// =============================================================================
// DELIVERY METHOD & STATUS
// =============================================================================

const deliveryMethodSchema = z.enum(["remote", "on-site", "hybrid"], {
  message: "Delivery method must be one of: remote, on-site, hybrid.",
});

const availabilitySchema = z.enum(
  ["accepting-work", "limited-availability", "paused", "not-accepting"],
  { message: "Invalid availability." }
);

const publicationStatusSchema = z.enum(["draft", "published", "archived"], {
  message: "Publication status must be one of: draft, published, archived.",
});

// =============================================================================
// SERVICE AREA SCHEMA
// =============================================================================

const serviceAreaSchema = z.object({
  country: countryCodeSchema,
  regions: z
    .array(trimmedString(1, 100, "Region"))
    .max(50, "Maximum 50 regions per service area.")
    .optional(),
});

// =============================================================================
// SUBCATEGORY SCHEMA
// =============================================================================

const subcategorySchema = z.object({
  key: trimmedString(1, 64, "Subcategory key"),
  label: trimmedString(1, 100, "Subcategory label"),
});

// =============================================================================
// PRICING SCHEMA — DISCRIMINATED UNION
// =============================================================================

/**
 * Pricing is a Zod discriminated union mirroring ServicePricing. Each
 * variant carries only the fields that make sense for its model. A
 * "quotation-required" offering cannot have an `amount`, and a "fixed"
 * offering must. Zod enforces this structurally.
 */
const pricingSchema = z.discriminatedUnion("model", [
  z.object({
    model: z.literal("fixed"),
    currency: currencyCodeSchema,
    amount: z.number().finite().nonnegative("Amount cannot be negative."),
    unit: trimmedString(0, 64, "Unit").optional(),
  }),
  z.object({
    model: z.literal("hourly"),
    currency: currencyCodeSchema,
    amountPerHour: z
      .number()
      .finite()
      .nonnegative("Hourly rate cannot be negative."),
  }),
  z.object({
    model: z.literal("consultation"),
    currency: currencyCodeSchema,
    amount: z
      .number()
      .finite()
      .nonnegative("Consultation cost cannot be negative."),
    durationMinutes: z
      .number()
      .int()
      .positive("Duration must be a positive integer.")
      .max(1440, "Duration cannot exceed 24 hours.")
      .optional(),
  }),
  z.object({
    model: z.literal("quotation-required"),
    minBudgetHint: z
      .object({
        currency: currencyCodeSchema,
        amount: z
          .number()
          .finite()
          .nonnegative("Budget hint cannot be negative."),
      })
      .optional(),
  }),
  z.object({
    model: z.literal("free"),
  }),
  z.object({
    model: z.literal("not-published"),
  }),
]);

// =============================================================================
// FORBIDDEN FIELDS
// =============================================================================
// Fields the client must never supply. Zod strips unknown fields by default,
// but for these specifically we fail LOUDLY so a developer notices during
// testing (same pattern as File 183).

const FORBIDDEN_INPUT_KEYS = [
  "professionalUserId",
  "professional_user_id",
  "ownerUserId",
  "owner_user_id",
  "userId",
  "user_id",
  "verified",
  "isVerified",
  "is_verified",
  "verificationStatus",
  "verification_status",
  "moderationStatus",
  "moderation_status",
  "createdAt",
  "created_at",
  "statusChangedAt",
  "status_changed_at",
] as const;

/**
 * Wraps a Zod schema with a preprocessor that rejects forbidden keys.
 * The error is surfaced through the normal `safeParse()` failure path.
 */
function withForbiddenKeyCheck<T extends z.ZodTypeAny>(schema: T): z.ZodType<z.infer<T>> {
  return z.preprocess((input) => {
    if (input && typeof input === "object" && !Array.isArray(input)) {
      const provided = Object.keys(input as Record<string, unknown>);
      const offending = provided.filter((k) =>
        (FORBIDDEN_INPUT_KEYS as readonly string[]).includes(k)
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
  }, schema);
}

// =============================================================================
// CREATE SCHEMA
// =============================================================================

const createServiceOfferingBaseSchema = z.object({
  title: trimmedString(3, 200, "Title"),
  description: trimmedString(10, 5000, "Description"),
  category: categorySchema,
  subcategories: z
    .array(subcategorySchema)
    .max(10, "Maximum 10 subcategories.")
    .optional()
    .default([]),
  deliveryMethod: deliveryMethodSchema,
  serviceAreas: z
    .array(serviceAreaSchema)
    .max(20, "Maximum 20 service areas.")
    .optional()
    .default([]),
  pricing: pricingSchema,
  availability: availabilitySchema,
  acceptsEnquiries: z.boolean().default(true),
  publicationStatus: publicationStatusSchema.optional().default("draft"),
  internalNotes: trimmedString(0, 2000, "Internal notes").optional(),
  companyId: z.string().uuid("Company ID must be a UUID.").optional(),
});

export const createServiceOfferingSchema = withForbiddenKeyCheck(
  createServiceOfferingBaseSchema
);

// =============================================================================
// UPDATE SCHEMA
// =============================================================================

/**
 * Update schema is `.partial()` on the create schema — every field is
 * optional, but any field that IS provided must still be valid.
 *
 * NOTE: `publicationStatus` IS accepted for updates (the owner can publish,
 * pause, or archive). It is NOT in the forbidden list because it's a
 * legitimate owner control. Moderation/verification statuses remain
 * forbidden — there are none in the type, but the preprocessor blocks
 * attempts to smuggle them in.
 */
export const updateServiceOfferingSchema = withForbiddenKeyCheck(
  createServiceOfferingBaseSchema.partial()
);

// =============================================================================
// EXPORTED VALIDATION FUNCTIONS
// =============================================================================

export interface ValidationIssue {
  readonly path: string;
  readonly message: string;
}

/**
 * Validate a create-offering submission.
 */
export function validateCreateServiceOffering(
  input: unknown
):
  | { ok: true; data: CreateServiceOfferingInput }
  | { ok: false; issues: readonly ValidationIssue[] } {
  const result = createServiceOfferingSchema.safeParse(input);

  if (result.success) {
    return { ok: true, data: result.data as CreateServiceOfferingInput };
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
 * Validate an update-offering submission.
 */
export function validateUpdateServiceOffering(
  input: unknown
):
  | { ok: true; data: UpdateServiceOfferingInput }
  | { ok: false; issues: readonly ValidationIssue[] } {
  const result = updateServiceOfferingSchema.safeParse(input);

  if (result.success) {
    return { ok: true, data: result.data as UpdateServiceOfferingInput };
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
// HELPER: BOUNDED PRICE SANITY
// =============================================================================
// Prevents absurd numbers that could break display or overflow a DB numeric
// column. $1 billion is a generous ceiling — anything higher is almost
// certainly a data-entry error.

const MAX_REASONABLE_PRICE = 1_000_000_000;

/**
 * Check that a pricing object has no unreasonably large amounts. Returns
 * true when the pricing is within bounds, false otherwise.
 *
 * This is separate from the Zod schema because it is a "soft" business
 * rule (the schema accepts any non-negative finite number). The service
 * layer may choose to apply it or not.
 */
export function isPricingWithinReasonableBounds(pricing: ServicePricing): boolean {
  switch (pricing.model) {
    case "fixed":
      return pricing.amount <= MAX_REASONABLE_PRICE;
    case "hourly":
      return pricing.amountPerHour <= MAX_REASONABLE_PRICE;
    case "consultation":
      return pricing.amount <= MAX_REASONABLE_PRICE;
    case "quotation-required":
      return (
        !pricing.minBudgetHint ||
        pricing.minBudgetHint.amount <= MAX_REASONABLE_PRICE
      );
    case "free":
    case "not-published":
      return true;
    default: {
      const _exhaustive: never = pricing;
      void _exhaustive;
      return false;
    }
  }
}