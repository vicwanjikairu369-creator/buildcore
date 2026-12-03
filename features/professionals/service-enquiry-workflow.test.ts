import { describe, expect, it } from "vitest";
import {
  validateCreateServiceEnquiry,
  validateCustomerTransition,
  validateProfessionalTransition,
  validateCreateServiceEnquiryNote,
  validateEnquiryAction,
} from "./service-enquiry-validation";
import { validateCreateServiceOffering } from "./service-offering-validation";
import { isLegalProfessionalTransition } from "./service-enquiry-types";

const offeringInput = {
  title: "Structural design consultation",
  description: "Structural design and review for residential projects.",
  category: "structural-analysis",
  deliveryMethod: "remote",
  pricing: { model: "quotation-required" },
  availability: "accepting-work",
};

describe("service offering ownership validation", () => {
  it.each(["user_id", "ownerUserId", "professional_user_id"])(
    "rejects client-supplied %s",
    (field) => {
      expect(() =>
        validateCreateServiceOffering({
          ...offeringInput,
          [field]: "00000000-0000-4000-8000-000000000001",
        })
      ).toThrow(/Server-controlled fields cannot be supplied/);
    }
  );
});

describe("service enquiry submission validation", () => {
  const enquiryInput = {
    offeringId: "00000000-0000-4000-8000-000000000002",
    subject: "Structural design request",
    description: "I need a structural review for a residential project.",
  };

  it("accepts a valid enquiry request without client ownership fields", () => {
    expect(validateCreateServiceEnquiry(enquiryInput)).toMatchObject({
      ok: true,
      data: enquiryInput,
    });
  });

  it.each([
    "customerUserId",
    "customer_user_id",
    "professionalUserId",
    "professional_user_id",
    "status",
  ])("rejects client-supplied %s", (field) => {
    expect(() =>
      validateCreateServiceEnquiry({
        ...enquiryInput,
        [field]: "00000000-0000-4000-8000-000000000001",
      })
    ).toThrow(/Server-controlled fields cannot be supplied/);
  });
});

describe("service enquiry status transitions", () => {
  it("allows only customer cancellation/closure states", () => {
    expect(validateCustomerTransition("new", "cancel")).toMatchObject({
      ok: true,
      nextStatus: "cancelled",
    });

    expect(validateCustomerTransition("responded", "close")).toMatchObject({
      ok: true,
      nextStatus: "closed",
    });
    expect(validateCustomerTransition("new", "close")).toMatchObject({
      ok: true,
      nextStatus: "closed",
    });
    expect(
      validateCustomerTransition("responded", "cancel").ok
    ).toBe(false);
  });

  it("allows professional workflow transitions and rejects customer-only cancellation", () => {
    expect(validateProfessionalTransition("new", "open")).toMatchObject({
      ok: true,
      nextStatus: "open",
    });
    expect(validateProfessionalTransition("open", "respond")).toMatchObject({
      ok: true,
      nextStatus: "responded",
    });
    expect(
      validateProfessionalTransition("responded", "convert")
    ).toMatchObject({ ok: true, nextStatus: "converted" });
    expect(isLegalProfessionalTransition("new", "cancelled")).toBe(false);
  });
});

describe("private service enquiry note validation", () => {
  const enquiryId = "00000000-0000-4000-8000-000000000003";

  it("accepts professional and admin note input for server-side authorization", () => {
    expect(
      validateCreateServiceEnquiryNote({
        enquiryId,
        noteType: "professional",
        content: "Call the customer after the site visit.",
      })
    ).toMatchObject({ ok: true });

    expect(
      validateCreateServiceEnquiryNote({
        enquiryId,
        noteType: "internal",
        content: "Escalated to support for review.",
      })
    ).toMatchObject({ ok: true });
  });

  it("rejects malformed, empty, oversized and server-controlled note input", () => {
    expect(
      validateCreateServiceEnquiryNote({
        enquiryId,
        noteType: "customer",
        content: "Not a supported note type.",
      }).ok
    ).toBe(false);
    expect(
      validateCreateServiceEnquiryNote({
        enquiryId,
        noteType: "professional",
        content: "   ",
      }).ok
    ).toBe(false);
    expect(
      validateCreateServiceEnquiryNote({
        enquiryId,
        noteType: "professional",
        content: "x".repeat(2001),
      }).ok
    ).toBe(false);
    expect(() =>
      validateCreateServiceEnquiryNote({
        enquiryId,
        noteType: "internal",
        content: "Must not spoof author.",
        authorUserId: "00000000-0000-4000-8000-000000000001",
      })
    ).toThrow(/Server-controlled fields cannot be supplied/);
  });

  it("rejects notes smuggled through professional status actions", () => {
    expect(
      () =>
        validateEnquiryAction({
          enquiryId,
          action: "respond",
          internalNote: "This would bypass the note access model.",
        })
    ).toThrow(/Server-controlled fields cannot be supplied/);
  });
});
