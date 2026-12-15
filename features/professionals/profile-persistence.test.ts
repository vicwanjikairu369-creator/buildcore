import { describe, expect, it } from "vitest";
import { validateProfessionalProfile } from "./profile-validation";
import {
  mapProfessionalProfileInput,
  profileChildUpdateValues,
} from "./profile-persistence";

describe("professional profile persistence mapping", () => {
  it("maps profile child records to the migration schema and locks verification fields", () => {
    const validation = validateProfessionalProfile({
      displayName: "Ada Engineer",
      headline: "Structural Engineer",
      category: "structural-engineering",
      specialisations: [{ category: "structural-engineering", name: "Concrete design" }],
      skills: ["Design"],
      primaryLocation: "Nairobi",
      serviceAreas: [{ country: "KE", regions: ["Nairobi"] }],
      availability: "available",
      affiliations: [{
        companyId: "00000000-0000-4000-8000-000000000001",
        companyName: "BuildCore",
        relationship: "employee",
        isCurrent: true,
      }],
      credentials: [{
        name: "Registered Engineer",
        issuingBody: "Engineering Board",
        registrationNumber: "ENG-123",
        issuedDate: "2020-01-01",
      }],
      experience: [{
        role: "Engineer",
        organisationName: "BuildCore",
        startDate: "2021-01-01",
        isVerified: true,
      }],
      education: [{
        institution: "University",
        qualification: "BSc",
        fieldOfStudy: "Engineering",
        isVerified: true,
      }],
      portfolio: [{
        id: "00000000-0000-4000-8000-000000000002",
        title: "Bridge design",
        description: "A bridge design project.",
        role: "Lead structural engineer",
        mediaUrls: ["https://example.test/bridge.jpg"],
      }],
    });

    expect(validation.ok).toBe(true);
    if (!validation.ok) return;

    const rows = mapProfessionalProfileInput(validation.data);
    expect(rows.profile).toMatchObject({
      specialisations: [{ name: "Concrete design" }],
      service_areas: [{ country: "KE", regions: ["Nairobi"] }],
      affiliations: [{ companyName: "BuildCore", isCurrent: true }],
    });
    expect(rows.credentials[0]).toMatchObject({
      issuer_name: "Engineering Board",
      issue_date: "2020-01-01",
      verification_status: "unverified",
      verified_at: null,
      verified_by: null,
    });
    expect(rows.experience[0]).toMatchObject({
      organisation_name: "BuildCore",
      start_date: "2021-01-01",
      is_verified: false,
    });
    expect(rows.education[0]).toMatchObject({
      field_of_study: "Engineering",
      is_verified: false,
    });
    expect(rows.portfolio[0]).toMatchObject({
      row: {
        id: "00000000-0000-4000-8000-000000000002",
        status: "in-progress",
        contribution_role: "team-member",
        responsibilities: "Lead structural engineer",
        verification_status: "self-reported",
      },
      media: [{
        portfolio_id: "00000000-0000-4000-8000-000000000002",
        type: "link",
        is_public: false,
      }],
    });
  });

  it("updates existing child data without overwriting server-controlled fields", () => {
    const updates = profileChildUpdateValues("professional_credentials", {
      id: "00000000-0000-4000-8000-000000000003",
      name: "Updated credential",
      verification_status: "unverified",
      verified_at: null,
      verified_by: null,
    });

    expect(updates).toEqual({ name: "Updated credential" });

    const portfolioUpdates = profileChildUpdateValues("professional_portfolios", {
      id: "00000000-0000-4000-8000-000000000004",
      title: "Updated project",
      visibility: "private",
      verification_status: "self-reported",
      verified_at: null,
      verified_by: null,
    });
    expect(portfolioUpdates).toEqual({ title: "Updated project" });
  });
});
