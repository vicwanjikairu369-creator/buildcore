import { describe, expect, it } from "vitest";
import {
  canUpdateCrmTriageFields,
  getCrmEnquiryAccessLevel,
} from "./authorization";

const participants = {
  customerUserId: "customer",
  professionalUserId: "professional",
  assignedProviderUserId: "provider",
  assignedTeamMemberUserId: "team-member",
};

describe("CRM enquiry authorization", () => {
  it("allows CRM triage only to the provider team or administrator", () => {
    const customer = getCrmEnquiryAccessLevel("customer", participants, false);
    const provider = getCrmEnquiryAccessLevel("provider", participants, false);
    const stranger = getCrmEnquiryAccessLevel("stranger", participants, false);
    const administrator = getCrmEnquiryAccessLevel("stranger", participants, true);

    expect(canUpdateCrmTriageFields(customer)).toBe(false);
    expect(canUpdateCrmTriageFields(provider)).toBe(true);
    expect(canUpdateCrmTriageFields(stranger)).toBe(false);
    expect(canUpdateCrmTriageFields(administrator)).toBe(true);
  });

  it("treats a customer as a customer even if they appear in another participant field", () => {
    const accessLevel = getCrmEnquiryAccessLevel("customer", {
      ...participants,
      assignedProviderUserId: "customer",
    }, false);

    expect(accessLevel).toBe("customer");
  });
});
