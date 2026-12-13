import { describe, expect, it } from "vitest";
import {
  calculateFinancialTotals,
  normalizeKenyanPhone,
  validateCreateFinancialInvoice,
  validateInitiatePayment,
  validateCreateRefund,
} from "./validation";

describe("Financial payment validation", () => {
  it("calculates integer-minor invoice totals", () => {
    expect(calculateFinancialTotals(
      [{ quantity: 2, unitPriceMinor: 12500 }],
      5000,
      2500
    )).toEqual({
      subtotalMinor: 25000,
      discountMinor: 5000,
      taxMinor: 2500,
      totalMinor: 22500,
    });
  });

  it("rejects discounts larger than invoice subtotal", () => {
    expect(() =>
      calculateFinancialTotals([{ quantity: 1, unitPriceMinor: 1000 }], 1001)
    ).toThrow(/Discount cannot exceed/);
  });

  it("validates invoice and M-Pesa payment payloads", () => {
    expect(validateCreateFinancialInvoice({
      customerUserId: "00000000-0000-4000-8000-000000000001",
      providerUserId: "00000000-0000-4000-8000-000000000002",
      currency: "kes",
      items: [{
        description: "Consultation",
        quantity: 1,
        unit: "visit",
        unitPriceMinor: 500000,
      }],
    }).ok).toBe(true);
    expect(validateInitiatePayment({
      invoiceId: "00000000-0000-4000-8000-000000000003",
      amountMinor: 500000,
      phoneNumber: "254712345678",
      idempotencyKey: "payment-1",
    }).ok).toBe(true);
  });

  it("normalizes Kenyan M-Pesa phone numbers", () => {
    expect(normalizeKenyanPhone("0712345678")).toBe("254712345678");
    expect(normalizeKenyanPhone("254712345678")).toBe("254712345678");
  });

  it("validates refund requests", () => {
    expect(validateCreateRefund({
      transactionId: "00000000-0000-4000-8000-000000000004",
      amountMinor: 100000,
      reason: "Customer cancelled the engagement.",
    }).ok).toBe(true);
  });
});
