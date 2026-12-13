import { z } from "zod";

export interface PaymentValidationResult<T> {
  readonly ok: boolean;
  readonly data?: T;
  readonly issues?: readonly { path: string; message: string }[];
}

export function calculateFinancialTotals(
  items: readonly { quantity: number; unitPriceMinor: number }[],
  discountMinor = 0,
  taxMinor = 0
): { subtotalMinor: number; discountMinor: number; taxMinor: number; totalMinor: number } {
  let subtotalMinor = 0;
  for (const item of items) {
    const line = Math.round(item.quantity * item.unitPriceMinor);
    if (!Number.isSafeInteger(line) || line < 0) throw new RangeError("Invalid invoice line total.");
    subtotalMinor += line;
  }
  if (!Number.isSafeInteger(subtotalMinor) || subtotalMinor < 0) throw new RangeError("Invalid invoice subtotal.");
  if (!Number.isSafeInteger(discountMinor) || discountMinor < 0 || !Number.isSafeInteger(taxMinor) || taxMinor < 0) {
    throw new RangeError("Invalid invoice adjustments.");
  }
  if (discountMinor > subtotalMinor) throw new RangeError("Discount cannot exceed subtotal.");
  const totalMinor = subtotalMinor - discountMinor + taxMinor;
  if (!Number.isSafeInteger(totalMinor) || totalMinor < 0) throw new RangeError("Invalid invoice total.");
  return { subtotalMinor, discountMinor, taxMinor, totalMinor };
}

export interface CreateFinancialInvoiceInput {
  readonly customerUserId: string;
  readonly providerUserId: string;
  readonly quotationId?: string;
  readonly serviceOrderId?: string;
  readonly currency: string;
  readonly discountMinor?: number;
  readonly taxMinor?: number;
  readonly dueAt?: string;
  readonly paymentTerms?: string;
  readonly idempotencyKey?: string;
  readonly items: readonly {
    readonly description: string;
    readonly quantity: number;
    readonly unit: string;
    readonly unitPriceMinor: number;
  }[];
}

export function validateCreateFinancialInvoice(input: unknown): PaymentValidationResult<CreateFinancialInvoiceInput> {
  const schema = z.object({
    customerUserId: z.string().uuid(),
    providerUserId: z.string().uuid(),
    quotationId: z.string().uuid().optional(),
    serviceOrderId: z.string().uuid().optional(),
    currency: z.string().trim().transform((value) => value.toUpperCase()).refine((value) => /^[A-Z]{3}$/.test(value)),
    discountMinor: z.number().int().nonnegative().optional(),
    taxMinor: z.number().int().nonnegative().optional(),
    dueAt: z.string().datetime({ offset: true }).optional(),
    paymentTerms: z.string().trim().max(10000).optional(),
    idempotencyKey: z.string().trim().min(1).max(100).optional(),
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

export interface InitiatePaymentInput {
  readonly invoiceId: string;
  readonly amountMinor: number;
  readonly phoneNumber: string;
  readonly idempotencyKey: string;
  readonly providerCode?: "mpesa_daraja";
}

export function validateInitiatePayment(input: unknown): PaymentValidationResult<InitiatePaymentInput> {
  const schema = z.object({
    invoiceId: z.string().uuid(),
    amountMinor: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
    phoneNumber: z.string().trim().regex(/^(?:254)\d{9}$|^(?:0)\d{9}$/, "Use a Kenyan M-Pesa phone number."),
    idempotencyKey: z.string().trim().min(1).max(100),
    providerCode: z.literal("mpesa_daraja").optional(),
  }).strict();
  const result = schema.safeParse(input);
  if (!result.success) {
    return { ok: false, issues: result.error.issues.map((issue) => ({ path: issue.path.join("."), message: issue.message })) };
  }
  return { ok: true, data: result.data };
}

export function normalizeKenyanPhone(value: string): string {
  const digits = value.replace(/\D/g, "");
  return digits.startsWith("0") ? `254${digits.slice(1)}` : digits;
}

export interface CreateRefundInput {
  readonly transactionId: string;
  readonly amountMinor: number;
  readonly reason: string;
  readonly evidence?: readonly string[];
}

export function validateCreateRefund(input: unknown): PaymentValidationResult<CreateRefundInput> {
  const schema = z.object({
    transactionId: z.string().uuid(),
    amountMinor: z.number().int().positive(),
    reason: z.string().trim().min(1).max(3000),
    evidence: z.array(z.string().url()).max(20).optional(),
  }).strict();
  const result = schema.safeParse(input);
  if (!result.success) {
    return { ok: false, issues: result.error.issues.map((issue) => ({ path: issue.path.join("."), message: issue.message })) };
  }
  return { ok: true, data: result.data };
}
