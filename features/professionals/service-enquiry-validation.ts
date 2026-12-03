// =============================================================================
// BUILDCORE SOLUTIONS — Professional Service Enquiry Validation
//
// Zod schemas for validating enquiry submissions, updates, actions, and
// list queries. This is the boundary between untrusted client input and the
// (future) service layer.
//
// SECURITY RULES enforced here:
//   1. A submission CANNOT carry `customerUserId`, `professionalUserId`,
//      `ownerUserId`, `status`, `internalNotes`, or lifecycle timestamps.
//      Those are always set server-side.
//   2. The transition validation below is a *shape* check. It does NOT
//      verify that the underlying enquiry exists or that the caller owns
//      it — that is the service layer's job.
//   3. A customer cannot perform professional actions and vice versa.
//      This is enforced by having two separate transition validators
//      (`validateCustomerTransition` vs. `validateProfessionalTransition`)
//      rather than a single role-agnostic one.
//
// RELATIONSHIP TO OTHER FILES:
//   * features/professionals/service-enquiry-types.ts — the domain shapes
//   * features/professionals/credential-validation.ts (File 183) — the
//     `withForbiddenKeyCheck` pattern
// =============================================================================

import { z } from "zod";
import type {
  CreateServiceEnquiryInput,
  UpdateServiceEnquiryInput,
  EnquiryActionInput,
  CreateServiceEnquiryNoteInput,
  CustomerCancelEnquiryInput,
  EnquiryStatus,
  EnquiryFilters,
  EnquiryPagination,
  EnquiryListQuery,
} from "./service-enquiry-types";
import {
  isLegalCustomerTransition,
  isLegalProfessionalTransition,
} from "./service-enquiry-types";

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
 * ISO 8601 date (YYYY-MM-DD). Used for filter bounds only — enquiry records
 * themselves store full ISO timestamps via the DB.
 */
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
// SHARED FIELD SCHEMAS
// =============================================================================

const subjectSchema = trimmedString(3, 200, "Subject");

const descriptionSchema = trimmedString(20, 5000, "Description");

const projectDetailsSchema = trimmedString(0, 3000, "Project details").optional();

const preferredContactSchema = z
  .enum(["in-app", "email", "phone"], {
    message: "Preferred contact must be in-app, email, or phone.",
  })
  .optional();

/**
 * Project location. Matches `ServiceArea` from `types.ts`: a required
 * 2-letter country and optional regions.
 */
const projectLocationSchema = z
  .object({
    country: countryCodeSchema,
    regions: z
      .array(trimmedString(1, 100, "Region"))
      .max(50, "Maximum 50 regions.")
      .optional(),
  })
  .optional();

/**
 * Enquiry statuses, mirrored from File 203. Used ONLY for filter validation;
 * clients cannot set status directly (see forbidden keys).
 */
const enquiryStatusSchema = z.enum(
  ["new", "open", "responded", "converted", "closed", "cancelled"],
  { message: "Invalid enquiry status." }
);

// =============================================================================
// FORBIDDEN KEY PREPROCESSOR
// =============================================================================

/**
 * Fields the client must NEVER supply. Zod strips unknown fields by default,
 * but for these we fail loudly so a developer notices during testing.
 */
const FORBIDDEN_INPUT_KEYS = [
  "customerUserId",
  "customer_user_id",
  "professionalUserId",
  "professional_user_id",
  "ownerUserId",
  "owner_user_id",
  "userId",
  "user_id",
  "authorUserId",
  "author_user_id",
  "status",
  "internalNotes",
  "internal_notes",
  "internalNote",
  "internal_note",
  "openedAt",
  "opened_at",
  "respondedAt",
  "responded_at",
  "closedAt",
  "closed_at",
  "createdAt",
  "created_at",
  "updatedAt",
  "updated_at",
] as const;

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
// 1. CREATE
// =============================================================================

/**
 * The offering ID is validated as a UUID shape but the existence check
 * happens in the service layer.
 */
const createEnquiryBaseSchema = z.object({
  offeringId: z.string().uuid("Offering ID must be a valid UUID."),
  subject: subjectSchema,
  description: descriptionSchema,
  projectLocation: projectLocationSchema,
  preferredContact: preferredContactSchema,
  projectDetails: projectDetailsSchema,
});

export const createServiceEnquirySchema = withForbiddenKeyCheck(
  createEnquiryBaseSchema
);

// =============================================================================
// 2. UPDATE (customer edits)
// =============================================================================

/**
 * Customers can only edit subject, description, projectLocation,
 * preferredContact, and projectDetails — and only while the enquiry is in
 * `new` or `open` state (checked by the service layer via
 * `isCustomerEditable`).
 *
 * The offering ID is NOT updatable — an enquiry cannot be reassigned to a
 * different service offering.
 */
const updateEnquiryBaseSchema = z.object({
  subject: subjectSchema.optional(),
  description: descriptionSchema.optional(),
  projectLocation: projectLocationSchema,
  preferredContact: preferredContactSchema,
  projectDetails: projectDetailsSchema,
});

export const updateServiceEnquirySchema = withForbiddenKeyCheck(
  updateEnquiryBaseSchema
);

// =============================================================================
// 3. PROFESSIONAL ACTIONS
// =============================================================================

/**
 * Professional actions: open, respond, convert, close. The `action` field
 * determines the target status. Actual message content lives in the
 * messaging system — this only records the state transition.
 */
const enquiryActionBaseSchema = z.object({
  enquiryId: z.string().uuid("Enquiry ID must be a valid UUID."),
  action: z.enum(["open", "respond", "convert", "close"], {
    message: "Action must be one of: open, respond, convert, close.",
  }),
});

export const enquiryActionSchema = withForbiddenKeyCheck(enquiryActionBaseSchema);

const serviceEnquiryNoteSchema = withForbiddenKeyCheck(
  z.object({
    enquiryId: z.string().uuid("Enquiry ID must be a valid UUID."),
    noteType: z.enum(["professional", "internal"]),
    content: trimmedString(1, 2000, "Note"),
  })
);

// =============================================================================
// 4. CUSTOMER CANCEL
// =============================================================================

const customerCancelBaseSchema = z.object({
  enquiryId: z.string().uuid("Enquiry ID must be a valid UUID."),
  reason: trimmedString(0, 1000, "Reason").optional(),
});

export const customerCancelEnquirySchema = withForbiddenKeyCheck(
  customerCancelBaseSchema
);

// =============================================================================
// 5. LIST QUERY (filters + pagination)
// =============================================================================

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 50;

const filtersSchema = z
  .object({
    statuses: z
      .array(enquiryStatusSchema)
      .max(6, "At most 6 statuses may be filtered on.")
      .optional(),
    offeringId: z.string().uuid("Offering ID must be a valid UUID.").optional(),
    createdAfter: isoDateString.optional(),
    createdBefore: isoDateString.optional(),
  })
  .refine(
    (f) => {
      if (f.createdAfter && f.createdBefore) {
        return f.createdBefore >= f.createdAfter;
      }
      return true;
    },
    {
      message: "createdBefore must be on or after createdAfter.",
      path: ["createdBefore"],
    }
  );

const paginationSchema = z.object({
  cursor: z.string().max(2000).optional().nullable(),
  limit: z
    .number()
    .int("Limit must be an integer.")
    .min(1, "Limit must be at least 1.")
    .max(MAX_LIMIT, `Limit cannot exceed ${MAX_LIMIT}.`)
    .default(DEFAULT_LIMIT),
});

const listQueryBaseSchema = z.object({
  filters: filtersSchema.default({}),
  pagination: paginationSchema.default({ limit: DEFAULT_LIMIT, cursor: null }),
});

export const enquiryListQuerySchema = withForbiddenKeyCheck(listQueryBaseSchema);

// =============================================================================
// 6. EXPORTED VALIDATION FUNCTIONS
// =============================================================================

export interface ValidationIssue {
  readonly path: string;
  readonly message: string;
}

function toIssues(error: z.ZodError): readonly ValidationIssue[] {
  return error.issues.map((issue) => ({
    path: issue.path.join("."),
    message: issue.message,
  }));
}

export function validateCreateServiceEnquiry(
  input: unknown
):
  | { ok: true; data: CreateServiceEnquiryInput }
  | { ok: false; issues: readonly ValidationIssue[] } {
  const result = createServiceEnquirySchema.safeParse(input);
  if (result.success) {
    return { ok: true, data: result.data as CreateServiceEnquiryInput };
  }
  return { ok: false, issues: toIssues(result.error) };
}

export function validateUpdateServiceEnquiry(
  input: unknown
):
  | { ok: true; data: UpdateServiceEnquiryInput }
  | { ok: false; issues: readonly ValidationIssue[] } {
  const result = updateServiceEnquirySchema.safeParse(input);
  if (result.success) {
    return { ok: true, data: result.data as UpdateServiceEnquiryInput };
  }
  return { ok: false, issues: toIssues(result.error) };
}

export function validateEnquiryAction(
  input: unknown
):
  | { ok: true; data: EnquiryActionInput }
  | { ok: false; issues: readonly ValidationIssue[] } {
  const result = enquiryActionSchema.safeParse(input);
  if (result.success) {
    return { ok: true, data: result.data as EnquiryActionInput };
  }
  return { ok: false, issues: toIssues(result.error) };
}

export function validateCreateServiceEnquiryNote(
  input: unknown
):
  | { ok: true; data: CreateServiceEnquiryNoteInput }
  | { ok: false; issues: readonly ValidationIssue[] } {
  const result = serviceEnquiryNoteSchema.safeParse(input);
  if (result.success) {
    return { ok: true, data: result.data as CreateServiceEnquiryNoteInput };
  }
  return { ok: false, issues: toIssues(result.error) };
}

export function validateCustomerCancelEnquiry(
  input: unknown
):
  | { ok: true; data: CustomerCancelEnquiryInput }
  | { ok: false; issues: readonly ValidationIssue[] } {
  const result = customerCancelEnquirySchema.safeParse(input);
  if (result.success) {
    return { ok: true, data: result.data as CustomerCancelEnquiryInput };
  }
  return { ok: false, issues: toIssues(result.error) };
}

export function validateEnquiryListQuery(
  input: unknown
):
  | { ok: true; data: EnquiryListQuery }
  | { ok: false; issues: readonly ValidationIssue[] } {
  const result = enquiryListQuerySchema.safeParse(input);
  if (result.success) {
    return { ok: true, data: result.data as EnquiryListQuery };
  }
  return { ok: false, issues: toIssues(result.error) };
}

// =============================================================================
// 7. TRANSITION VALIDATORS
// =============================================================================
// These validate STATE transitions. They are separate from the shape
// validators because they require the CURRENT status as input — which
// comes from the service layer's DB read, not from the client.

/**
 * Map a customer action → the resulting status.
 *
 * Customers cannot set status directly — they trigger an action. This
 * helper resolves the target status from the action.
 */
export type CustomerAction = "cancel" | "close";

export type ProfessionalAction = "open" | "respond" | "convert" | "close";

export function customerActionToStatus(action: CustomerAction): EnquiryStatus {
  switch (action) {
    case "cancel": return "cancelled";
    case "close": return "closed";
    default: {
      const _exhaustive: never = action;
      void _exhaustive;
      throw new Error("Unreachable");
    }
  }
}

export function professionalActionToStatus(action: ProfessionalAction): EnquiryStatus {
  switch (action) {
    case "open": return "open";
    case "respond": return "responded";
    case "convert": return "converted";
    case "close": return "closed";
    default: {
      const _exhaustive: never = action;
      void _exhaustive;
      throw new Error("Unreachable");
    }
  }
}

/**
 * Validate a customer action against the current status.
 * Returns `{ ok: true }` if legal, `{ ok: false, message }` otherwise.
 *
 * The service layer is expected to call this AFTER loading the current
 * enquiry — it must never trust the client-supplied "current status".
 */
export function validateCustomerTransition(
  currentStatus: EnquiryStatus,
  action: CustomerAction
):
  | { ok: true; nextStatus: EnquiryStatus }
  | { ok: false; message: string } {
  const next = customerActionToStatus(action);
  if (!isLegalCustomerTransition(currentStatus, next)) {
    return {
      ok: false,
      message: `A customer cannot perform "${action}" on an enquiry in "${currentStatus}" state.`,
    };
  }
  return { ok: true, nextStatus: next };
}

/**
 * Validate a professional action against the current status.
 * Returns `{ ok: true, nextStatus }` if legal, `{ ok: false, message }`
 * otherwise.
 */
export function validateProfessionalTransition(
  currentStatus: EnquiryStatus,
  action: ProfessionalAction
):
  | { ok: true; nextStatus: EnquiryStatus }
  | { ok: false; message: string } {
  const next = professionalActionToStatus(action);
  if (!isLegalProfessionalTransition(currentStatus, next)) {
    return {
      ok: false,
      message: `A professional cannot perform "${action}" on an enquiry in "${currentStatus}" state.`,
    };
  }
  return { ok: true, nextStatus: next };
}