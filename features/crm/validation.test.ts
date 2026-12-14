import { describe, expect, it } from "vitest";
import {
  calculateCrmQuotationTotals,
  validateCreateCrmQuotation,
  validateCrmEnquiryUpdate,
  validateCreateCrmBooking,
  validateUpdateCrmBooking,
  validateCreateCrmServiceOrder,
  validateUpdateCrmServiceOrder,
  bookingRangesConflict,
  isAllowedBookingTransition,
  isAllowedServiceOrderTransition,
  isAllowedQuotationAction,
  isQuotationExpired,
} from "./validation";

describe("CRM quotation validation", () => {
  const valid = {
    enquiryId: "00000000-0000-4000-8000-000000000001",
    currency: "KES",
    validityDate: "2027-01-31",
    items: [{
      description: "Structural inspection",
      quantity: 2,
      unit: "visit",
      unitPriceMinor: 125000,
    }],
  };

  it("accepts a valid quotation and calculates server-side totals", () => {
    expect(validateCreateCrmQuotation(valid).ok).toBe(true);
    expect(calculateCrmQuotationTotals(
      [{ quantity: 2, unitPriceMinor: 125000 }],
      50000,
      30000
    )).toEqual({
      subtotalMinor: 250000,
      discountMinor: 50000,
      taxMinor: 30000,
      totalMinor: 230000,
    });
  });

  it("rejects empty items and invalid currencies", () => {
    expect(validateCreateCrmQuotation({ ...valid, currency: "X", items: [] }).ok).toBe(false);
  });

  it("rejects discounts greater than the subtotal", () => {
    expect(() =>
      calculateCrmQuotationTotals([{ quantity: 1, unitPriceMinor: 10000 }], 10001)
    ).toThrow(/Discount cannot exceed/);
  });

  it("validates CRM enquiry assignment and pipeline fields", () => {
    expect(validateCrmEnquiryUpdate({
      status: "qualified",
      priority: "high",
      followUpAt: "2027-01-15T10:00:00Z",
      division: "engineering",
    }).ok).toBe(true);
    expect(validateCrmEnquiryUpdate({ status: "invented" }).ok).toBe(false);
  });

  it("validates bookings and rejects reversed time ranges", () => {
    expect(validateCreateCrmBooking({
      enquiryId: "00000000-0000-4000-8000-000000000003",
      bookingType: "consultation",
      title: "Project consultation",
      startsAt: "2027-01-15T09:00:00Z",
      endsAt: "2027-01-15T10:00:00Z",
      timezone: "Africa/Nairobi",
    }).ok).toBe(true);
    expect(validateCreateCrmBooking({
      quotationId: "00000000-0000-4000-8000-000000000004",
      bookingType: "consultation",
      title: "Invalid booking",
      startsAt: "2027-01-15T10:00:00Z",
      endsAt: "2027-01-15T09:00:00Z",
      timezone: "UTC",
    }).ok).toBe(false);
  });

  it("validates booking actions and service order transitions", () => {
    expect(validateUpdateCrmBooking({ action: "confirm" }).ok).toBe(true);
    expect(validateUpdateCrmBooking({
      action: "reschedule",
      startsAt: "2027-01-16T09:00:00Z",
      endsAt: "2027-01-16T10:00:00Z",
    }).ok).toBe(true);
    expect(validateCreateCrmServiceOrder({
      quotationId: "00000000-0000-4000-8000-000000000004",
      serviceCategory: "engineering",
      description: "Structural design engagement",
      currency: "KES",
      agreedTotalMinor: 250000,
    }).ok).toBe(true);
    expect(validateUpdateCrmServiceOrder({ status: "scheduled" }).ok).toBe(true);
  });

  it("detects overlapping confirmed booking ranges", () => {
    expect(bookingRangesConflict(
      "2027-01-15T09:00:00Z",
      "2027-01-15T11:00:00Z",
      "2027-01-15T10:00:00Z",
      "2027-01-15T12:00:00Z"
    )).toBe(true);
    expect(bookingRangesConflict(
      "2027-01-15T09:00:00Z",
      "2027-01-15T11:00:00Z",
      "2027-01-15T11:00:00Z",
      "2027-01-15T12:00:00Z"
    )).toBe(false);
  });

  it("requires an enquiry or quotation for booking and service-order linkage", () => {
    expect(validateCreateCrmBooking({
      bookingType: "consultation",
      title: "Unlinked booking",
      startsAt: "2027-01-15T09:00:00Z",
      endsAt: "2027-01-15T10:00:00Z",
      timezone: "UTC",
    }).ok).toBe(false);
    expect(validateCreateCrmServiceOrder({
      serviceCategory: "engineering",
      description: "Unlinked service order",
      currency: "KES",
      agreedTotalMinor: 10000,
    }).ok).toBe(false);
  });

  it("rejects browser-supplied customer and professional ownership fields", () => {
    expect(validateCreateCrmBooking({
      providerUserId: "00000000-0000-4000-8000-000000000002",
      enquiryId: "00000000-0000-4000-8000-000000000003",
      bookingType: "consultation",
      title: "Spoofed booking",
      startsAt: "2027-01-15T09:00:00Z",
      endsAt: "2027-01-15T10:00:00Z",
      timezone: "UTC",
    }).ok).toBe(false);
    expect(validateCreateCrmServiceOrder({
      customerUserId: "00000000-0000-4000-8000-000000000001",
      providerUserId: "00000000-0000-4000-8000-000000000002",
      quotationId: "00000000-0000-4000-8000-000000000004",
      serviceCategory: "engineering",
      description: "Spoofed service order",
      currency: "KES",
      agreedTotalMinor: 10000,
    }).ok).toBe(false);
  });

  it("validates explicit lifecycle transitions and expired quotations", () => {
    expect(isAllowedQuotationAction("draft", "send")).toBe(true);
    expect(isAllowedQuotationAction("accepted", "send")).toBe(false);
    expect(isAllowedQuotationAction("sent", "accept")).toBe(true);
    expect(isAllowedBookingTransition("requested", "confirm")).toBe(true);
    expect(isAllowedBookingTransition("completed", "cancel")).toBe(false);
    expect(isAllowedServiceOrderTransition("scheduled", "in_progress")).toBe(true);
    expect(isAllowedServiceOrderTransition("completed", "cancelled")).toBe(false);
    expect(isQuotationExpired("2020-01-01", new Date("2027-01-01T00:00:00Z"))).toBe(true);
  });
});
