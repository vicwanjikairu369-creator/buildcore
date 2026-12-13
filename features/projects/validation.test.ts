import { describe, expect, it } from "vitest";
import {
  validateCreateProject,
  validateCreateProjectInvitation,
  validateCreateProjectMilestone,
  validateCreateProjectPhase,
  validateCreateProjectTask,
  validateProjectDependency,
  validateUpdateProject,
  validateUpdateProjectMember,
  validateUpdateProjectMilestone,
  validateUpdateProjectPhase,
  validateUpdateProjectTask,
  wouldCreateDependencyCycle,
  validateCreateProjectAnnouncement,
  validateUpdateProjectAnnouncement,
  validateCreateProjectDiscussion,
  validateCreateProjectDiscussionMessage,
  validateUpdateProjectDiscussionMessage,
} from "./validation";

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

  it("validates project phase creation and date ranges", () => {
    expect(validateCreateProjectPhase({
      name: "Design",
      status: "planned",
      startDate: "2027-01-01",
      endDate: "2027-02-01",
    }).ok).toBe(true);
    expect(validateCreateProjectPhase({
      name: "Invalid",
      startDate: "2027-02-01",
      endDate: "2027-01-01",
    }).ok).toBe(false);
  });

  it("validates phase updates", () => {
    expect(validateUpdateProjectPhase({ status: "archived" }).ok).toBe(true);
    expect(validateUpdateProjectPhase({ status: "invented" }).ok).toBe(false);
  });

  it("validates task payloads and supported filters", () => {
    expect(validateCreateProjectTask({
      title: "Prepare foundation",
      priority: "high",
      status: "pending",
      assigneeId: "00000000-0000-4000-8000-000000000001",
    }).ok).toBe(true);
    expect(validateUpdateProjectTask({ status: "in-progress", priority: "urgent" }).ok).toBe(true);
    expect(validateUpdateProjectTask({ status: "invented-status" }).ok).toBe(false);
  });

  it("validates milestone payloads", () => {
    expect(validateCreateProjectMilestone({
      title: "Foundation approved",
      targetDate: "2027-03-01",
      status: "pending",
    }).ok).toBe(true);
    expect(validateUpdateProjectMilestone({ status: "completed" }).ok).toBe(true);
  });

  it("rejects self-dependencies and detects cycles", () => {
    const idA = "00000000-0000-4000-8000-000000000001";
    const idB = "00000000-0000-4000-8000-000000000002";
    const idC = "00000000-0000-4000-8000-000000000003";
    expect(validateProjectDependency({ taskId: idA, dependsOnTaskId: idA }).ok).toBe(false);
    expect(wouldCreateDependencyCycle([
      { taskId: idB, dependsOnTaskId: idA },
      { taskId: idC, dependsOnTaskId: idB },
    ], idA, idC)).toBe(true);
    expect(wouldCreateDependencyCycle([
      { taskId: idB, dependsOnTaskId: idA },
    ], idC, idB)).toBe(false);
  });

  it("validates project announcements", () => {
    expect(validateCreateProjectAnnouncement({
      title: "Site meeting",
      body: "The project team meets Friday.",
      pinned: true,
    }).ok).toBe(true);
    expect(validateCreateProjectAnnouncement({ title: "", body: "" }).ok).toBe(false);
    expect(validateUpdateProjectAnnouncement({ deleted: true }).ok).toBe(true);
  });

  it("validates project discussions and messages", () => {
    expect(validateCreateProjectDiscussion({
      title: "Foundation coordination",
      taskId: "00000000-0000-4000-8000-000000000001",
    }).ok).toBe(true);
    expect(validateCreateProjectDiscussionMessage({
      content: "Please review the latest drawing.",
      parentMessageId: "00000000-0000-4000-8000-000000000002",
    }).ok).toBe(true);
    expect(validateUpdateProjectDiscussionMessage({ deleted: true }).ok).toBe(true);
  });
});
