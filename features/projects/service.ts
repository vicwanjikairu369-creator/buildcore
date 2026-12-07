import { createServerClient } from "@/lib/supabase/server";
import type { DatabaseRow } from "@/lib/supabase/row";
import { validateCreateProject, validateCreateProjectInvitation, validateUpdateProject, validateUpdateProjectMember } from "./validation";
import type { CreateProjectInput, Project, ProjectActivityEvent, ProjectInvitation, ProjectMember, UpdateProjectInput } from "./types";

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

export async function createProjectInvitation(projectId: string, input: unknown): Promise<ProjectServiceResult<ProjectInvitation>> {
  if (!isUuid(projectId)) return error("invalid-data", "Invalid project ID.");
  const { supabase, userId } = await authUser();
  if (!userId) return error("unauthenticated", "You must be logged in.");
  const validation = validateCreateProjectInvitation(input);
  if (!validation.ok) return error("invalid-data", "Please correct the invitation details.", validation.issues);
  const { invitedUserId, projectRole } = validation.data;

  const { data: project, error: projectError } = await supabase.from("projects").select("owner_id").eq("id", projectId).maybeSingle();
  if (projectError) return error("database-error", "Could not verify the project.");
  if (!project) return error("not-found", "Project not found or not accessible.");
  if (String(project.owner_id) !== userId) return error("forbidden", "Only the project owner or administrator can invite members.");

  const { data: profile } = await supabase.from("profiles").select("id").eq("id", invitedUserId).maybeSingle();
  if (!profile) return error("invalid-data", "The invited account must have a BuildCore profile.");

  const expiresAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString();
  const { data: invitation, error: inviteError } = await supabase.from("project_invitations").insert({
    project_id: projectId,
    invited_user_id: invitedUserId,
    invited_by: userId,
    project_role: projectRole,
    expires_at: expiresAt,
  }).select("*").single();
  if (inviteError || !invitation) return error("database-error", "Could not create the project invitation.");

  await supabase.from("project_activity_events").insert({
    project_id: projectId,
    actor_id: userId,
    event_type: "member-invited",
    message: "Project invitation created",
    metadata: { invitationId: invitation.id, invitedUserId, projectRole },
  });
  return { ok: true, data: mapInvitation(invitation as DatabaseRow) };
}

export async function listProjectInvitations(projectId: string): Promise<ProjectServiceResult<readonly ProjectInvitation[]>> {
  if (!isUuid(projectId)) return error("invalid-data", "Invalid project ID.");
  const { supabase, userId } = await authUser();
  if (!userId) return error("unauthenticated", "You must be logged in.");
  const { data, error: queryError } = await supabase
    .from("project_invitations").select("*").eq("project_id", projectId).order("created_at", { ascending: false });
  if (queryError) return error("database-error", "Could not load project invitations.");
  return { ok: true, data: (data ?? []).map((row) => mapInvitation(row as DatabaseRow)) };
}

export async function respondToProjectInvitation(invitationId: string, status: "accepted" | "declined" | "cancelled"): Promise<ProjectServiceResult<ProjectInvitation>> {
  if (!isUuid(invitationId)) return error("invalid-data", "Invalid invitation ID.");
  const { supabase, userId } = await authUser();
  if (!userId) return error("unauthenticated", "You must be logged in.");

  const { data: invitation, error: fetchError } = await supabase
    .from("project_invitations").select("*").eq("id", invitationId).maybeSingle();
  if (fetchError) return error("database-error", "Could not verify the invitation.");
  if (!invitation) return error("not-found", "Invitation not found or not accessible.");
  if (invitation.status !== "pending") return error("illegal-transition", "This invitation has already been resolved.");
  if (new Date(String(invitation.expires_at)).getTime() <= Date.now()) return error("illegal-transition", "This invitation has expired.");

  if (status === "accepted") {
    const { data: accepted, error: rpcError } = await supabase.rpc("projectos_accept_invitation", { p_invitation_id: invitationId });
    if (rpcError || !accepted) return error("database-error", "Could not accept the invitation.");
    const { data: updated } = await supabase.from("project_invitations").select("*").eq("id", invitationId).single();
    return updated ? { ok: true, data: mapInvitation(updated as DatabaseRow) } : error("database-error", "Invitation was accepted but could not be reloaded.");
  }

  const { data: project } = await supabase.from("projects").select("owner_id").eq("id", invitation.project_id).maybeSingle();
  const isOwner = project && String(project.owner_id) === userId;
  if (status === "cancelled" && !isOwner) return error("forbidden", "Only the project owner can cancel an invitation.");
  if (status === "declined" && String(invitation.invited_user_id) !== userId) return error("forbidden", "Only the invited user can decline this invitation.");

  const { data: updated, error: updateError } = await supabase
    .from("project_invitations").update({ status, responded_at: new Date().toISOString() }).eq("id", invitationId).select("*").single();
  if (updateError || !updated) return error("database-error", "Could not update the invitation.");
  return { ok: true, data: mapInvitation(updated as DatabaseRow) };
}

export async function updateProjectMember(projectId: string, memberId: string, input: unknown): Promise<ProjectServiceResult<ProjectMember>> {
  if (!isUuid(projectId) || !isUuid(memberId)) return error("invalid-data", "Invalid project or member ID.");
  const { supabase, userId } = await authUser();
  if (!userId) return error("unauthenticated", "You must be logged in.");
  const validation = validateUpdateProjectMember(input);
  if (!validation.ok) return error("invalid-data", "Please correct the member details.", validation.issues);
  const role = validation.data.projectRole;
  const status = validation.data.status;

  const updates: Record<string, unknown> = {};
  if (role !== undefined) updates.project_role = role;
  if (status !== undefined) updates.status = status;
  const { data: member, error: updateError } = await supabase
    .from("project_members").update(updates).eq("id", memberId).eq("project_id", projectId).select("*").maybeSingle();
  if (updateError) return error("database-error", "Could not update the project member.");
  if (!member) return error("not-found", "Member not found or not accessible.");
  return { ok: true, data: {
    id: String(member.id), projectId: String(member.project_id), userId: String(member.user_id),
    projectRole: String(member.project_role), status: member.status as ProjectMember["status"],
  } };
}

export async function removeProjectMember(projectId: string, memberId: string): Promise<ProjectServiceResult<null>> {
  if (!isUuid(projectId) || !isUuid(memberId)) return error("invalid-data", "Invalid project or member ID.");
  const { supabase, userId } = await authUser();
  if (!userId) return error("unauthenticated", "You must be logged in.");
  const { error: deleteError } = await supabase.from("project_members").delete().eq("id", memberId).eq("project_id", projectId);
  if (deleteError) return error("database-error", "Could not remove the project member.");
  return { ok: true, data: null };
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

function mapInvitation(row: DatabaseRow): ProjectInvitation {
  return {
    id: String(row.id), projectId: String(row.project_id), invitedUserId: String(row.invited_user_id),
    invitedBy: String(row.invited_by), projectRole: String(row.project_role),
    status: row.status as ProjectInvitation["status"], expiresAt: String(row.expires_at),
    respondedAt: row.responded_at == null ? undefined : String(row.responded_at),
    createdAt: String(row.created_at),
  };
}

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}
