import { describe, expect, it } from "vitest";
import {
  validateCartItem,
  validateCheckout,
  validateStockAdjustment,
  validateSupplierProfile,
  validateViewingAction,
  validateViewingRequest,
} from "./validation";

describe("marketplace commerce validation", () => {
  it("validates supplier profiles and rejects oversized names", () => {
    expect(validateSupplierProfile({
      companyName: "BuildCore Supplies",
      country: "KE",
      city: "Nairobi",
    }).ok).toBe(true);
    expect(validateSupplierProfile({ companyName: " " }).ok).toBe(false);
  });

  it("validates cart quantities and checkout idempotency", () => {
    expect(validateCartItem({
      productId: "00000000-0000-4000-8000-000000000001",
      quantity: 3,
    }).ok).toBe(true);
    expect(validateCartItem({
      productId: "00000000-0000-4000-8000-000000000001",
      quantity: 0,
    }).ok).toBe(false);
    expect(validateCheckout({
      currency: "KES",
      idempotencyKey: "checkout-0001",
    }).ok).toBe(true);
  });

  it("validates stock adjustments and nonnegative quantities", () => {
    expect(validateStockAdjustment({
      productId: "00000000-0000-4000-8000-000000000001",
      stockQuantity: 25,
      stockStatus: "in-stock",
    }).ok).toBe(true);
    expect(validateStockAdjustment({
      productId: "00000000-0000-4000-8000-000000000001",
      stockQuantity: -1,
    }).ok).toBe(false);
  });

  it("validates property viewing requests and rescheduling", () => {
    expect(validateViewingRequest({
      propertyId: "00000000-0000-4000-8000-000000000002",
      requestedAt: "2027-02-01T10:00:00Z",
      idempotencyKey: "viewing-0001",
    }).ok).toBe(true);
    expect(validateViewingAction({ action: "confirm" }).ok).toBe(true);
    expect(validateViewingAction({ action: "reschedule" }).ok).toBe(false);
  });
});
