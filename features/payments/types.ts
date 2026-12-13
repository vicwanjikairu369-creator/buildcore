export type FinancialCurrency = "KES" | "USD" | "EUR" | (string & {});
export type PaymentAttemptStatus =
  | "requested"
  | "initiation_pending"
  | "customer_action_pending"
  | "provider_confirmation_pending"
  | "successful"
  | "failed"
  | "cancelled"
  | "timed_out"
  | "reconciled"
  | "unmatched";

export interface FinancialInvoiceItem {
  readonly id: string;
  readonly description: string;
  readonly quantity: number;
  readonly unit: string;
  readonly unitPriceMinor: number;
  readonly lineTotalMinor: number;
  readonly sortOrder: number;
}

export interface FinancialInvoice {
  readonly id: string;
  readonly invoiceNumber: string;
  readonly customerUserId: string;
  readonly providerUserId: string;
  readonly quotationId?: string;
  readonly serviceOrderId?: string;
  readonly currency: string;
  readonly subtotalMinor: number;
  readonly discountMinor: number;
  readonly taxMinor: number;
  readonly totalMinor: number;
  readonly paidMinor: number;
  readonly balanceMinor: number;
  readonly status: "unpaid" | "partially_paid" | "paid" | "overdue" | "cancelled" | "void";
  readonly dueAt?: string;
  readonly issuedAt: string;
  readonly paymentTerms?: string;
  readonly items: readonly FinancialInvoiceItem[];
}

export interface FinancialPaymentAttempt {
  readonly id: string;
  readonly invoiceId: string;
  readonly customerUserId: string;
  readonly providerUserId: string;
  readonly providerCode: "mpesa_daraja";
  readonly providerAttemptReference?: string;
  readonly merchantRequestId?: string;
  readonly checkoutRequestId?: string;
  readonly receiptReference?: string;
  readonly amountMinor: number;
  readonly currency: string;
  readonly status: PaymentAttemptStatus;
  readonly requestedAt: string;
  readonly confirmedAt?: string;
  readonly failedAt?: string;
  readonly timedOutAt?: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface FinancialRefund {
  readonly id: string;
  readonly invoiceId: string;
  readonly transactionId: string;
  readonly customerUserId: string;
  readonly providerUserId?: string;
  readonly amountMinor: number;
  readonly currency: string;
  readonly reason: string;
  readonly status: "requested" | "approved" | "rejected" | "processing" | "completed" | "cancelled";
  readonly createdAt: string;
  readonly updatedAt: string;
}
