import { describe, expect, it } from "vitest";
import { validateCreateProject, validateCreateProjectInvitation, validateUpdateProject, validateUpdateProjectMember } from "./validation";

const validCreate = {
  title: "Residential house construction",
  category: "Construction",
  description: "Build a permitted residential house for a private client.",
  location: { country: "KE", region: "Nairobi" },
  projectType: "Residential construction",
  requiredExpertise: ["Architecture", "Structural engineering"],
  visibility: "private",
};

describe("ProjectOS Phase A validation", () => {
  it("accepts a complete project creation payload", () => {
    expect(validateCreateProject(validCreate).ok).toBe(true);
  });

  it("rejects owner, status, and server-controlled fields", () => {
    const result = validateCreateProject({
      ...validCreate,
      ownerId: "00000000-0000-4000-8000-000000000001",
      status: "completed",
    });
    expect(result.ok).toBe(false);
  });

  it("requires a currency for an estimated budget", () => {
    const result = validateCreateProject({
      ...validCreate,
      estimatedBudgetMinor: 150000000,
    });
    expect(result.ok).toBe(false);
  });

  it("rejects invalid completion dates", () => {
    const result = validateCreateProject({
      ...validCreate,
      expectedStartDate: "2027-06-01",
      targetCompletionDate: "2027-05-01",
    });
    expect(result.ok).toBe(false);
  });

  it("accepts only supported update fields and statuses", () => {
    expect(validateUpdateProject({ title: "Updated project title", status: "planning" }).ok).toBe(true);
    expect(validateUpdateProject({ status: "invented-status" }).ok).toBe(false);
  });

  it("validates invitation roles and rejects unknown values", () => {
    expect(validateCreateProjectInvitation({
      invitedUserId: "00000000-0000-4000-8000-000000000001",
      projectRole: "architect",
    }).ok).toBe(true);
    expect(validateCreateProjectInvitation({
      invitedUserId: "not-a-uuid",
      projectRole: "invented-role",
    }).ok).toBe(false);
  });

  it("validates member role and status updates", () => {
    expect(validateUpdateProjectMember({ projectRole: "engineer" }).ok).toBe(true);
    expect(validateUpdateProjectMember({ status: "active" }).ok).toBe(true);
    expect(validateUpdateProjectMember({ status: "invented-status" }).ok).toBe(false);
  });

  it("rejects attempted immutable ownership changes", () => {
    const result = validateUpdateProject({ ownerId: "00000000-0000-4000-8000-000000000001" });
    expect(result.ok).toBe(false);
  });
});
