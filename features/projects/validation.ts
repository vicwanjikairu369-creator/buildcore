import { z } from "zod";
import type { CreateProjectInput, UpdateProjectInput } from "./types";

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
