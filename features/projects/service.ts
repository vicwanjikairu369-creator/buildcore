import { createServerClient } from "@/lib/supabase/server";
import type { DatabaseRow } from "@/lib/supabase/row";
import { validateCreateProject, validateUpdateProject } from "./validation";
import type { CreateProjectInput, Project, ProjectActivityEvent, ProjectMember, UpdateProjectInput } from "./types";

export type ProjectServiceErrorCode =
  | "unauthenticated"
  | "forbidden"
  | "not-found"
  | "invalid-data"
  | "illegal-transition"
  | "database-error";

export interface ProjectServiceError {
  readonly ok: false;
  readonly code: ProjectServiceErrorCode;
  readonly message: string;
  readonly issues?: readonly { path: string; message: string }[];
}

export type ProjectServiceResult<T> =
  | { readonly ok: true; readonly data: T }
  | ProjectServiceError;

async function authUser() {
  const supabase = await createServerClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return { supabase, userId: null };
  return { supabase, userId: data.user.id };
}

function error(code: ProjectServiceErrorCode, message: string, issues?: readonly { path: string; message: string }[]): ProjectServiceError {
  return { ok: false, code, message, issues };
}

function mapProject(row: DatabaseRow): Project {
  return {
    id: String(row.id), ownerId: String(row.owner_id), title: String(row.title),
    referenceNumber: row.reference_number == null ? undefined : String(row.reference_number),
    category: String(row.category), description: String(row.description),
    objectives: row.objectives == null ? undefined : String(row.objectives),
    location: typeof row.location === "object" && row.location !== null ? row.location as Project["location"] : {},
    projectType: String(row.project_type),
    requiredExpertise: Array.isArray(row.required_expertise) ? row.required_expertise.map(String) : [],
    expectedStartDate: row.expected_start_date == null ? undefined : String(row.expected_start_date),
    targetCompletionDate: row.target_completion_date == null ? undefined : String(row.target_completion_date),
    estimatedBudgetMinor: typeof row.estimated_budget_minor === "number" ? row.estimated_budget_minor : undefined,
    budgetCurrency: row.budget_currency == null ? undefined : String(row.budget_currency),
    visibility: row.visibility as Project["visibility"], status: row.status as Project["status"],
    attachments: Array.isArray(row.attachments) ? row.attachments : [],
    createdAt: String(row.created_at), updatedAt: String(row.updated_at),
  };
}

export async function createProject(input: unknown): Promise<ProjectServiceResult<Project>> {
  const { supabase, userId } = await authUser();
  if (!userId) return error("unauthenticated", "You must be logged in to create a project.");

  const validation = validateCreateProject(input);
  if (!validation.ok) return error("invalid-data", "Please correct the project details.", validation.issues);

  const { data: roles } = await supabase.from("user_roles").select("role").eq("user_id", userId);
  const allowed = ["customer", "professional", "contractor", "administrator"];
  if (!roles?.some((row) => allowed.includes(String(row.role)))) {
    return error("forbidden", "Your account role cannot create projects.");
  }

  const data = validation.data as CreateProjectInput;
  const { data: inserted, error: insertError } = await supabase.from("projects").insert({
    owner_id: userId,
    title: data.title,
    reference_number: data.referenceNumber,
    category: data.category,
    description: data.description,
    objectives: data.objectives,
    location: data.location,
    project_type: data.projectType,
    required_expertise: data.requiredExpertise,
    expected_start_date: data.expectedStartDate,
    target_completion_date: data.targetCompletionDate,
    estimated_budget_minor: data.estimatedBudgetMinor,
    budget_currency: data.budgetCurrency,
    visibility: data.visibility,
  }).select("*").single();

  if (insertError || !inserted) return error("database-error", "Could not create the project.");

  await supabase.from("project_members").insert({
    project_id: inserted.id,
    user_id: userId,
    project_role: "project-owner",
    status: "active",
  });

  await supabase.from("project_activity_events").insert({
    project_id: inserted.id,
    actor_id: userId,
    event_type: "project-created",
    message: "Project created",
    metadata: {},
  });

  return { ok: true, data: mapProject(inserted as DatabaseRow) };
}

export async function listMyProjects(): Promise<ProjectServiceResult<readonly Project[]>> {
  const { supabase, userId } = await authUser();
  if (!userId) return error("unauthenticated", "You must be logged in.");

  const { data, error: queryError } = await supabase
    .from("projects")
    .select("*")
    .order("updated_at", { ascending: false });

  if (queryError) return error("database-error", "Could not load projects.");
  return { ok: true, data: (data ?? []).map((row) => mapProject(row as DatabaseRow)) };
}

export async function getProject(projectId: string): Promise<ProjectServiceResult<Project>> {
  if (!isUuid(projectId)) return error("invalid-data", "Invalid project ID.");
  const { supabase, userId } = await authUser();
  if (!userId) return error("unauthenticated", "You must be logged in.");

  const { data, error: queryError } = await supabase
    .from("projects")
    .select("*")
    .eq("id", projectId)
    .maybeSingle();

  if (queryError) return error("database-error", "Could not load the project.");
  if (!data) return error("not-found", "Project not found or not accessible.");
  return { ok: true, data: mapProject(data as DatabaseRow) };
}

export async function updateProject(projectId: string, input: unknown): Promise<ProjectServiceResult<Project>> {
  if (!isUuid(projectId)) return error("invalid-data", "Invalid project ID.");
  const { supabase, userId } = await authUser();
  if (!userId) return error("unauthenticated", "You must be logged in.");

  const validation = validateUpdateProject(input);
  if (!validation.ok) return error("invalid-data", "Please correct the project details.", validation.issues);

  const { data: current, error: fetchError } = await supabase
    .from("projects").select("owner_id,status").eq("id", projectId).maybeSingle();
  if (fetchError) return error("database-error", "Could not verify the project.");
  if (!current) return error("not-found", "Project not found or not accessible.");

  const { data: adminRows } = await supabase.from("user_roles").select("role").eq("user_id", userId).eq("role", "administrator");
  if (String(current.owner_id) !== userId && !(adminRows?.length)) {
    return error("forbidden", "Only the project owner or administrator can update this project.");
  }

  const data = validation.data as UpdateProjectInput;
  const updates: Record<string, unknown> = {};
  if (data.title !== undefined) updates.title = data.title;
  if (data.referenceNumber !== undefined) updates.reference_number = data.referenceNumber;
  if (data.category !== undefined) updates.category = data.category;
  if (data.description !== undefined) updates.description = data.description;
  if (data.objectives !== undefined) updates.objectives = data.objectives;
  if (data.location !== undefined) updates.location = data.location;
  if (data.projectType !== undefined) updates.project_type = data.projectType;
  if (data.requiredExpertise !== undefined) updates.required_expertise = data.requiredExpertise;
  if (data.expectedStartDate !== undefined) updates.expected_start_date = data.expectedStartDate;
  if (data.targetCompletionDate !== undefined) updates.target_completion_date = data.targetCompletionDate;
  if (data.visibility !== undefined) updates.visibility = data.visibility;
  if (data.status !== undefined) updates.status = data.status;
  if (data.estimatedBudgetMinor !== undefined) updates.estimated_budget_minor = data.estimatedBudgetMinor;
  if (data.budgetCurrency !== undefined) updates.budget_currency = data.budgetCurrency;

  if (Object.keys(updates).length === 0) return getProject(projectId);

  const { data: updated, error: updateError } = await supabase
    .from("projects").update(updates).eq("id", projectId).select("*").maybeSingle();
  if (updateError) {
    if (String(updateError.message).includes("Invalid project status transition")) {
      return error("illegal-transition", "This project status transition is not allowed.");
    }
    return error("database-error", "Could not update the project.");
  }
  if (!updated) return error("not-found", "Project not found or not accessible.");

  if (data.status !== undefined) {
    await supabase.from("project_activity_events").insert({
      project_id: projectId, actor_id: userId, event_type: "project-status-changed",
      message: `Project status changed to ${data.status}`, metadata: { previousStatus: current.status, status: data.status },
    });
  }

  return { ok: true, data: mapProject(updated as DatabaseRow) };
}

export async function listProjectMembers(projectId: string): Promise<ProjectServiceResult<readonly ProjectMember[]>> {
  if (!isUuid(projectId)) return error("invalid-data", "Invalid project ID.");
  const { supabase, userId } = await authUser();
  if (!userId) return error("unauthenticated", "You must be logged in.");

  const { data, error: queryError } = await supabase
    .from("project_members").select("*").eq("project_id", projectId).order("created_at");
  if (queryError) return error("database-error", "Could not load project members.");
  return { ok: true, data: (data ?? []).map((row) => ({
    id: String(row.id), projectId: String(row.project_id), userId: String(row.user_id),
    projectRole: String(row.project_role), invitedBy: row.invited_by == null ? undefined : String(row.invited_by),
    status: row.status as ProjectMember["status"], joinedAt: row.joined_at == null ? undefined : String(row.joined_at),
  })) };
}

export async function listProjectActivity(projectId: string): Promise<ProjectServiceResult<readonly ProjectActivityEvent[]>> {
  if (!isUuid(projectId)) return error("invalid-data", "Invalid project ID.");
  const { supabase, userId } = await authUser();
  if (!userId) return error("unauthenticated", "You must be logged in.");

  const { data, error: queryError } = await supabase
    .from("project_activity_events").select("*").eq("project_id", projectId).order("created_at", { ascending: false }).limit(50);
  if (queryError) return error("database-error", "Could not load project activity.");
  return { ok: true, data: (data ?? []).map((row) => ({
    id: String(row.id), projectId: String(row.project_id), actorId: row.actor_id == null ? undefined : String(row.actor_id),
    eventType: String(row.event_type), message: String(row.message),
    metadata: typeof row.metadata === "object" && row.metadata !== null ? row.metadata as Record<string, unknown> : {},
    createdAt: String(row.created_at),
  })) };
}

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}
