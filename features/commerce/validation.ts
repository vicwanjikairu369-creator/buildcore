import { z } from "zod";

export interface CommerceValidationIssue {
  readonly path: string;
  readonly message: string;
}

function result<T>(schema: z.ZodType<T>, input: unknown): { ok: true; data: T } | { ok: false; issues: readonly CommerceValidationIssue[] } {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      issues: parsed.error.issues.map((issue) => ({
        path: issue.path.join("."),
        message: issue.message,
      })),
    };
  }
  return { ok: true, data: parsed.data };
}

export const supplierProfileSchema = z.object({
  companyName: z.string().trim().min(2).max(200),
  description: z.string().trim().max(5000).optional(),
  country: z.string().trim().length(2).optional(),
  city: z.string().trim().max(120).optional(),
}).strict();

export const cartItemSchema = z.object({
  productId: z.string().uuid(),
  quantity: z.number().int().positive().max(10000),
}).strict();

export const checkoutSchema = z.object({
  currency: z.string().trim().length(3).regex(/^[A-Za-z]{3}$/),
  idempotencyKey: z.string().trim().min(1).max(100).optional(),
}).strict();

export const viewingRequestSchema = z.object({
  propertyId: z.string().uuid(),
  requestedAt: z.string().datetime({ offset: true }),
  message: z.string().trim().max(3000).optional(),
  idempotencyKey: z.string().trim().min(1).max(100).optional(),
}).strict();

export const viewingActionSchema = z.object({
  action: z.enum(["confirm", "decline", "reschedule", "complete", "cancel"]),
  requestedAt: z.string().datetime({ offset: true }).optional(),
}).strict().superRefine((value, ctx) => {
  if (value.action === "reschedule" && !value.requestedAt) {
    ctx.addIssue({ code: "custom", path: ["requestedAt"], message: "A new requested time is required." });
  }
});

export const stockAdjustmentSchema = z.object({
  productId: z.string().uuid(),
  stockQuantity: z.number().int().nonnegative().max(1000000),
  stockStatus: z.enum(["in-stock", "limited", "out-of-stock", "unknown"]).optional(),
}).strict();

export function validateSupplierProfile(input: unknown) {
  return result(supplierProfileSchema, input);
}

export function validateCartItem(input: unknown) {
  return result(cartItemSchema, input);
}

export function validateCheckout(input: unknown) {
  return result(checkoutSchema, input);
}

export function validateViewingRequest(input: unknown) {
  return result(viewingRequestSchema, input);
}

export function validateViewingAction(input: unknown) {
  return result(viewingActionSchema, input);
}

export function validateStockAdjustment(input: unknown) {
  return result(stockAdjustmentSchema, input);
}
