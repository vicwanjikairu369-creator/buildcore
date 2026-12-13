import { z } from "zod";
import type { CreateCrmQuotationInput } from "./types";

export interface CrmValidationResult<T> {
  readonly ok: boolean;
  readonly data?: T;
  readonly issues?: readonly { path: string; message: string }[];
}

export function validateCreateCrmQuotation(input: unknown): CrmValidationResult<CreateCrmQuotationInput> {
  const schema = z.object({
    enquiryId: z.string().uuid(),
    currency: z.string().trim().transform((value) => value.toUpperCase()).refine((value) => /^[A-Z]{3}$/.test(value), "Currency must be a 3-letter code."),
    validityDate: z.string().date(),
    terms: z.string().trim().max(10000).optional(),
    discountMinor: z.number().int().nonnegative().optional(),
    taxMinor: z.number().int().nonnegative().optional(),
    items: z.array(z.object({
      description: z.string().trim().min(1).max(1000),
      quantity: z.number().positive().finite(),
      unit: z.string().trim().min(1).max(40),
      unitPriceMinor: z.number().int().nonnegative(),
    }).strict()).min(1).max(100),
  }).strict();
  const result = schema.safeParse(input);
  if (!result.success) {
    return { ok: false, issues: result.error.issues.map((issue) => ({ path: issue.path.join("."), message: issue.message })) };
  }
  return { ok: true, data: result.data };
}

export function calculateCrmQuotationTotals(
  items: readonly { quantity: number; unitPriceMinor: number }[],
  discountMinor = 0,
  taxMinor = 0
): { subtotalMinor: number; discountMinor: number; taxMinor: number; totalMinor: number } {
  let subtotalMinor = 0;
  for (const item of items) {
    const line = Math.round(item.quantity * item.unitPriceMinor);
    if (!Number.isSafeInteger(line) || line < 0) {
      throw new RangeError("Quotation line total is invalid.");
    }
    subtotalMinor += line;
  }
  if (!Number.isSafeInteger(subtotalMinor) || subtotalMinor > Number.MAX_SAFE_INTEGER) {
    throw new RangeError("Quotation subtotal is invalid.");
  }
  if (!Number.isSafeInteger(discountMinor) || discountMinor < 0 || !Number.isSafeInteger(taxMinor) || taxMinor < 0) {
    throw new RangeError("Quotation adjustments are invalid.");
  }
  if (discountMinor > subtotalMinor) {
    throw new RangeError("Discount cannot exceed the subtotal.");
  }
  const totalMinor = subtotalMinor - discountMinor + taxMinor;
  if (!Number.isSafeInteger(totalMinor) || totalMinor < 0) {
    throw new RangeError("Quotation total is invalid.");
  }
  return { subtotalMinor, discountMinor, taxMinor, totalMinor };
}

export interface CrmEnquiryUpdateInput {
  readonly status?: "new" | "contacted" | "qualified" | "quotation_requested" | "quotation_sent" | "accepted" | "in_progress" | "completed" | "rejected" | "cancelled";
  readonly priority?: "low" | "medium" | "high" | "urgent";
  readonly assignedTeamMemberUserId?: string | null;
  readonly followUpAt?: string | null;
  readonly division?: "engineering" | "construction" | "supply" | "properties" | "legal" | "digital" | "academy" | "engiconnect" | "marketplace" | "projectos";
}

export function validateCrmEnquiryUpdate(input: unknown): CrmValidationResult<CrmEnquiryUpdateInput> {
  const schema = z.object({
    status: z.enum(["new","contacted","qualified","quotation_requested","quotation_sent","accepted","in_progress","completed","rejected","cancelled"]).optional(),
    priority: z.enum(["low","medium","high","urgent"]).optional(),
    assignedTeamMemberUserId: z.string().uuid().nullable().optional(),
    followUpAt: z.string().datetime({ offset: true }).nullable().optional(),
    division: z.enum(["engineering","construction","supply","properties","legal","digital","academy","engiconnect","marketplace","projectos"]).optional(),
  }).strict().refine((value) => Object.keys(value).length > 0, "Provide at least one CRM field.");
  const result = schema.safeParse(input);
  if (!result.success) {
    return { ok: false, issues: result.error.issues.map((issue) => ({ path: issue.path.join("."), message: issue.message })) };
  }
  return { ok: true, data: result.data };
}

export interface CreateCrmBookingInput {
  readonly providerUserId: string;
  readonly enquiryId?: string;
  readonly quotationId?: string;
  readonly bookingType: "consultation" | "site_visit" | "property_viewing" | "training" | "other";
  readonly title: string;
  readonly description?: string;
  readonly startsAt: string;
  readonly endsAt: string;
  readonly timezone: string;
  readonly customerNotes?: string;
  readonly idempotencyKey?: string;
}

export function validateCreateCrmBooking(input: unknown): CrmValidationResult<CreateCrmBookingInput> {
  const schema = z.object({
    providerUserId: z.string().uuid(),
    enquiryId: z.string().uuid().optional(),
    quotationId: z.string().uuid().optional(),
    bookingType: z.enum(["consultation","site_visit","property_viewing","training","other"]),
    title: z.string().trim().min(1).max(200),
    description: z.string().trim().max(5000).optional(),
    startsAt: z.string().datetime({ offset: true }),
    endsAt: z.string().datetime({ offset: true }),
    timezone: z.string().trim().min(1).max(100),
    customerNotes: z.string().trim().max(3000).optional(),
    idempotencyKey: z.string().trim().min(1).max(100).optional(),
  }).strict().superRefine((value, ctx) => {
    if (new Date(value.endsAt).getTime() <= new Date(value.startsAt).getTime()) {
      ctx.addIssue({ code: "custom", path: ["endsAt"], message: "Booking end must be after its start." });
    }
  });
  const result = schema.safeParse(input);
  if (!result.success) {
    return { ok: false, issues: result.error.issues.map((issue) => ({ path: issue.path.join("."), message: issue.message })) };
  }
  return { ok: true, data: result.data };
}

export interface UpdateCrmBookingInput {
  readonly action: "confirm" | "reject" | "reschedule" | "complete" | "cancel";
  readonly startsAt?: string;
  readonly endsAt?: string;
  readonly timezone?: string;
  readonly providerNotes?: string;
}

export function validateUpdateCrmBooking(input: unknown): CrmValidationResult<UpdateCrmBookingInput> {
  const schema = z.object({
    action: z.enum(["confirm","reject","reschedule","complete","cancel"]),
    startsAt: z.string().datetime({ offset: true }).optional(),
    endsAt: z.string().datetime({ offset: true }).optional(),
    timezone: z.string().trim().min(1).max(100).optional(),
    providerNotes: z.string().trim().max(3000).optional(),
  }).strict().superRefine((value, ctx) => {
    if (value.action === "reschedule" && (!value.startsAt || !value.endsAt)) {
      ctx.addIssue({ code: "custom", path: ["startsAt"], message: "Rescheduling requires start and end times." });
    }
    if (value.startsAt && value.endsAt && new Date(value.endsAt).getTime() <= new Date(value.startsAt).getTime()) {
      ctx.addIssue({ code: "custom", path: ["endsAt"], message: "Booking end must be after its start." });
    }
  });
  const result = schema.safeParse(input);
  if (!result.success) {
    return { ok: false, issues: result.error.issues.map((issue) => ({ path: issue.path.join("."), message: issue.message })) };
  }
  return { ok: true, data: result.data };
}

export interface CreateCrmServiceOrderInput {
  readonly providerUserId: string;
  readonly customerUserId: string;
  readonly enquiryId?: string;
  readonly quotationId?: string;
  readonly serviceCategory: string;
  readonly description: string;
  readonly currency: string;
  readonly agreedTotalMinor: number;
  readonly scheduledStartsAt?: string;
  readonly scheduledEndsAt?: string;
  readonly timezone?: string;
  readonly assignedUserId?: string;
  readonly idempotencyKey?: string;
}

export function validateCreateCrmServiceOrder(input: unknown): CrmValidationResult<CreateCrmServiceOrderInput> {
  const schema = z.object({
    providerUserId: z.string().uuid(),
    customerUserId: z.string().uuid(),
    enquiryId: z.string().uuid().optional(),
    quotationId: z.string().uuid().optional(),
    serviceCategory: z.string().trim().min(1).max(64),
    description: z.string().trim().min(1).max(5000),
    currency: z.string().trim().transform((value) => value.toUpperCase()).refine((value) => /^[A-Z]{3}$/.test(value)),
    agreedTotalMinor: z.number().int().nonnegative(),
    scheduledStartsAt: z.string().datetime({ offset: true }).optional(),
    scheduledEndsAt: z.string().datetime({ offset: true }).optional(),
    timezone: z.string().trim().min(1).max(100).optional(),
    assignedUserId: z.string().uuid().optional(),
    idempotencyKey: z.string().trim().min(1).max(100).optional(),
  }).strict();
  const result = schema.safeParse(input);
  if (!result.success) {
    return { ok: false, issues: result.error.issues.map((issue) => ({ path: issue.path.join("."), message: issue.message })) };
  }
  return { ok: true, data: result.data };
}

export interface UpdateCrmServiceOrderInput {
  readonly status: "confirmed" | "scheduled" | "in_progress" | "awaiting_customer_approval" | "completed" | "cancelled" | "disputed";
  readonly scheduledStartsAt?: string | null;
  readonly scheduledEndsAt?: string | null;
  readonly timezone?: string;
  readonly assignedUserId?: string | null;
}

export function validateUpdateCrmServiceOrder(input: unknown): CrmValidationResult<UpdateCrmServiceOrderInput> {
  const schema = z.object({
    status: z.enum(["confirmed","scheduled","in_progress","awaiting_customer_approval","completed","cancelled","disputed"]),
    scheduledStartsAt: z.string().datetime({ offset: true }).nullable().optional(),
    scheduledEndsAt: z.string().datetime({ offset: true }).nullable().optional(),
    timezone: z.string().trim().min(1).max(100).optional(),
    assignedUserId: z.string().uuid().nullable().optional(),
  }).strict();
  const result = schema.safeParse(input);
  if (!result.success) {
    return { ok: false, issues: result.error.issues.map((issue) => ({ path: issue.path.join("."), message: issue.message })) };
  }
  return { ok: true, data: result.data };
}

export function bookingRangesConflict(
  existingStartsAt: string,
  existingEndsAt: string,
  requestedStartsAt: string,
  requestedEndsAt: string
): boolean {
  return new Date(existingStartsAt).getTime() < new Date(requestedEndsAt).getTime()
    && new Date(requestedStartsAt).getTime() < new Date(existingEndsAt).getTime();
}
