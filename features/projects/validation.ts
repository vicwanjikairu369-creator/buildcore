import { z } from "zod";
import type {
  CreateProjectInput,
  CreateProjectMilestoneInput,
  CreateProjectPhaseInput,
  CreateProjectTaskInput,
  UpdateProjectInput,
  UpdateProjectMilestoneInput,
  UpdateProjectPhaseInput,
  UpdateProjectTaskInput,
} from "./types";

const trimmed = (min: number, max: number, label: string) =>
  z.string().trim().min(min, `${label} is required.`).max(max, `${label} is too long.`);

const optionalDate = z.string().date().optional();

const locationSchema = z.object({
  country: z.string().trim().length(2, "Country must be a 2-letter ISO code.").optional(),
  region: z.string().trim().max(100).optional(),
  address: z.string().trim().max(300).optional(),
}).strict();

const statusSchema = z.enum([
  "draft",
  "awaiting-professional-selection",
  "planning",
  "active",
  "on-hold",
  "completed",
  "cancelled",
  "archived",
]);

const visibilitySchema = z.enum(["private", "team", "public"]);

const forbiddenCreateKeys = [
  "id", "ownerId", "owner_id", "status", "createdAt", "created_at",
  "updatedAt", "updated_at", "attachments", "verified", "isVerified",
] as const;

export type ProjectValidationResult<T> =
  | { readonly ok: true; readonly data: T }
  | { readonly ok: false; readonly issues: readonly { path: string; message: string }[] };

export function validateCreateProject(input: unknown): ProjectValidationResult<CreateProjectInput> {
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    return invalidObject();
  }
  const supplied = Object.keys(input as Record<string, unknown>);
  const forbidden = supplied.filter((key) => (forbiddenCreateKeys as readonly string[]).includes(key));
  if (forbidden.length > 0) {
    return { ok: false, issues: forbidden.map((key) => ({ path: key, message: "This field is controlled by the server." })) };
  }

  const schema = z.object({
    title: trimmed(3, 200, "Project title"),
    referenceNumber: z.string().trim().min(1).max(80).optional(),
    category: trimmed(1, 64, "Project category"),
    description: trimmed(20, 5000, "Project description"),
    objectives: z.string().trim().max(3000).optional(),
    location: locationSchema,
    projectType: trimmed(1, 64, "Project type"),
    requiredExpertise: z.array(z.string().trim().min(1).max(100)).max(30).default([]),
    expectedStartDate: optionalDate,
    targetCompletionDate: optionalDate,
    estimatedBudgetMinor: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER).optional(),
    budgetCurrency: z.string().trim().length(3).regex(/^[A-Za-z]{3}$/).transform((value) => value.toUpperCase()).optional(),
    visibility: visibilitySchema.default("private"),
  }).strict().superRefine((value, ctx) => {
    if (value.estimatedBudgetMinor !== undefined && value.budgetCurrency === undefined) {
      ctx.addIssue({ code: "custom", path: ["budgetCurrency"], message: "A currency is required for an estimated budget." });
    }
    if (value.estimatedBudgetMinor === undefined && value.budgetCurrency !== undefined) {
      ctx.addIssue({ code: "custom", path: ["estimatedBudgetMinor"], message: "A budget amount is required with the currency." });
    }
    if (value.expectedStartDate && value.targetCompletionDate && value.targetCompletionDate < value.expectedStartDate) {
      ctx.addIssue({ code: "custom", path: ["targetCompletionDate"], message: "Target completion cannot be before the expected start date." });
    }
  });

  return parse(schema, input) as ProjectValidationResult<CreateProjectInput>;
}

export interface CreateProjectInvitationInput {
  readonly invitedUserId: string;
  readonly projectRole: "project-manager" | "architect" | "engineer" | "contractor" | "consultant" | "site-supervisor" | "procurement-officer" | "finance-viewer" | "client" | "collaborator";
}

export interface UpdateProjectMemberInput {
  readonly projectRole?: "project-manager" | "architect" | "engineer" | "contractor" | "consultant" | "site-supervisor" | "procurement-officer" | "finance-viewer" | "client" | "collaborator";
  readonly status?: "invited" | "active" | "inactive" | "removed";
}

export function validateCreateProjectInvitation(input: unknown): ProjectValidationResult<CreateProjectInvitationInput> {
  const schema = z.object({
    invitedUserId: z.string().uuid("A valid invited user ID is required."),
    projectRole: z.enum(["project-manager", "architect", "engineer", "contractor", "consultant", "site-supervisor", "procurement-officer", "finance-viewer", "client", "collaborator"]),
  }).strict();
  return parse(schema, input) as ProjectValidationResult<CreateProjectInvitationInput>;
}

export function validateUpdateProjectMember(input: unknown): ProjectValidationResult<UpdateProjectMemberInput> {
  const schema = z.object({
    projectRole: z.enum(["project-manager", "architect", "engineer", "contractor", "consultant", "site-supervisor", "procurement-officer", "finance-viewer", "client", "collaborator"]).optional(),
    status: z.enum(["invited", "active", "inactive", "removed"]).optional(),
  }).strict().refine((value) => value.projectRole !== undefined || value.status !== undefined, "Provide a role or member status.");
  return parse(schema, input) as ProjectValidationResult<UpdateProjectMemberInput>;
}

export function validateUpdateProject(input: unknown): ProjectValidationResult<UpdateProjectInput> {
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    return invalidObject();
  }
  const forbidden = ["id", "ownerId", "owner_id", "createdAt", "created_at", "updatedAt", "updated_at", "attachments"];
  const supplied = Object.keys(input as Record<string, unknown>);
  const found = supplied.filter((key) => forbidden.includes(key));
  if (found.length > 0) {
    return { ok: false, issues: found.map((key) => ({ path: key, message: "This field is controlled by the server." })) };
  }

  const schema = z.object({
    title: z.string().trim().min(3).max(200).optional(),
    referenceNumber: z.string().trim().min(1).max(80).nullable().optional(),
    category: z.string().trim().min(1).max(64).optional(),
    description: z.string().trim().min(20).max(5000).optional(),
    objectives: z.string().trim().max(3000).nullable().optional(),
    location: locationSchema.optional(),
    projectType: z.string().trim().min(1).max(64).optional(),
    requiredExpertise: z.array(z.string().trim().min(1).max(100)).max(30).optional(),
    expectedStartDate: z.string().date().nullable().optional(),
    targetCompletionDate: z.string().date().nullable().optional(),
    estimatedBudgetMinor: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER).nullable().optional(),
    budgetCurrency: z.string().trim().length(3).regex(/^[A-Za-z]{3}$/).transform((value) => value.toUpperCase()).nullable().optional(),
    visibility: visibilitySchema.optional(),
    status: statusSchema.optional(),
  }).strict().superRefine((value, ctx) => {
    if (value.estimatedBudgetMinor !== undefined && value.estimatedBudgetMinor !== null && value.budgetCurrency === undefined) {
      ctx.addIssue({ code: "custom", path: ["budgetCurrency"], message: "A currency is required when changing the budget." });
    }
  });

  return parse(schema, input) as ProjectValidationResult<UpdateProjectInput>;
}

export function validateCreateProjectPhase(input: unknown): ProjectValidationResult<CreateProjectPhaseInput> {
  const schema = z.object({
    name: trimmed(1, 200, "Phase name"),
    description: z.string().trim().max(3000).optional(),
    status: z.enum(["planned", "in-progress", "completed", "archived"]).optional(),
    startDate: optionalDate,
    endDate: optionalDate,
    sortOrder: z.number().int().nonnegative().max(10000).optional(),
  }).strict().superRefine((value, ctx) => {
    if (value.startDate && value.endDate && value.endDate < value.startDate) {
      ctx.addIssue({ code: "custom", path: ["endDate"], message: "Phase end cannot be before its start date." });
    }
  });
  return parse(schema, input) as ProjectValidationResult<CreateProjectPhaseInput>;
}

export function validateUpdateProjectPhase(input: unknown): ProjectValidationResult<UpdateProjectPhaseInput> {
  const schema = z.object({
    name: trimmed(1, 200, "Phase name").optional(),
    description: z.string().trim().max(3000).nullable().optional(),
    status: z.enum(["planned", "in-progress", "completed", "archived"]).optional(),
    startDate: z.string().date().nullable().optional(),
    endDate: z.string().date().nullable().optional(),
    sortOrder: z.number().int().nonnegative().max(10000).optional(),
  }).strict().refine((value) => Object.keys(value).length > 0, "Provide at least one phase field.");
  return parse(schema, input) as ProjectValidationResult<UpdateProjectPhaseInput>;
}

export function validateCreateProjectTask(input: unknown): ProjectValidationResult<CreateProjectTaskInput> {
  const schema = z.object({
    title: trimmed(1, 200, "Task title"),
    description: z.string().trim().max(5000).optional(),
    phaseId: z.string().uuid().optional(),
    milestoneId: z.string().uuid().optional(),
    assigneeId: z.string().uuid().optional(),
    priority: z.enum(["low", "medium", "high", "urgent"]).optional(),
    status: z.enum(["pending", "in-progress", "blocked", "completed", "cancelled"]).optional(),
    startDate: optionalDate,
    deadline: optionalDate,
  }).strict().superRefine((value, ctx) => {
    if (value.startDate && value.deadline && value.deadline < value.startDate) {
      ctx.addIssue({ code: "custom", path: ["deadline"], message: "Task deadline cannot be before its start date." });
    }
  });
  return parse(schema, input) as ProjectValidationResult<CreateProjectTaskInput>;
}

export function validateUpdateProjectTask(input: unknown): ProjectValidationResult<UpdateProjectTaskInput> {
  const schema = z.object({
    title: trimmed(1, 200, "Task title").optional(),
    description: z.string().trim().max(5000).nullable().optional(),
    phaseId: z.string().uuid().nullable().optional(),
    milestoneId: z.string().uuid().nullable().optional(),
    assigneeId: z.string().uuid().nullable().optional(),
    priority: z.enum(["low", "medium", "high", "urgent"]).optional(),
    status: z.enum(["pending", "in-progress", "blocked", "completed", "cancelled"]).optional(),
    startDate: z.string().date().nullable().optional(),
    deadline: z.string().date().nullable().optional(),
  }).strict().refine((value) => Object.keys(value).length > 0, "Provide at least one task field.");
  return parse(schema, input) as ProjectValidationResult<UpdateProjectTaskInput>;
}

export function validateCreateProjectMilestone(input: unknown): ProjectValidationResult<CreateProjectMilestoneInput> {
  const schema = z.object({
    title: trimmed(1, 200, "Milestone title"),
    description: z.string().trim().max(3000).optional(),
    phaseId: z.string().uuid().optional(),
    targetDate: z.string().date(),
    status: z.enum(["pending", "completed", "cancelled"]).optional(),
  }).strict();
  return parse(schema, input) as ProjectValidationResult<CreateProjectMilestoneInput>;
}

export function validateUpdateProjectMilestone(input: unknown): ProjectValidationResult<UpdateProjectMilestoneInput> {
  const schema = z.object({
    title: trimmed(1, 200, "Milestone title").optional(),
    description: z.string().trim().max(3000).nullable().optional(),
    phaseId: z.string().uuid().nullable().optional(),
    targetDate: z.string().date().optional(),
    status: z.enum(["pending", "completed", "cancelled"]).optional(),
  }).strict().refine((value) => Object.keys(value).length > 0, "Provide at least one milestone field.");
  return parse(schema, input) as ProjectValidationResult<UpdateProjectMilestoneInput>;
}

export interface ProjectDependencyInput {
  readonly taskId: string;
  readonly dependsOnTaskId: string;
}

export function validateProjectDependency(input: unknown): ProjectValidationResult<ProjectDependencyInput> {
  const schema = z.object({
    taskId: z.string().uuid(),
    dependsOnTaskId: z.string().uuid(),
  }).strict().refine((value) => value.taskId !== value.dependsOnTaskId, "A task cannot depend on itself.");
  return parse(schema, input) as ProjectValidationResult<ProjectDependencyInput>;
}

export function wouldCreateDependencyCycle(
  edges: readonly { taskId: string; dependsOnTaskId: string }[],
  taskId: string,
  dependsOnTaskId: string
): boolean {
  if (taskId === dependsOnTaskId) return true;
  const blockers = new Map<string, string[]>();
  for (const edge of edges) {
    const current = blockers.get(edge.taskId) ?? [];
    current.push(edge.dependsOnTaskId);
    blockers.set(edge.taskId, current);
  }
  const visited = new Set<string>();
  const pending = [dependsOnTaskId];
  while (pending.length > 0) {
    const current = pending.pop();
    if (!current || visited.has(current)) continue;
    if (current === taskId) return true;
    visited.add(current);
    pending.push(...(blockers.get(current) ?? []));
  }
  return false;
}

function parse(schema: z.ZodType, input: unknown): ProjectValidationResult<unknown> {
  const result = schema.safeParse(input);
  if (result.success) return { ok: true, data: result.data };
  return {
    ok: false,
    issues: result.error.issues.map((issue) => ({
      path: issue.path.join("."),
      message: issue.message,
    })),
  };
}

function invalidObject(): ProjectValidationResult<never> {
  return { ok: false, issues: [{ path: "", message: "Request body must be a JSON object." }] };
}

export interface CreateProjectAnnouncementInput {
  readonly title: string;
  readonly body: string;
  readonly pinned?: boolean;
}

export interface UpdateProjectAnnouncementInput {
  readonly title?: string;
  readonly body?: string;
  readonly pinned?: boolean;
  readonly deleted?: boolean;
}

export function validateCreateProjectAnnouncement(input: unknown): ProjectValidationResult<CreateProjectAnnouncementInput> {
  const schema = z.object({
    title: trimmed(1, 200, "Announcement title"),
    body: z.string().trim().min(1, "Announcement body is required.").max(10000),
    pinned: z.boolean().optional(),
  }).strict();
  return parse(schema, input) as ProjectValidationResult<CreateProjectAnnouncementInput>;
}

export function validateUpdateProjectAnnouncement(input: unknown): ProjectValidationResult<UpdateProjectAnnouncementInput> {
  const schema = z.object({
    title: trimmed(1, 200, "Announcement title").optional(),
    body: z.string().trim().min(1).max(10000).optional(),
    pinned: z.boolean().optional(),
    deleted: z.boolean().optional(),
  }).strict().refine((value) => Object.keys(value).length > 0, "Provide at least one announcement field.");
  return parse(schema, input) as ProjectValidationResult<UpdateProjectAnnouncementInput>;
}

export interface CreateProjectDiscussionInput {
  readonly title: string;
  readonly taskId?: string;
}

export interface CreateProjectDiscussionMessageInput {
  readonly content: string;
  readonly parentMessageId?: string;
}

export function validateCreateProjectDiscussion(input: unknown): ProjectValidationResult<CreateProjectDiscussionInput> {
  const schema = z.object({
    title: trimmed(1, 200, "Discussion title"),
    taskId: z.string().uuid().optional(),
  }).strict();
  return parse(schema, input) as ProjectValidationResult<CreateProjectDiscussionInput>;
}

export function validateCreateProjectDiscussionMessage(input: unknown): ProjectValidationResult<CreateProjectDiscussionMessageInput> {
  const schema = z.object({
    content: z.string().trim().min(1, "Message is required.").max(10000),
    parentMessageId: z.string().uuid().optional(),
  }).strict();
  return parse(schema, input) as ProjectValidationResult<CreateProjectDiscussionMessageInput>;
}

export interface UpdateProjectDiscussionMessageInput {
  readonly content: string;
  readonly deleted?: boolean;
}

export function validateUpdateProjectDiscussionMessage(input: unknown): ProjectValidationResult<UpdateProjectDiscussionMessageInput> {
  const schema = z.object({
    content: z.string().trim().min(1).max(10000).optional(),
    deleted: z.boolean().optional(),
  }).strict().refine((value) => value.content !== undefined || value.deleted === true, "Provide message content or confirm deletion.");
  return parse(schema, input) as ProjectValidationResult<UpdateProjectDiscussionMessageInput>;
}
