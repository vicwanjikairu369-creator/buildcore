import "server-only";

import { createClient as createSupabaseAdminClient } from "@supabase/supabase-js";
import { createServerClient } from "@/lib/supabase/server";
import {
  calculateFinancialTotals,
  normalizeKenyanPhone,
  validateCreateFinancialInvoice,
  validateCreateRefund,
  validateInitiatePayment,
} from "./validation";
import { DarajaPaymentProvider, type PaymentProviderAdapter } from "./provider";
import type {
  FinancialInvoice,
  FinancialInvoiceItem,
  FinancialPaymentAttempt,
  FinancialRefund,
} from "./types";

export type PaymentErrorCode =
  | "unauthenticated"
  | "forbidden"
  | "not-found"
  | "invalid-data"
  | "illegal-transition"
  | "database-error"
  | "provider-error";

export interface PaymentError {
  readonly ok: false;
  readonly code: PaymentErrorCode;
  readonly message: string;
  readonly issues?: readonly { path: string; message: string }[];
}

export type PaymentResult<T> =
  | { readonly ok: true; readonly data: T }
  | PaymentError;

function error(code: PaymentErrorCode, message: string, issues?: readonly { path: string; message: string }[]): PaymentError {
  return { ok: false, code, message, issues };
}

async function getUser(supabase: Awaited<ReturnType<typeof createServerClient>>) {
  const { data, error: authError } = await supabase.auth.getUser();
  if (authError || !data.user) return null;
  return data.user.id;
}

async function isAdministrator(supabase: Awaited<ReturnType<typeof createServerClient>>, userId: string): Promise<boolean> {
  const { data } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", userId)
    .eq("role", "administrator")
    .limit(1);
  return Boolean(data?.length);
}

function mapInvoice(row: Record<string, unknown>, items: readonly Record<string, unknown>[] = []): FinancialInvoice {
  return {
    id: String(row.id),
    invoiceNumber: String(row.invoice_number),
    customerUserId: String(row.customer_user_id),
    providerUserId: String(row.provider_user_id),
    quotationId: row.quotation_id == null ? undefined : String(row.quotation_id),
    serviceOrderId: row.service_order_id == null ? undefined : String(row.service_order_id),
    currency: String(row.currency),
    subtotalMinor: Number(row.subtotal_minor),
    discountMinor: Number(row.discount_minor),
    taxMinor: Number(row.tax_minor),
    totalMinor: Number(row.total_minor),
    paidMinor: Number(row.paid_minor),
    balanceMinor: Number(row.balance_minor),
    status: row.status as FinancialInvoice["status"],
    dueAt: row.due_at == null ? undefined : String(row.due_at),
    issuedAt: String(row.issued_at),
    paymentTerms: row.payment_terms == null ? undefined : String(row.payment_terms),
    items: items.map((item, index): FinancialInvoiceItem => ({
      id: String(item.id),
      description: String(item.description),
      quantity: Number(item.quantity),
      unit: String(item.unit),
      unitPriceMinor: Number(item.unit_price_minor),
      lineTotalMinor: Number(item.line_total_minor),
      sortOrder: Number(item.sort_order ?? index),
    })),
  };
}

function mapAttempt(row: Record<string, unknown>): FinancialPaymentAttempt {
  return {
    id: String(row.id),
    invoiceId: String(row.invoice_id),
    customerUserId: String(row.customer_user_id),
    providerUserId: String(row.provider_user_id),
    providerCode: "mpesa_daraja",
    providerAttemptReference: row.provider_attempt_reference == null ? undefined : String(row.provider_attempt_reference),
    merchantRequestId: row.merchant_request_id == null ? undefined : String(row.merchant_request_id),
    checkoutRequestId: row.checkout_request_id == null ? undefined : String(row.checkout_request_id),
    receiptReference: row.receipt_reference == null ? undefined : String(row.receipt_reference),
    amountMinor: Number(row.amount_minor),
    currency: String(row.currency),
    status: row.status as FinancialPaymentAttempt["status"],
    requestedAt: String(row.requested_at),
    confirmedAt: row.confirmed_at == null ? undefined : String(row.confirmed_at),
    failedAt: row.failed_at == null ? undefined : String(row.failed_at),
    timedOutAt: row.timed_out_at == null ? undefined : String(row.timed_out_at),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export async function createFinancialInvoice(input: unknown): Promise<PaymentResult<FinancialInvoice>> {
  const supabase = await createServerClient();
  const userId = await getUser(supabase);
  if (!userId) return error("unauthenticated", "You must be logged in.");
  const validation = validateCreateFinancialInvoice(input);
  if (!validation.ok) return error("invalid-data", "Please correct the invoice.", validation.issues);
  const data = validation.data!;
  if (data.providerUserId !== userId && !(await isAdministrator(supabase, userId))) {
    return error("forbidden", "Only the provider or administrator can issue an invoice.");
  }
  let totals;
  try {
    totals = calculateFinancialTotals(data.items, data.discountMinor ?? 0, data.taxMinor ?? 0);
  } catch (calculationError) {
    return error("invalid-data", calculationError instanceof Error ? calculationError.message : "Invalid invoice totals.");
  }
  if (data.idempotencyKey) {
    const { data: existing } = await supabase
      .from("financial_invoices")
      .select("*")
      .eq("customer_user_id", data.customerUserId)
      .eq("idempotency_key", data.idempotencyKey)
      .maybeSingle();
    if (existing) {
      const { data: items } = await supabase
        .from("financial_invoice_items")
        .select("*")
        .eq("invoice_id", existing.id)
        .order("sort_order");
      return { ok: true, data: mapInvoice(existing, items ?? []) };
    }
  }
  const invoiceNumber = `INV-${crypto.randomUUID().replace(/-/g, "").slice(0, 10).toUpperCase()}`;
  const { data: inserted, error: insertError } = await supabase
    .from("financial_invoices")
    .insert({
      invoice_number: invoiceNumber,
      customer_user_id: data.customerUserId,
      provider_user_id: data.providerUserId,
      quotation_id: data.quotationId ?? null,
      service_order_id: data.serviceOrderId ?? null,
      currency: data.currency,
      subtotal_minor: totals.subtotalMinor,
      discount_minor: totals.discountMinor,
      tax_minor: totals.taxMinor,
      total_minor: totals.totalMinor,
      paid_minor: 0,
      balance_minor: totals.totalMinor,
      status: "unpaid",
      due_at: data.dueAt ?? null,
      payment_terms: data.paymentTerms ?? null,
      idempotency_key: data.idempotencyKey ?? null,
    })
    .select("*")
    .single();
  if (insertError || !inserted) return error("database-error", "Could not create the invoice.");
  const itemRows = data.items.map((item, index) => ({
    invoice_id: inserted.id,
    description: item.description,
    quantity: item.quantity,
    unit: item.unit,
    unit_price_minor: item.unitPriceMinor,
    line_total_minor: Math.round(item.quantity * item.unitPriceMinor),
    sort_order: index,
  }));
  const { error: itemsError } = await supabase.from("financial_invoice_items").insert(itemRows);
  if (itemsError) {
    await supabase.from("financial_invoices").delete().eq("id", inserted.id);
    return error("database-error", "Could not save invoice items.");
  }
  await supabase.from("financial_audit_events").insert({
    actor_user_id: userId,
    subject_type: "financial_invoice",
    subject_id: inserted.id,
    event_type: "financial.invoice.issued",
    summary: `Invoice ${invoiceNumber} issued`,
    metadata: { currency: data.currency, totalMinor: totals.totalMinor },
  });
  return {
    ok: true,
    data: mapInvoice(inserted, itemRows.map((item, index) => ({ id: `new-${index}`, ...item }))),
  };
}

export async function listFinancialInvoices(): Promise<PaymentResult<readonly FinancialInvoice[]>> {
  const supabase = await createServerClient();
  const userId = await getUser(supabase);
  if (!userId) return error("unauthenticated", "You must be logged in.");
  const admin = await isAdministrator(supabase, userId);
  let query = supabase.from("financial_invoices").select("*").order("issued_at", { ascending: false }).limit(100);
  if (!admin) query = query.or(`customer_user_id.eq.${userId},provider_user_id.eq.${userId}`);
  const { data, error: queryError } = await query;
  if (queryError) return error("database-error", "Could not load invoices.");
  const result: FinancialInvoice[] = [];
  for (const invoice of data ?? []) {
    const { data: items } = await supabase
      .from("financial_invoice_items")
      .select("*")
      .eq("invoice_id", invoice.id)
      .order("sort_order");
    result.push(mapInvoice(invoice, items ?? []));
  }
  return { ok: true, data: result };
}

export async function initiateMpesaPayment(
  input: unknown,
  provider: PaymentProviderAdapter = new DarajaPaymentProvider()
): Promise<PaymentResult<FinancialPaymentAttempt>> {
  const supabase = await createServerClient();
  const userId = await getUser(supabase);
  if (!userId) return error("unauthenticated", "You must be logged in.");
  const validation = validateInitiatePayment(input);
  if (!validation.ok) return error("invalid-data", "Please correct the payment request.", validation.issues);
  const data = validation.data!;
  if (data.idempotencyKey) {
    const { data: existing } = await supabase
      .from("financial_payment_attempts")
      .select("*")
      .eq("customer_user_id", userId)
      .eq("idempotency_key", data.idempotencyKey)
      .maybeSingle();
    if (existing) return { ok: true, data: mapAttempt(existing) };
  }
  const { data: invoice } = await supabase
    .from("financial_invoices")
    .select("*")
    .eq("id", data.invoiceId)
    .maybeSingle();
  if (!invoice) return error("not-found", "Invoice not found.");
  if (String(invoice.customer_user_id) !== userId) return error("forbidden", "Only the invoice customer can initiate payment.");
  if (!["unpaid", "partially_paid", "overdue"].includes(String(invoice.status))) {
    return error("illegal-transition", "This invoice cannot accept a payment.");
  }
  if (data.amountMinor > Number(invoice.balance_minor)) {
    return error("invalid-data", "Payment amount cannot exceed the invoice balance.");
  }
  const providerAttemptReference = `PAY-${crypto.randomUUID().replace(/-/g, "").slice(0, 12).toUpperCase()}`;
  const { data: inserted, error: insertError } = await supabase
    .from("financial_payment_attempts")
    .insert({
      invoice_id: data.invoiceId,
      customer_user_id: userId,
      provider_user_id: invoice.provider_user_id,
      provider_code: "mpesa_daraja",
      provider_attempt_reference: providerAttemptReference,
      amount_minor: data.amountMinor,
      currency: invoice.currency,
      status: "initiation_pending",
      idempotency_key: data.idempotencyKey,
    })
    .select("*")
    .single();
  if (insertError || !inserted) return error("database-error", "Could not create the payment attempt.");
  try {
    const providerResult = await provider.initiateStkPush({
      invoiceId: data.invoiceId,
      attemptId: inserted.id,
      amountMinor: data.amountMinor,
      phoneNumber: normalizeKenyanPhone(data.phoneNumber),
      accountReference: String(invoice.invoice_number).slice(0, 12),
      transactionDescription: "BuildCore invoice",
    });
    const { data: updated, error: updateError } = await supabase
      .from("financial_payment_attempts")
      .update({
        merchant_request_id: providerResult.merchantRequestId,
        checkout_request_id: providerResult.checkoutRequestId,
        provider_attempt_reference: providerResult.checkoutRequestId,
        status: "customer_action_pending",
        provider_payload: providerResult.raw,
      })
      .eq("id", inserted.id)
      .select("*")
      .single();
    if (updateError || !updated) return error("database-error", "Provider initiated but the attempt could not be updated.");
    return { ok: true, data: mapAttempt(updated) };
  } catch (providerError) {
    await supabase
      .from("financial_payment_attempts")
      .update({ status: "failed", failed_at: new Date().toISOString() })
      .eq("id", inserted.id);
    return error("provider-error", providerError instanceof Error ? providerError.message : "Payment provider initiation failed.");
  }
}

function createFinancialAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secretKey = process.env.SUPABASE_SECRET_KEY;
  if (!url || !secretKey) throw new Error("Server-only Supabase credentials are not configured.");
  return createSupabaseAdminClient(url, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export async function processMpesaCallback(
  callback: unknown,
  provider: PaymentProviderAdapter = new DarajaPaymentProvider()
): Promise<
  | { ok: true; duplicate: boolean }
  | { ok: false; reason: "invalid-callback" | "unmatched" | "config-error" }
> {
  const validated = provider.validateCallback(callback);
  if (!validated.ok) return { ok: false, reason: "invalid-callback" };
  let admin;
  try {
    admin = createFinancialAdminClient();
  } catch {
    return { ok: false, reason: "config-error" };
  }
  const { data: attempt } = await admin
    .from("financial_payment_attempts")
    .select("*")
    .eq("checkout_request_id", validated.checkoutRequestId)
    .maybeSingle();
  if (!attempt) {
    await admin.from("financial_audit_events").insert({
      subject_type: "financial_payment_callback",
      event_type: "financial.callback.unmatched",
      summary: "An unmatched M-Pesa callback was received",
      metadata: { checkoutRequestId: validated.checkoutRequestId, resultCode: validated.resultCode },
    });
    return { ok: false, reason: "unmatched" };
  }
  if (attempt.status === "successful") return { ok: true, duplicate: true };
  const now = new Date().toISOString();
  if (validated.resultCode === 0) {
    if (!validated.receiptReference) {
      await admin.from("financial_audit_events").insert({
        subject_type: "financial_payment_attempt",
        subject_id: attempt.id,
        event_type: "financial.callback.invalid_success",
        summary: "A successful M-Pesa callback did not include a receipt reference",
        metadata: { checkoutRequestId: validated.checkoutRequestId },
      });
      return { ok: false, reason: "invalid-callback" };
    }
    const query = await provider.queryTransaction(validated.checkoutRequestId);
    if (query.status !== "successful") {
      await admin
        .from("financial_payment_attempts")
        .update({ status: "provider_confirmation_pending", callback_payload: callback, updated_at: now })
        .eq("id", attempt.id);
      return { ok: true, duplicate: false };
    }
    const { data: updatedAttempt, error: updateError } = await admin
      .from("financial_payment_attempts")
      .update({
        status: "successful",
        receipt_reference: validated.receiptReference,
        callback_payload: callback,
        confirmed_at: now,
        updated_at: now,
      })
      .eq("id", attempt.id)
      .select("*")
      .single();
    if (updateError || !updatedAttempt) return { ok: false, reason: "invalid-callback" };

    const transactionReference = `MPESA-${validated.receiptReference}`;
    const { data: existingTransaction } = await admin
      .from("financial_transactions")
      .select("id")
      .eq("reference", transactionReference)
      .maybeSingle();
    let transactionId: string;
    if (existingTransaction) {
      transactionId = String(existingTransaction.id);
    } else {
      const { data: transaction, error: transactionError } = await admin
        .from("financial_transactions")
        .insert({
          invoice_id: attempt.invoice_id,
          attempt_id: attempt.id,
          customer_user_id: attempt.customer_user_id,
          provider_user_id: attempt.provider_user_id,
          transaction_type: "payment",
          entry_type: "credit",
          amount_minor: attempt.amount_minor,
          currency: attempt.currency,
          status: "confirmed",
          reference: transactionReference,
          metadata: { provider: "mpesa_daraja", checkoutRequestId: validated.checkoutRequestId },
        })
        .select("id")
        .single();
      if (transactionError || !transaction) return { ok: false, reason: "invalid-callback" };
      transactionId = String(transaction.id);
    }
    await admin
      .from("financial_receipts")
      .upsert({
        invoice_id: attempt.invoice_id,
        attempt_id: attempt.id,
        transaction_id: transactionId,
        receipt_number: `RCT-${validated.receiptReference}`,
        amount_minor: attempt.amount_minor,
        currency: attempt.currency,
      }, { onConflict: "receipt_number" });
    await admin.from("financial_audit_events").insert({
      subject_type: "financial_payment_attempt",
      subject_id: attempt.id,
      event_type: "financial.payment.confirmed",
      summary: "A Daraja callback confirmed a payment",
      metadata: { receiptReference: validated.receiptReference, amountMinor: attempt.amount_minor },
    });
    await admin.from("ecosystem_workflow_events").insert({
      event_type: "payment.verified",
      entity_type: "payment-attempt",
      entity_id: attempt.id,
      actor_user_id: attempt.customer_user_id,
      customer_user_id: attempt.customer_user_id,
      provider_user_id: attempt.provider_user_id,
      idempotency_key: `payment:${attempt.id}:verified`,
      payload: { invoiceId: attempt.invoice_id, receiptReference: validated.receiptReference, amountMinor: attempt.amount_minor },
    }).then(() => undefined);
    return { ok: true, duplicate: false };
  }
  const status = validated.resultCode === 1032 ? "cancelled" : "failed";
  await admin
    .from("financial_payment_attempts")
    .update({
      status,
      callback_payload: callback,
      failed_at: status === "failed" ? now : null,
      timed_out_at: status === "cancelled" ? now : null,
      updated_at: now,
    })
    .eq("id", attempt.id);
  await admin.from("financial_audit_events").insert({
    subject_type: "financial_payment_attempt",
    subject_id: attempt.id,
    event_type: status === "cancelled" ? "financial.payment.cancelled" : "financial.payment.failed",
    summary: "A Daraja callback reported a non-successful payment",
    metadata: { resultCode: validated.resultCode, resultDescription: validated.resultDescription },
  });
  return { ok: true, duplicate: false };
}

export async function listFinancialPaymentAttempts(): Promise<PaymentResult<readonly FinancialPaymentAttempt[]>> {
  const supabase = await createServerClient();
  const userId = await getUser(supabase);
  if (!userId) return error("unauthenticated", "You must be logged in.");
  const admin = await isAdministrator(supabase, userId);
  let query = supabase
    .from("financial_payment_attempts")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(100);
  if (!admin) query = query.or(`customer_user_id.eq.${userId},provider_user_id.eq.${userId}`);
  const { data, error: queryError } = await query;
  if (queryError) return error("database-error", "Could not load payment attempts.");
  return { ok: true, data: (data ?? []).map((row) => mapAttempt(row)) };
}

export async function reconcileMpesaAttempt(
  attemptId: string,
  provider: PaymentProviderAdapter = new DarajaPaymentProvider()
): Promise<PaymentResult<FinancialPaymentAttempt>> {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(attemptId)) {
    return error("invalid-data", "Invalid payment attempt ID.");
  }
  const supabase = await createServerClient();
  const userId = await getUser(supabase);
  if (!userId) return error("unauthenticated", "You must be logged in.");
  if (!(await isAdministrator(supabase, userId))) return error("forbidden", "Administrator access is required.");
  const { data: attempt, error: attemptError } = await supabase
    .from("financial_payment_attempts")
    .select("*")
    .eq("id", attemptId)
    .maybeSingle();
  if (attemptError) return error("database-error", "Could not load the payment attempt.");
  if (!attempt) return error("not-found", "Payment attempt not found.");
  if (!attempt.checkout_request_id) return error("invalid-data", "This attempt has no provider checkout reference.");
  try {
    const query = await provider.queryTransaction(String(attempt.checkout_request_id));
    if (query.status === "successful") {
      const receiptReference =
        typeof attempt.receipt_reference === "string"
          ? attempt.receipt_reference
          : `RECON-${String(attempt.id).replace(/-/g, "").slice(0, 12).toUpperCase()}`;
      await processMpesaCallback({
        Body: {
          stkCallback: {
            CheckoutRequestID: attempt.checkout_request_id,
            MerchantRequestID: attempt.merchant_request_id,
            ResultCode: 0,
            ResultDesc: "The service request is processed successfully.",
            CallbackMetadata: {
              Item: [{ Name: "MpesaReceiptNumber", Value: receiptReference }],
            },
          },
        },
      }, provider);
    } else if (query.status === "failed") {
      await supabase
        .from("financial_payment_attempts")
        .update({ status: "failed", failed_at: new Date().toISOString() })
        .eq("id", attemptId);
    }
  } catch (providerError) {
    return error("provider-error", providerError instanceof Error ? providerError.message : "Provider reconciliation failed.");
  }
  const { data: updated } = await supabase
    .from("financial_payment_attempts")
    .select("*")
    .eq("id", attemptId)
    .single();
  return updated
    ? { ok: true, data: mapAttempt(updated) }
    : error("database-error", "Could not reload the reconciled payment.");
}

export async function createFinancialRefund(input: unknown): Promise<PaymentResult<FinancialRefund>> {
  const supabase = await createServerClient();
  const userId = await getUser(supabase);
  if (!userId) return error("unauthenticated", "You must be logged in.");
  const validation = validateCreateRefund(input);
  if (!validation.ok) return error("invalid-data", "Please correct the refund request.", validation.issues);
  const data = validation.data!;
  const { data: transaction } = await supabase
    .from("financial_transactions")
    .select("id,invoice_id,customer_user_id,provider_user_id,currency,status,amount_minor")
    .eq("id", data.transactionId)
    .maybeSingle();
  if (!transaction) return error("not-found", "Original transaction not found.");
  if (String(transaction.status) !== "confirmed") return error("illegal-transition", "Only confirmed transactions can be refunded.");
  if (String(transaction.customer_user_id) !== userId && !(await isAdministrator(supabase, userId))) {
    return error("forbidden", "Only the customer or administrator can request this refund.");
  }
  if (data.amountMinor > Number(transaction.amount_minor)) {
    return error("invalid-data", "Refund amount cannot exceed the original transaction.");
  }
  const { data: inserted, error: insertError } = await supabase
    .from("financial_refunds")
    .insert({
      invoice_id: transaction.invoice_id,
      transaction_id: transaction.id,
      customer_user_id: transaction.customer_user_id,
      provider_user_id: transaction.provider_user_id,
      amount_minor: data.amountMinor,
      currency: transaction.currency,
      reason: data.reason,
      evidence: data.evidence ?? [],
      status: "requested",
    })
    .select("*")
    .single();
  if (insertError || !inserted) return error("database-error", "Could not create the refund request.");
  await supabase.from("financial_audit_events").insert({
    actor_user_id: userId,
    subject_type: "financial_refund",
    subject_id: inserted.id,
    event_type: "financial.refund.requested",
    summary: "A financial refund was requested",
    metadata: { amountMinor: data.amountMinor, currency: transaction.currency },
  });
  return {
    ok: true,
    data: {
      id: String(inserted.id),
      invoiceId: String(inserted.invoice_id),
      transactionId: String(inserted.transaction_id),
      customerUserId: String(inserted.customer_user_id),
      providerUserId: inserted.provider_user_id == null ? undefined : String(inserted.provider_user_id),
      amountMinor: Number(inserted.amount_minor),
      currency: String(inserted.currency),
      reason: String(inserted.reason),
      status: inserted.status as FinancialRefund["status"],
      createdAt: String(inserted.created_at),
      updatedAt: String(inserted.updated_at),
    },
  };
}

export async function updateFinancialRefund(
  refundId: string,
  action: "approve" | "reject" | "process" | "complete" | "cancel"
): Promise<PaymentResult<FinancialRefund>> {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(refundId)) {
    return error("invalid-data", "Invalid refund ID.");
  }
  const supabase = await createServerClient();
  const userId = await getUser(supabase);
  if (!userId) return error("unauthenticated", "You must be logged in.");
  if (!(await isAdministrator(supabase, userId))) return error("forbidden", "Administrator authorization is required.");
  const { data: current } = await supabase
    .from("financial_refunds")
    .select("*")
    .eq("id", refundId)
    .maybeSingle();
  if (!current) return error("not-found", "Refund not found.");
  const nextStatus =
    action === "approve" ? "approved"
      : action === "reject" ? "rejected"
        : action === "process" ? "processing"
          : action === "complete" ? "completed"
            : "cancelled";
  const oldStatus = String(current.status);
  const allowed =
    (oldStatus === "requested" && ["approve", "reject", "cancel"].includes(action))
    || (oldStatus === "approved" && ["process", "cancel"].includes(action))
    || (oldStatus === "processing" && ["complete", "cancel"].includes(action));
  if (!allowed) return error("illegal-transition", "This refund state transition is not valid.");
  const { data: updated, error: updateError } = await supabase
    .from("financial_refunds")
    .update({
      status: nextStatus,
      reviewed_by: userId,
      reviewed_at: new Date().toISOString(),
    })
    .eq("id", refundId)
    .select("*")
    .single();
  if (updateError || !updated) return error("database-error", "Could not update the refund.");
  await supabase.from("financial_audit_events").insert({
    actor_user_id: userId,
    subject_type: "financial_refund",
    subject_id: refundId,
    event_type: `financial.refund.${nextStatus}`,
    summary: `Refund changed to ${nextStatus}`,
    metadata: { previousStatus: oldStatus, status: nextStatus },
  });
  return {
    ok: true,
    data: {
      id: String(updated.id),
      invoiceId: String(updated.invoice_id),
      transactionId: String(updated.transaction_id),
      customerUserId: String(updated.customer_user_id),
      providerUserId: updated.provider_user_id == null ? undefined : String(updated.provider_user_id),
      amountMinor: Number(updated.amount_minor),
      currency: String(updated.currency),
      reason: String(updated.reason),
      status: updated.status as FinancialRefund["status"],
      createdAt: String(updated.created_at),
      updatedAt: String(updated.updated_at),
    },
  };
}

export async function listFinancialSettlements(): Promise<PaymentResult<readonly Record<string, unknown>[]>> {
  const supabase = await createServerClient();
  const userId = await getUser(supabase);
  if (!userId) return error("unauthenticated", "You must be logged in.");
  const admin = await isAdministrator(supabase, userId);
  let query = supabase
    .from("financial_settlements")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(100);
  if (!admin) query = query.eq("provider_user_id", userId);
  const { data, error: queryError } = await query;
  if (queryError) return error("database-error", "Could not load settlements.");
  return { ok: true, data: (data ?? []) as Record<string, unknown>[] };
}

export async function createFinancialSettlement(input: unknown): Promise<PaymentResult<Record<string, unknown>>> {
  const supabase = await createServerClient();
  const userId = await getUser(supabase);
  if (!userId) return error("unauthenticated", "You must be logged in.");
  if (!(await isAdministrator(supabase, userId))) return error("forbidden", "Administrator authorization is required.");
  if (typeof input !== "object" || input === null) return error("invalid-data", "Settlement details are required.");
  const value = input as Record<string, unknown>;
  if (typeof value.providerUserId !== "string" || typeof value.currency !== "string") {
    return error("invalid-data", "Provider and currency are required.");
  }
  const grossMinor = Number(value.grossMinor);
  const commissionMinor = Number(value.commissionMinor ?? 0);
  const refundMinor = Number(value.refundMinor ?? 0);
  if (![grossMinor, commissionMinor, refundMinor].every(Number.isSafeInteger) || grossMinor < 0 || commissionMinor < 0 || refundMinor < 0) {
    return error("invalid-data", "Settlement amounts must be non-negative integer minor units.");
  }
  const payableMinor = grossMinor - commissionMinor - refundMinor;
  if (payableMinor < 0) return error("invalid-data", "Settlement adjustments cannot exceed gross amount.");
  const { data, error: insertError } = await supabase
    .from("financial_settlements")
    .insert({
      provider_user_id: value.providerUserId,
      currency: value.currency.toUpperCase(),
      gross_minor: grossMinor,
      commission_minor: commissionMinor,
      refund_minor: refundMinor,
      payable_minor: payableMinor,
      status: "draft",
      approved_by: null,
    })
    .select("*")
    .single();
  if (insertError || !data) return error("database-error", "Could not create the settlement.");
  await supabase.from("financial_audit_events").insert({
    actor_user_id: userId,
    subject_type: "financial_settlement",
    subject_id: data.id,
    event_type: "financial.settlement.created",
    summary: "A provider settlement was created",
    metadata: { grossMinor, commissionMinor, refundMinor, payableMinor },
  });
  return { ok: true, data: data as Record<string, unknown> };
}
