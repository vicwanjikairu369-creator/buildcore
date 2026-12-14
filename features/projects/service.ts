import { createServerClient } from "@/lib/supabase/server";
import type { DatabaseRow } from "@/lib/supabase/row";
import {
  validateCreateProject,
  validateCreateProjectInvitation,
  validateCreateProjectMilestone,
  validateCreateProjectAnnouncement,
  validateCreateProjectDiscussion,
  validateCreateProjectDiscussionMessage,
  validateCreateProjectDailyReport,
  validateUpdateProjectDailyReport,
  validateCreateProjectInspection,
  validateUpdateProjectInspection,
  validateCreateProjectFieldIssue,
  validateCreateProjectFieldRisk,
  validateCreateProjectPhase,
  validateCreateProjectTask,
  validateProjectDependency,
  validateUpdateProject,
  validateUpdateProjectMember,
  validateUpdateProjectMilestone,
  validateUpdateProjectAnnouncement,
  validateUpdateProjectDiscussionMessage,
  validateUpdateProjectPhase,
  validateUpdateProjectTask,
  wouldCreateDependencyCycle,
} from "./validation";
import type {
  CreateProjectInput,
  Project,
  ProjectActivityEvent,
  ProjectInvitation,
  ProjectMember,
  ProjectMilestone,
  ProjectPhase,
  ProjectPlanningData,
  ProjectProgress,
  ProjectTask,
  ProjectTaskDependency,
  ProjectAnnouncement,
  ProjectDocument,
  ProjectDocumentVersion,
  ProjectDiscussion,
  ProjectDiscussionMessage,
  ProjectDailyReport,
  ProjectInspection,
  ProjectFieldIssue,
  ProjectFieldRisk,
  UpdateProjectInput,
} from "./types";
import { normalizeRoles } from "@/lib/auth/roles";
import { resolvePermissionsFromRoles } from "@/lib/auth/permission-resolution";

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

async function isProjectOwnerOrAdministrator(
  supabase: Awaited<ReturnType<typeof createServerClient>>,
  projectId: string,
  userId: string
): Promise<{ ok: true } | { ok: false; code: "not-found" | "database-error" | "forbidden" }> {
  const { data: project, error: projectError } = await supabase
    .from("projects")
    .select("owner_id")
    .eq("id", projectId)
    .maybeSingle();

  if (projectError) return { ok: false, code: "database-error" };
  if (!project) return { ok: false, code: "not-found" };
  if (String(project.owner_id) === userId) return { ok: true };

  const { data: adminRows, error: roleError } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", userId)
    .eq("role", "administrator")
    .limit(1);

  if (roleError) return { ok: false, code: "database-error" };
  return adminRows && adminRows.length > 0
    ? { ok: true }
    : { ok: false, code: "forbidden" };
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
  const persistedRoles = normalizeRoles((roles ?? []).map((row) => row.role));
  const permissions = resolvePermissionsFromRoles(persistedRoles);
  if (!permissions.includes("projects.create")) {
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
  const { data: adminRows } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", userId)
    .eq("role", "administrator")
    .limit(1);
  if (String(project.owner_id) !== userId && !adminRows?.length) {
    return error("forbidden", "Only the project owner or administrator can invite members.");
  }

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
  await supabase.rpc("projectos_notify", {
    p_recipient_id: invitedUserId,
    p_project_id: projectId,
    p_category: "project",
    p_title: "Project invitation",
    p_description: "You were invited to join a project.",
    p_href: `/projects/${projectId}`,
    p_related_entity_id: invitation.id,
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
  let isAdministrator = false;
  if (status === "cancelled") {
    const { data: adminRows } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", userId)
      .eq("role", "administrator")
      .limit(1);
    isAdministrator = Boolean(adminRows?.length);
  }
  if (status === "cancelled" && !isOwner && !isAdministrator) return error("forbidden", "Only the project owner or administrator can cancel an invitation.");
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
  const access = await isProjectOwnerOrAdministrator(supabase, projectId, userId);
  if (!access.ok) {
    return access.code === "database-error"
      ? error("database-error", "Could not verify the project.")
      : access.code === "not-found"
        ? error("not-found", "Project not found or not accessible.")
        : error("forbidden", "Only the project owner or administrator can manage members.");
  }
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
  const access = await isProjectOwnerOrAdministrator(supabase, projectId, userId);
  if (!access.ok) {
    return access.code === "database-error"
      ? error("database-error", "Could not verify the project.")
      : access.code === "not-found"
        ? error("not-found", "Project not found or not accessible.")
        : error("forbidden", "Only the project owner or administrator can manage members.");
  }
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

function mapPhase(row: DatabaseRow): ProjectPhase {
  return {
    id: String(row.id),
    projectId: String(row.project_id),
    name: String(row.name),
    description: row.description == null ? undefined : String(row.description),
    status: row.status as ProjectPhase["status"],
    startDate: row.start_date == null ? undefined : String(row.start_date),
    endDate: row.end_date == null ? undefined : String(row.end_date),
    sortOrder: typeof row.sort_order === "number" ? row.sort_order : 0,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

function mapTask(row: DatabaseRow): ProjectTask {
  return {
    id: String(row.id),
    projectId: String(row.project_id),
    phaseId: row.phase_id == null ? undefined : String(row.phase_id),
    milestoneId: row.milestone_id == null ? undefined : String(row.milestone_id),
    title: String(row.title),
    description: row.description == null ? undefined : String(row.description),
    assigneeId: row.assignee_id == null ? undefined : String(row.assignee_id),
    priority: row.priority as ProjectTask["priority"],
    status: row.status as ProjectTask["status"],
    startDate: row.start_date == null ? undefined : String(row.start_date),
    deadline: row.deadline == null ? undefined : String(row.deadline),
    completedAt: row.completed_at == null ? undefined : String(row.completed_at),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

function mapMilestone(row: DatabaseRow): ProjectMilestone {
  return {
    id: String(row.id),
    projectId: String(row.project_id),
    phaseId: row.phase_id == null ? undefined : String(row.phase_id),
    title: String(row.title),
    description: row.description == null ? undefined : String(row.description),
    targetDate: String(row.target_date),
    status: row.status as ProjectMilestone["status"],
    completedAt: row.completed_at == null ? undefined : String(row.completed_at),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

function mapDependency(row: DatabaseRow): ProjectTaskDependency {
  return {
    id: String(row.id),
    projectId: String(row.project_id),
    taskId: String(row.task_id),
    dependsOnTaskId: String(row.depends_on_task_id),
    createdAt: String(row.created_at),
  };
}

async function recordPlanningActivity(
  supabase: Awaited<ReturnType<typeof createServerClient>>,
  projectId: string,
  actorId: string,
  eventType: string,
  message: string,
  metadata: Record<string, unknown>
) {
  await supabase.from("project_activity_events").insert({
    project_id: projectId,
    actor_id: actorId,
    event_type: eventType,
    message,
    metadata,
  });
}

export async function listProjectPlanning(projectId: string): Promise<ProjectServiceResult<ProjectPlanningData>> {
  if (!isUuid(projectId)) return error("invalid-data", "Invalid project ID.");
  const { supabase, userId } = await authUser();
  if (!userId) return error("unauthenticated", "You must be logged in.");

  const [phasesResult, tasksResult, milestonesResult, dependenciesResult] = await Promise.all([
    supabase.from("project_phases").select("*").eq("project_id", projectId).order("sort_order").order("created_at"),
    supabase.from("project_tasks").select("*").eq("project_id", projectId).order("created_at"),
    supabase.from("project_milestones").select("*").eq("project_id", projectId).order("target_date"),
    supabase.from("project_task_dependencies").select("*").eq("project_id", projectId).order("created_at"),
  ]);

  if (phasesResult.error || tasksResult.error || milestonesResult.error || dependenciesResult.error) {
    return error("database-error", "Could not load the project planning records.");
  }

  const phases = (phasesResult.data ?? []).map((row) => mapPhase(row as DatabaseRow));
  const tasks = (tasksResult.data ?? []).map((row) => mapTask(row as DatabaseRow));
  const milestones = (milestonesResult.data ?? []).map((row) => mapMilestone(row as DatabaseRow));
  const dependencies = (dependenciesResult.data ?? []).map((row) => mapDependency(row as DatabaseRow));
  const today = new Date().toISOString().slice(0, 10);
  const activeTasks = tasks.filter((task) => task.status !== "cancelled");
  const completedTasks = tasks.filter((task) => task.status === "completed").length;
  const overdueTasks = tasks.filter((task) =>
    task.deadline !== undefined
    && task.deadline < today
    && task.status !== "completed"
    && task.status !== "cancelled"
  ).length;
  const progress: ProjectProgress = {
    totalTasks: activeTasks.length,
    completedTasks,
    inProgressTasks: tasks.filter((task) => task.status === "in-progress").length,
    blockedTasks: tasks.filter((task) => task.status === "blocked").length,
    pendingTasks: tasks.filter((task) => task.status === "pending").length,
    cancelledTasks: tasks.filter((task) => task.status === "cancelled").length,
    overdueTasks,
    completionPercent: activeTasks.length === 0 ? 0 : Math.round((completedTasks / activeTasks.length) * 100),
    completedPhases: phases.filter((phase) => phase.status === "completed").length,
    totalPhases: phases.length,
    completedMilestones: milestones.filter((milestone) => milestone.status === "completed").length,
    totalMilestones: milestones.length,
  };

  return { ok: true, data: { phases, tasks, milestones, dependencies, progress } };
}

export async function createProjectPhase(projectId: string, input: unknown): Promise<ProjectServiceResult<ProjectPhase>> {
  if (!isUuid(projectId)) return error("invalid-data", "Invalid project ID.");
  const { supabase, userId } = await authUser();
  if (!userId) return error("unauthenticated", "You must be logged in.");
  const access = await isProjectOwnerOrAdministrator(supabase, projectId, userId);
  if (!access.ok) return planningAccessError(access);
  const validation = validateCreateProjectPhase(input);
  if (!validation.ok) return error("invalid-data", "Please correct the phase details.", validation.issues);
  const data = validation.data;
  const { data: inserted, error: insertError } = await supabase.from("project_phases").insert({
    project_id: projectId,
    name: data.name,
    description: data.description,
    status: data.status ?? "planned",
    start_date: data.startDate,
    end_date: data.endDate,
    sort_order: data.sortOrder ?? 0,
  }).select("*").single();
  if (insertError || !inserted) return error("database-error", "Could not create the project phase.");
  await recordPlanningActivity(supabase, projectId, userId, "project-phase-created", `Phase created: ${data.name}`, { phaseId: inserted.id });
  return { ok: true, data: mapPhase(inserted as DatabaseRow) };
}

export async function updateProjectPhase(projectId: string, phaseId: string, input: unknown): Promise<ProjectServiceResult<ProjectPhase>> {
  if (!isUuid(projectId) || !isUuid(phaseId)) return error("invalid-data", "Invalid project or phase ID.");
  const { supabase, userId } = await authUser();
  if (!userId) return error("unauthenticated", "You must be logged in.");
  const access = await isProjectOwnerOrAdministrator(supabase, projectId, userId);
  if (!access.ok) return planningAccessError(access);
  const validation = validateUpdateProjectPhase(input);
  if (!validation.ok) return error("invalid-data", "Please correct the phase details.", validation.issues);
  const data = validation.data;
  const updates: Record<string, unknown> = {};
  if (data.name !== undefined) updates.name = data.name;
  if (data.description !== undefined) updates.description = data.description;
  if (data.status !== undefined) updates.status = data.status;
  if (data.startDate !== undefined) updates.start_date = data.startDate;
  if (data.endDate !== undefined) updates.end_date = data.endDate;
  if (data.sortOrder !== undefined) updates.sort_order = data.sortOrder;
  const { data: updated, error: updateError } = await supabase
    .from("project_phases").update(updates).eq("id", phaseId).eq("project_id", projectId).select("*").maybeSingle();
  if (updateError) return error("database-error", "Could not update the project phase.");
  if (!updated) return error("not-found", "Phase not found or not accessible.");
  await recordPlanningActivity(supabase, projectId, userId, "project-phase-updated", `Phase updated: ${String(updated.name)}`, { phaseId });
  return { ok: true, data: mapPhase(updated as DatabaseRow) };
}

export async function reorderProjectPhases(projectId: string, input: unknown): Promise<ProjectServiceResult<readonly ProjectPhase[]>> {
  if (!isUuid(projectId)) return error("invalid-data", "Invalid project ID.");
  const { supabase, userId } = await authUser();
  if (!userId) return error("unauthenticated", "You must be logged in.");
  const access = await isProjectOwnerOrAdministrator(supabase, projectId, userId);
  if (!access.ok) return planningAccessError(access);
  const schema = validatePlanningReorder(input);
  if (!schema.ok) return error("invalid-data", "Please provide a valid phase order.", schema.issues);
  for (const item of schema.data) {
    const { error: updateError } = await supabase
      .from("project_phases").update({ sort_order: item.sortOrder }).eq("id", item.id).eq("project_id", projectId);
    if (updateError) return error("database-error", "Could not reorder project phases.");
  }
  await recordPlanningActivity(supabase, projectId, userId, "project-phases-reordered", "Project phases reordered", {});
  const { data: phases, error: queryError } = await supabase
    .from("project_phases").select("*").eq("project_id", projectId).order("sort_order").order("created_at");
  if (queryError) return error("database-error", "Could not reload project phases.");
  return { ok: true, data: (phases ?? []).map((row) => mapPhase(row as DatabaseRow)) };
}

function validatePlanningReorder(input: unknown): { ok: true; data: readonly { id: string; sortOrder: number }[] } | { ok: false; issues: readonly { path: string; message: string }[] } {
  if (!Array.isArray(input)) return { ok: false, issues: [{ path: "", message: "A phase order array is required." }] };
  const data: { id: string; sortOrder: number }[] = [];
  for (const [index, item] of input.entries()) {
    if (typeof item !== "object" || item === null) return { ok: false, issues: [{ path: String(index), message: "Invalid phase order item." }] };
    const value = item as Record<string, unknown>;
    if (typeof value.id !== "string" || !isUuid(value.id) || typeof value.sortOrder !== "number" || !Number.isInteger(value.sortOrder) || value.sortOrder < 0) {
      return { ok: false, issues: [{ path: String(index), message: "Each item requires a valid UUID and sort order." }] };
    }
    data.push({ id: value.id, sortOrder: value.sortOrder });
  }
  return { ok: true, data };
}

function planningAccessError(
  access: { ok: false; code: "not-found" | "database-error" | "forbidden" }
): ProjectServiceError {
  if (access.code === "database-error") return error("database-error", "Could not verify the project.");
  if (access.code === "not-found") return error("not-found", "Project not found or not accessible.");
  return error("forbidden", "Only the project owner or administrator can manage the project plan.");
}

export async function listProjectTasks(
  projectId: string,
  filters?: { status?: string; priority?: string; phaseId?: string; assigneeId?: string }
): Promise<ProjectServiceResult<readonly ProjectTask[]>> {
  if (!isUuid(projectId)) return error("invalid-data", "Invalid project ID.");
  const { supabase, userId } = await authUser();
  if (!userId) return error("unauthenticated", "You must be logged in.");
  let query = supabase.from("project_tasks").select("*").eq("project_id", projectId);
  if (filters?.status) query = query.eq("status", filters.status);
  if (filters?.priority) query = query.eq("priority", filters.priority);
  if (filters?.phaseId) query = query.eq("phase_id", filters.phaseId);
  if (filters?.assigneeId) query = query.eq("assignee_id", filters.assigneeId);
  const { data, error: queryError } = await query.order("created_at");
  if (queryError) return error("database-error", "Could not load project tasks.");
  return { ok: true, data: (data ?? []).map((row) => mapTask(row as DatabaseRow)) };
}

export async function createProjectTask(projectId: string, input: unknown): Promise<ProjectServiceResult<ProjectTask>> {
  if (!isUuid(projectId)) return error("invalid-data", "Invalid project ID.");
  const { supabase, userId } = await authUser();
  if (!userId) return error("unauthenticated", "You must be logged in.");
  const access = await isProjectOwnerOrAdministrator(supabase, projectId, userId);
  if (!access.ok) return planningAccessError(access);
  const validation = validateCreateProjectTask(input);
  if (!validation.ok) return error("invalid-data", "Please correct the task details.", validation.issues);
  const data = validation.data;
  const assigneeCheck = await validatePlanningAssignee(supabase, projectId, data.assigneeId, userId);
  if (!assigneeCheck.ok) return assigneeCheck.error;
  const associationCheck = await validatePlanningAssociations(supabase, projectId, data.phaseId, data.milestoneId);
  if (!associationCheck.ok) return associationCheck.error;
  const status = data.status ?? "pending";
  const { data: inserted, error: insertError } = await supabase.from("project_tasks").insert({
    project_id: projectId,
    phase_id: data.phaseId,
    milestone_id: data.milestoneId,
    title: data.title,
    description: data.description,
    assignee_id: data.assigneeId,
    priority: data.priority ?? "medium",
    status,
    start_date: data.startDate,
    deadline: data.deadline,
    completed_at: status === "completed" ? new Date().toISOString() : null,
  }).select("*").single();
  if (insertError) return error("database-error", "Could not create the project task.");
  await recordPlanningActivity(supabase, projectId, userId, "project-task-created", `Task created: ${data.title}`, { taskId: inserted.id });
  if (data.assigneeId && data.assigneeId !== userId) {
    await supabase.rpc("projectos_notify", {
      p_recipient_id: data.assigneeId,
      p_project_id: projectId,
      p_category: "project",
      p_title: "Task assigned",
      p_description: data.title,
      p_href: `/projects/${projectId}`,
      p_related_entity_id: inserted.id,
    });
  }
  return { ok: true, data: mapTask(inserted as DatabaseRow) };
}

export async function updateProjectTask(projectId: string, taskId: string, input: unknown): Promise<ProjectServiceResult<ProjectTask>> {
  if (!isUuid(projectId) || !isUuid(taskId)) return error("invalid-data", "Invalid project or task ID.");
  const { supabase, userId } = await authUser();
  if (!userId) return error("unauthenticated", "You must be logged in.");
  const access = await isProjectOwnerOrAdministrator(supabase, projectId, userId);
  if (!access.ok) return planningAccessError(access);
  const validation = validateUpdateProjectTask(input);
  if (!validation.ok) return error("invalid-data", "Please correct the task details.", validation.issues);
  const data = validation.data;
  const { data: current, error: fetchError } = await supabase
    .from("project_tasks").select("*").eq("id", taskId).eq("project_id", projectId).maybeSingle();
  if (fetchError) return error("database-error", "Could not verify the task.");
  if (!current) return error("not-found", "Task not found or not accessible.");
  if (data.assigneeId !== undefined) {
    const assigneeCheck = await validatePlanningAssignee(supabase, projectId, data.assigneeId, userId);
    if (!assigneeCheck.ok) return assigneeCheck.error;
  }
  if (data.phaseId !== undefined || data.milestoneId !== undefined) {
    const associationCheck = await validatePlanningAssociations(
      supabase,
      projectId,
      data.phaseId === undefined ? (current.phase_id == null ? undefined : String(current.phase_id)) : data.phaseId ?? undefined,
      data.milestoneId === undefined ? (current.milestone_id == null ? undefined : String(current.milestone_id)) : data.milestoneId ?? undefined
    );
    if (!associationCheck.ok) return associationCheck.error;
  }
  const updates: Record<string, unknown> = {};
  if (data.title !== undefined) updates.title = data.title;
  if (data.description !== undefined) updates.description = data.description;
  if (data.phaseId !== undefined) updates.phase_id = data.phaseId;
  if (data.milestoneId !== undefined) updates.milestone_id = data.milestoneId;
  if (data.assigneeId !== undefined) updates.assignee_id = data.assigneeId;
  if (data.priority !== undefined) updates.priority = data.priority;
  if (data.status !== undefined) updates.status = data.status;
  if (data.startDate !== undefined) updates.start_date = data.startDate;
  if (data.deadline !== undefined) updates.deadline = data.deadline;
  if (data.status === "completed") updates.completed_at = new Date().toISOString();
  if (data.status !== undefined && data.status !== "completed") updates.completed_at = null;
  const { data: updated, error: updateError } = await supabase
    .from("project_tasks").update(updates).eq("id", taskId).eq("project_id", projectId).select("*").maybeSingle();
  if (updateError) return error("database-error", "Could not update the project task.");
  if (!updated) return error("not-found", "Task not found or not accessible.");
  await recordPlanningActivity(supabase, projectId, userId, "project-task-updated", `Task updated: ${String(updated.title)}`, { taskId });
  if (data.assigneeId !== undefined && data.assigneeId && data.assigneeId !== userId) {
    await supabase.rpc("projectos_notify", {
      p_recipient_id: data.assigneeId,
      p_project_id: projectId,
      p_category: "project",
      p_title: "Task assignment updated",
      p_description: String(updated.title),
      p_href: `/projects/${projectId}`,
      p_related_entity_id: taskId,
    });
  }
  return { ok: true, data: mapTask(updated as DatabaseRow) };
}

async function validatePlanningAssignee(
  supabase: Awaited<ReturnType<typeof createServerClient>>,
  projectId: string,
  assigneeId: string | undefined | null,
  userId: string
): Promise<{ ok: true } | { ok: false; error: ProjectServiceError }> {
  if (!assigneeId) return { ok: true };
  const { data: project } = await supabase.from("projects").select("owner_id").eq("id", projectId).maybeSingle();
  if (project && String(project.owner_id) === assigneeId) return { ok: true };
  if (assigneeId === userId) {
    const { data: owner } = await supabase.from("projects").select("owner_id").eq("id", projectId).maybeSingle();
    if (owner && String(owner.owner_id) === userId) return { ok: true };
  }
  const { data: member, error: memberError } = await supabase
    .from("project_members")
    .select("id")
    .eq("project_id", projectId)
    .eq("user_id", assigneeId)
    .eq("status", "active")
    .maybeSingle();
  if (memberError) return { ok: false, error: error("database-error", "Could not verify the task assignee.") };
  if (!member) return { ok: false, error: error("invalid-data", "The assignee must be an active project member.") };
  return { ok: true };
}

async function validatePlanningAssociations(
  supabase: Awaited<ReturnType<typeof createServerClient>>,
  projectId: string,
  phaseId?: string,
  milestoneId?: string
): Promise<{ ok: true } | { ok: false; error: ProjectServiceError }> {
  if (phaseId) {
    const { data: phase, error: phaseError } = await supabase
      .from("project_phases").select("id").eq("id", phaseId).eq("project_id", projectId).maybeSingle();
    if (phaseError) return { ok: false, error: error("database-error", "Could not verify the project phase.") };
    if (!phase) return { ok: false, error: error("invalid-data", "The phase must belong to this project.") };
  }
  if (milestoneId) {
    const { data: milestone, error: milestoneError } = await supabase
      .from("project_milestones").select("id").eq("id", milestoneId).eq("project_id", projectId).maybeSingle();
    if (milestoneError) return { ok: false, error: error("database-error", "Could not verify the project milestone.") };
    if (!milestone) return { ok: false, error: error("invalid-data", "The milestone must belong to this project.") };
  }
  return { ok: true };
}

export async function createProjectMilestone(projectId: string, input: unknown): Promise<ProjectServiceResult<ProjectMilestone>> {
  if (!isUuid(projectId)) return error("invalid-data", "Invalid project ID.");
  const { supabase, userId } = await authUser();
  if (!userId) return error("unauthenticated", "You must be logged in.");
  const access = await isProjectOwnerOrAdministrator(supabase, projectId, userId);
  if (!access.ok) return planningAccessError(access);
  const validation = validateCreateProjectMilestone(input);
  if (!validation.ok) return error("invalid-data", "Please correct the milestone details.", validation.issues);
  const data = validation.data;
  const associationCheck = await validatePlanningAssociations(supabase, projectId, data.phaseId);
  if (!associationCheck.ok) return associationCheck.error;
  const status = data.status ?? "pending";
  const { data: inserted, error: insertError } = await supabase.from("project_milestones").insert({
    project_id: projectId,
    phase_id: data.phaseId,
    title: data.title,
    description: data.description,
    target_date: data.targetDate,
    status,
    completed_at: status === "completed" ? new Date().toISOString() : null,
  }).select("*").single();
  if (insertError) return error("database-error", "Could not create the project milestone.");
  await recordPlanningActivity(supabase, projectId, userId, "project-milestone-created", `Milestone created: ${data.title}`, { milestoneId: inserted.id });
  return { ok: true, data: mapMilestone(inserted as DatabaseRow) };
}

export async function updateProjectMilestone(projectId: string, milestoneId: string, input: unknown): Promise<ProjectServiceResult<ProjectMilestone>> {
  if (!isUuid(projectId) || !isUuid(milestoneId)) return error("invalid-data", "Invalid project or milestone ID.");
  const { supabase, userId } = await authUser();
  if (!userId) return error("unauthenticated", "You must be logged in.");
  const access = await isProjectOwnerOrAdministrator(supabase, projectId, userId);
  if (!access.ok) return planningAccessError(access);
  const validation = validateUpdateProjectMilestone(input);
  if (!validation.ok) return error("invalid-data", "Please correct the milestone details.", validation.issues);
  const data = validation.data;
  if (data.phaseId !== undefined) {
    const associationCheck = await validatePlanningAssociations(supabase, projectId, data.phaseId ?? undefined);
    if (!associationCheck.ok) return associationCheck.error;
  }
  const updates: Record<string, unknown> = {};
  if (data.title !== undefined) updates.title = data.title;
  if (data.description !== undefined) updates.description = data.description;
  if (data.phaseId !== undefined) updates.phase_id = data.phaseId;
  if (data.targetDate !== undefined) updates.target_date = data.targetDate;
  if (data.status !== undefined) updates.status = data.status;
  if (data.status === "completed") updates.completed_at = new Date().toISOString();
  if (data.status !== undefined && data.status !== "completed") updates.completed_at = null;
  const { data: updated, error: updateError } = await supabase
    .from("project_milestones").update(updates).eq("id", milestoneId).eq("project_id", projectId).select("*").maybeSingle();
  if (updateError) return error("database-error", "Could not update the project milestone.");
  if (!updated) return error("not-found", "Milestone not found or not accessible.");
  await recordPlanningActivity(supabase, projectId, userId, "project-milestone-updated", `Milestone updated: ${String(updated.title)}`, { milestoneId });
  return { ok: true, data: mapMilestone(updated as DatabaseRow) };
}

export async function listProjectMilestones(projectId: string): Promise<ProjectServiceResult<readonly ProjectMilestone[]>> {
  if (!isUuid(projectId)) return error("invalid-data", "Invalid project ID.");
  const { supabase, userId } = await authUser();
  if (!userId) return error("unauthenticated", "You must be logged in.");
  const { data, error: queryError } = await supabase
    .from("project_milestones").select("*").eq("project_id", projectId).order("target_date");
  if (queryError) return error("database-error", "Could not load project milestones.");
  return { ok: true, data: (data ?? []).map((row) => mapMilestone(row as DatabaseRow)) };
}

export async function listProjectDependencies(projectId: string): Promise<ProjectServiceResult<readonly ProjectTaskDependency[]>> {
  if (!isUuid(projectId)) return error("invalid-data", "Invalid project ID.");
  const { supabase, userId } = await authUser();
  if (!userId) return error("unauthenticated", "You must be logged in.");
  const { data, error: queryError } = await supabase
    .from("project_task_dependencies").select("*").eq("project_id", projectId).order("created_at");
  if (queryError) return error("database-error", "Could not load task dependencies.");
  return { ok: true, data: (data ?? []).map((row) => mapDependency(row as DatabaseRow)) };
}

export async function createProjectTaskDependency(projectId: string, input: unknown): Promise<ProjectServiceResult<ProjectTaskDependency>> {
  if (!isUuid(projectId)) return error("invalid-data", "Invalid project ID.");
  const { supabase, userId } = await authUser();
  if (!userId) return error("unauthenticated", "You must be logged in.");
  const access = await isProjectOwnerOrAdministrator(supabase, projectId, userId);
  if (!access.ok) return planningAccessError(access);
  const validation = validateProjectDependency(input);
  if (!validation.ok) return error("invalid-data", "Please correct the dependency.", validation.issues);
  const data = validation.data;
  const [taskResult, blockerResult, edgesResult] = await Promise.all([
    supabase.from("project_tasks").select("id").eq("id", data.taskId).eq("project_id", projectId).maybeSingle(),
    supabase.from("project_tasks").select("id").eq("id", data.dependsOnTaskId).eq("project_id", projectId).maybeSingle(),
    supabase.from("project_task_dependencies").select("task_id,depends_on_task_id").eq("project_id", projectId),
  ]);
  if (taskResult.error || blockerResult.error || edgesResult.error) return error("database-error", "Could not verify task dependencies.");
  if (!taskResult.data || !blockerResult.data) return error("invalid-data", "Both tasks must belong to this project.");
  const edges = (edgesResult.data ?? []).map((row) => ({
    taskId: String(row.task_id),
    dependsOnTaskId: String(row.depends_on_task_id),
  }));
  if (wouldCreateDependencyCycle(edges, data.taskId, data.dependsOnTaskId)) {
    return error("invalid-data", "This dependency would create a cycle.");
  }
  const { data: inserted, error: insertError } = await supabase
    .from("project_task_dependencies")
    .insert({ project_id: projectId, task_id: data.taskId, depends_on_task_id: data.dependsOnTaskId })
    .select("*")
    .single();
  if (insertError) {
    if (String(insertError.message).includes("duplicate")) return error("invalid-data", "This dependency already exists.");
    return error("database-error", "Could not create the task dependency.");
  }
  await recordPlanningActivity(supabase, projectId, userId, "project-task-dependency-created", "Task dependency created", {
    taskId: data.taskId,
    dependsOnTaskId: data.dependsOnTaskId,
  });
  return { ok: true, data: mapDependency(inserted as DatabaseRow) };
}

export async function removeProjectTaskDependency(projectId: string, dependencyId: string): Promise<ProjectServiceResult<null>> {
  if (!isUuid(projectId) || !isUuid(dependencyId)) return error("invalid-data", "Invalid project or dependency ID.");
  const { supabase, userId } = await authUser();
  if (!userId) return error("unauthenticated", "You must be logged in.");
  const access = await isProjectOwnerOrAdministrator(supabase, projectId, userId);
  if (!access.ok) return planningAccessError(access);
  const { error: deleteError } = await supabase
    .from("project_task_dependencies").delete().eq("id", dependencyId).eq("project_id", projectId);
  if (deleteError) return error("database-error", "Could not remove the task dependency.");
  await recordPlanningActivity(supabase, projectId, userId, "project-task-dependency-removed", "Task dependency removed", { dependencyId });
  return { ok: true, data: null };
}

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

function mapAnnouncement(row: DatabaseRow): ProjectAnnouncement {
  return {
    id: String(row.id),
    projectId: String(row.project_id),
    authorId: String(row.author_id),
    title: String(row.title),
    body: String(row.body),
    pinned: Boolean(row.pinned),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

function mapDocument(row: DatabaseRow): ProjectDocument {
  return {
    id: String(row.id),
    projectId: String(row.project_id),
    uploadedBy: String(row.uploaded_by),
    title: String(row.title),
    description: row.description == null ? undefined : String(row.description),
    category: row.category as ProjectDocument["category"],
    folder: row.folder == null ? undefined : String(row.folder),
    originalFilename: String(row.original_filename),
    storagePath: String(row.storage_path),
    mimeType: String(row.mime_type),
    sizeBytes: typeof row.size_bytes === "number" ? row.size_bytes : Number(row.size_bytes),
    currentVersion: typeof row.current_version === "number" ? row.current_version : Number(row.current_version),
    status: row.status as ProjectDocument["status"],
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

function mapDocumentVersion(row: DatabaseRow): ProjectDocumentVersion {
  return {
    id: String(row.id),
    documentId: String(row.document_id),
    projectId: String(row.project_id),
    uploadedBy: String(row.uploaded_by),
    version: typeof row.version === "number" ? row.version : Number(row.version),
    originalFilename: String(row.original_filename),
    storagePath: String(row.storage_path),
    mimeType: String(row.mime_type),
    sizeBytes: typeof row.size_bytes === "number" ? row.size_bytes : Number(row.size_bytes),
    description: row.description == null ? undefined : String(row.description),
    createdAt: String(row.created_at),
  };
}

export async function listProjectAnnouncements(
  projectId: string,
  limit = 20,
  offset = 0
): Promise<ProjectServiceResult<readonly ProjectAnnouncement[]>> {
  if (!isUuid(projectId)) return error("invalid-data", "Invalid project ID.");
  if (!Number.isInteger(limit) || limit < 1 || limit > 100 || !Number.isInteger(offset) || offset < 0) {
    return error("invalid-data", "Invalid pagination.");
  }
  const { supabase, userId } = await authUser();
  if (!userId) return error("unauthenticated", "You must be logged in.");
  const { data: member } = await supabase
    .from("project_members")
    .select("id")
    .eq("project_id", projectId)
    .eq("user_id", userId)
    .eq("status", "active")
    .maybeSingle();
  const { data: project } = await supabase.from("projects").select("owner_id").eq("id", projectId).maybeSingle();
  const isOwner = Boolean(project && String(project.owner_id) === userId);
  const { data: adminRows } = await supabase
    .from("user_roles").select("role").eq("user_id", userId).eq("role", "administrator").limit(1);
  if (!isOwner && !member && !adminRows?.length) return error("forbidden", "Project membership is required.");
  const { data, error: queryError } = await supabase
    .from("project_announcements")
    .select("*")
    .eq("project_id", projectId)
    .is("deleted_at", null)
    .order("pinned", { ascending: false })
    .order("created_at", { ascending: false })
    .range(offset, offset + limit - 1);
  if (queryError) return error("database-error", "Could not load project announcements.");
  return { ok: true, data: (data ?? []).map((row) => mapAnnouncement(row as DatabaseRow)) };
}

export async function createProjectAnnouncement(projectId: string, input: unknown): Promise<ProjectServiceResult<ProjectAnnouncement>> {
  if (!isUuid(projectId)) return error("invalid-data", "Invalid project ID.");
  const { supabase, userId } = await authUser();
  if (!userId) return error("unauthenticated", "You must be logged in.");
  const access = await isProjectOwnerOrAdministrator(supabase, projectId, userId);
  if (!access.ok) return access.code === "database-error"
    ? error("database-error", "Could not verify the project.")
    : access.code === "not-found"
      ? error("not-found", "Project not found or not accessible.")
      : error("forbidden", "Only the project owner or administrator can publish announcements.");
  const validation = validateCreateProjectAnnouncement(input);
  if (!validation.ok) return error("invalid-data", "Please correct the announcement.", validation.issues);
  const data = validation.data;
  const { data: inserted, error: insertError } = await supabase
    .from("project_announcements")
    .insert({ project_id: projectId, author_id: userId, title: data.title, body: data.body, pinned: data.pinned ?? false })
    .select("*")
    .single();
  if (insertError || !inserted) return error("database-error", "Could not create the project announcement.");
  await recordPlanningActivity(supabase, projectId, userId, "project-announcement-created", `Announcement created: ${data.title}`, { announcementId: inserted.id });
  const { data: projectMembers } = await supabase
    .from("project_members").select("user_id").eq("project_id", projectId).eq("status", "active");
  const recipients = new Set<string>([userId]);
  for (const member of projectMembers ?? []) recipients.add(String(member.user_id));
  for (const recipientId of recipients) {
    await supabase.rpc("projectos_notify", {
      p_recipient_id: recipientId,
      p_project_id: projectId,
      p_category: "announcement",
      p_title: data.title,
      p_description: "A new project announcement was published.",
      p_href: `/projects/${projectId}`,
      p_related_entity_id: inserted.id,
    });
  }
  return { ok: true, data: mapAnnouncement(inserted as DatabaseRow) };
}

export async function updateProjectAnnouncement(
  projectId: string,
  announcementId: string,
  input: unknown
): Promise<ProjectServiceResult<ProjectAnnouncement>> {
  if (!isUuid(projectId) || !isUuid(announcementId)) return error("invalid-data", "Invalid project or announcement ID.");
  const { supabase, userId } = await authUser();
  if (!userId) return error("unauthenticated", "You must be logged in.");
  const { data: current, error: fetchError } = await supabase
    .from("project_announcements").select("*").eq("id", announcementId).eq("project_id", projectId).is("deleted_at", null).maybeSingle();
  if (fetchError) return error("database-error", "Could not verify the announcement.");
  if (!current) return error("not-found", "Announcement not found or not accessible.");
  const { data: adminRows } = await supabase
    .from("user_roles").select("role").eq("user_id", userId).eq("role", "administrator").limit(1);
  if (String(current.author_id) !== userId && !adminRows?.length) {
    return error("forbidden", "Only the announcement author or administrator can edit it.");
  }
  const validation = validateUpdateProjectAnnouncement(input);
  if (!validation.ok) return error("invalid-data", "Please correct the announcement.", validation.issues);
  const data = validation.data;
  const updates: Record<string, unknown> = {};
  if (data.title !== undefined) updates.title = data.title;
  if (data.body !== undefined) updates.body = data.body;
  if (data.pinned !== undefined) updates.pinned = data.pinned;
  if (data.deleted === true) updates.deleted_at = new Date().toISOString();
  const { data: updated, error: updateError } = await supabase
    .from("project_announcements").update(updates).eq("id", announcementId).eq("project_id", projectId).select("*").maybeSingle();
  if (updateError) return error("database-error", "Could not update the announcement.");
  if (!updated) return error("not-found", "Announcement not found or not accessible.");
  await recordPlanningActivity(supabase, projectId, userId, data.deleted ? "project-announcement-deleted" : "project-announcement-updated", data.deleted ? "Announcement deleted" : `Announcement updated: ${String(updated.title)}`, { announcementId });
  return { ok: true, data: mapAnnouncement(updated as DatabaseRow) };
}

async function isActiveProjectParticipant(
  supabase: Awaited<ReturnType<typeof createServerClient>>,
  projectId: string,
  userId: string
): Promise<{ ok: true } | { ok: false; code: "not-found" | "database-error" | "forbidden" }> {
  const { data: project, error: projectError } = await supabase
    .from("projects").select("owner_id").eq("id", projectId).maybeSingle();
  if (projectError) return { ok: false, code: "database-error" };
  if (!project) return { ok: false, code: "not-found" };
  if (String(project.owner_id) === userId) return { ok: true };
  const { data: member, error: memberError } = await supabase
    .from("project_members").select("id").eq("project_id", projectId).eq("user_id", userId).eq("status", "active").maybeSingle();
  if (memberError) return { ok: false, code: "database-error" };
  if (member) return { ok: true };
  const { data: adminRows, error: roleError } = await supabase
    .from("user_roles").select("role").eq("user_id", userId).eq("role", "administrator").limit(1);
  if (roleError) return { ok: false, code: "database-error" };
  return adminRows && adminRows.length > 0 ? { ok: true } : { ok: false, code: "forbidden" };
}

export async function listProjectDiscussions(
  projectId: string,
  limit = 20,
  offset = 0
): Promise<ProjectServiceResult<readonly ProjectDiscussion[]>> {
  if (!isUuid(projectId)) return error("invalid-data", "Invalid project ID.");
  if (!Number.isInteger(limit) || limit < 1 || limit > 100 || !Number.isInteger(offset) || offset < 0) {
    return error("invalid-data", "Invalid pagination.");
  }
  const { supabase, userId } = await authUser();
  if (!userId) return error("unauthenticated", "You must be logged in.");
  const participant = await isActiveProjectParticipant(supabase, projectId, userId);
  if (!participant.ok) return participant.code === "database-error"
    ? error("database-error", "Could not verify project participation.")
    : participant.code === "not-found"
      ? error("not-found", "Project not found or not accessible.")
      : error("forbidden", "Project membership is required.");
  const { data: conversations, error: queryError } = await supabase
    .from("conversations")
    .select("id,title,created_by,created_at")
    .eq("context_type", "project")
    .eq("context_id", projectId)
    .is("archived_at", null)
    .order("created_at", { ascending: false })
    .range(offset, offset + limit - 1);
  if (queryError) return error("database-error", "Could not load project discussions.");
  const result: ProjectDiscussion[] = [];
  for (const conversation of conversations ?? []) {
    const { data: messages, error: messagesError } = await supabase
      .from("messages")
      .select("id,conversation_id,sender_id,content,parent_message_id,created_at,edited_at,deleted_at")
      .eq("conversation_id", conversation.id)
      .is("deleted_at", null)
      .order("created_at", { ascending: true })
      .limit(100);
    if (messagesError) return error("database-error", "Could not load discussion messages.");
    result.push({
      id: String(conversation.id),
      projectId,
      title: String(conversation.title ?? "Project discussion"),
      createdBy: String(conversation.created_by),
      createdAt: String(conversation.created_at),
      messages: (messages ?? []).map((message) => ({
        id: String(message.id),
        conversationId: String(message.conversation_id),
        senderId: String(message.sender_id),
        content: String(message.content),
        parentMessageId: message.parent_message_id == null ? undefined : String(message.parent_message_id),
        createdAt: String(message.created_at),
        editedAt: message.edited_at == null ? undefined : String(message.edited_at),
        deletedAt: message.deleted_at == null ? undefined : String(message.deleted_at),
      })),
    });
  }
  return { ok: true, data: result };
}

export async function createProjectDiscussion(projectId: string, input: unknown): Promise<ProjectServiceResult<ProjectDiscussion>> {
  if (!isUuid(projectId)) return error("invalid-data", "Invalid project ID.");
  const { supabase, userId } = await authUser();
  if (!userId) return error("unauthenticated", "You must be logged in.");
  const participant = await isActiveProjectParticipant(supabase, projectId, userId);
  if (!participant.ok) return participant.code === "database-error"
    ? error("database-error", "Could not verify project participation.")
    : participant.code === "not-found"
      ? error("not-found", "Project not found or not accessible.")
      : error("forbidden", "Project membership is required.");
  const validation = validateCreateProjectDiscussion(input);
  if (!validation.ok) return error("invalid-data", "Please correct the discussion.", validation.issues);
  const data = validation.data;
  if (data.taskId) {
    const { data: task, error: taskError } = await supabase
      .from("project_tasks").select("id").eq("id", data.taskId).eq("project_id", projectId).maybeSingle();
    if (taskError) return error("database-error", "Could not verify the task.");
    if (!task) return error("invalid-data", "The task must belong to this project.");
  }
  const contextType = data.taskId ? "project-task" : "project";
  const contextId = data.taskId ?? projectId;
  const { data: conversation, error: conversationError } = await supabase
    .from("conversations")
    .insert({ type: "group", title: data.title, created_by: userId, context_type: contextType, context_id: contextId })
    .select("id,title,created_by,created_at")
    .single();
  if (conversationError || !conversation) return error("database-error", "Could not create the discussion.");
  const { error: memberError } = await supabase
    .from("conversation_members")
    .insert({ conversation_id: conversation.id, user_id: userId, role: "owner", status: "active" });
  if (memberError) return error("database-error", "Discussion was created but membership could not be established.");
  await recordPlanningActivity(supabase, projectId, userId, "project-discussion-created", `Discussion created: ${data.title}`, {
    conversationId: conversation.id,
    taskId: data.taskId,
  });
  return {
    ok: true,
    data: {
      id: String(conversation.id),
      projectId,
      title: String(conversation.title),
      createdBy: String(conversation.created_by),
      createdAt: String(conversation.created_at),
      messages: [],
    },
  };
}

export async function sendProjectDiscussionMessage(
  projectId: string,
  conversationId: string,
  input: unknown
): Promise<ProjectServiceResult<ProjectDiscussionMessage>> {
  if (!isUuid(projectId) || !isUuid(conversationId)) return error("invalid-data", "Invalid project or conversation ID.");
  const { supabase, userId } = await authUser();
  if (!userId) return error("unauthenticated", "You must be logged in.");
  const participant = await isActiveProjectParticipant(supabase, projectId, userId);
  if (!participant.ok) return error("forbidden", "Project membership is required.");
  const validation = validateCreateProjectDiscussionMessage(input);
  if (!validation.ok) return error("invalid-data", "Please correct the message.", validation.issues);
  const data = validation.data;
  const { data: conversation, error: conversationError } = await supabase
    .from("conversations").select("id,context_type,context_id").eq("id", conversationId).maybeSingle();
  if (conversationError) return error("database-error", "Could not verify the discussion.");
  if (!conversation) return error("not-found", "Discussion not found or not accessible.");
  const belongs = conversation.context_type === "project"
    ? String(conversation.context_id) === projectId
    : conversation.context_type === "project-task"
      ? await projectTaskMatches(supabase, projectId, String(conversation.context_id))
      : false;
  if (!belongs) return error("forbidden", "Discussion does not belong to this project.");
  if (data.parentMessageId) {
    const { data: parent, error: parentError } = await supabase
      .from("messages").select("id").eq("id", data.parentMessageId).eq("conversation_id", conversationId).maybeSingle();
    if (parentError) return error("database-error", "Could not verify the reply target.");
    if (!parent) return error("invalid-data", "The reply target must belong to this discussion.");
  }
  const { data: inserted, error: insertError } = await supabase
    .from("messages")
    .insert({
      conversation_id: conversationId,
      sender_id: userId,
      content: data.content,
      message_type: "text",
      parent_message_id: data.parentMessageId,
    })
    .select("id,conversation_id,sender_id,content,parent_message_id,created_at,edited_at,deleted_at")
    .single();
  if (insertError || !inserted) return error("database-error", "Could not send the discussion message.");
  await recordPlanningActivity(supabase, projectId, userId, data.parentMessageId ? "project-discussion-replied" : "project-discussion-message-created", data.parentMessageId ? "Discussion reply posted" : "Discussion message posted", {
    conversationId,
    messageId: inserted.id,
  });
  const { data: members } = await supabase
    .from("conversation_members").select("user_id").eq("conversation_id", conversationId).eq("status", "active");
  for (const member of members ?? []) {
    const recipientId = String(member.user_id);
    if (recipientId === userId) continue;
    await supabase.rpc("projectos_notify", {
      p_recipient_id: recipientId,
      p_project_id: projectId,
      p_category: "message",
      p_title: data.parentMessageId ? "New reply" : "New project discussion message",
      p_description: "A participant added to the project discussion.",
      p_href: `/projects/${projectId}`,
      p_related_entity_id: inserted.id,
    });
  }
  return {
    ok: true,
    data: {
      id: String(inserted.id),
      conversationId: String(inserted.conversation_id),
      senderId: String(inserted.sender_id),
      content: String(inserted.content),
      parentMessageId: inserted.parent_message_id == null ? undefined : String(inserted.parent_message_id),
      createdAt: String(inserted.created_at),
      editedAt: inserted.edited_at == null ? undefined : String(inserted.edited_at),
      deletedAt: inserted.deleted_at == null ? undefined : String(inserted.deleted_at),
    },
  };
}

async function projectTaskMatches(
  supabase: Awaited<ReturnType<typeof createServerClient>>,
  projectId: string,
  taskId: string
): Promise<boolean> {
  const { data } = await supabase
    .from("project_tasks").select("id").eq("id", taskId).eq("project_id", projectId).maybeSingle();
  return Boolean(data);
}

export async function updateProjectDiscussionMessage(
  projectId: string,
  conversationId: string,
  messageId: string,
  input: unknown
): Promise<ProjectServiceResult<ProjectDiscussionMessage>> {
  if (!isUuid(projectId) || !isUuid(conversationId) || !isUuid(messageId)) {
    return error("invalid-data", "Invalid project, conversation, or message ID.");
  }
  const { supabase, userId } = await authUser();
  if (!userId) return error("unauthenticated", "You must be logged in.");
  const validation = validateUpdateProjectDiscussionMessage(input);
  if (!validation.ok) return error("invalid-data", "Please correct the message.", validation.issues);
  const data = validation.data;
  const updates: Record<string, unknown> = {};
  if (data.content !== undefined) updates.content = data.content;
  if (data.deleted === true) updates.deleted_at = new Date().toISOString();
  const { data: updated, error: updateError } = await supabase
    .from("messages")
    .update(updates)
    .eq("id", messageId)
    .eq("conversation_id", conversationId)
    .eq("sender_id", userId)
    .select("id,conversation_id,sender_id,content,parent_message_id,created_at,edited_at,deleted_at")
    .maybeSingle();
  if (updateError) return error("database-error", "Could not update the discussion message.");
  if (!updated) return error("forbidden", "Only the message author can edit or delete it.");
  await recordPlanningActivity(supabase, projectId, userId, data.deleted ? "project-discussion-message-deleted" : "project-discussion-message-edited", data.deleted ? "Discussion message deleted" : "Discussion message edited", { conversationId, messageId });
  return {
    ok: true,
    data: {
      id: String(updated.id),
      conversationId: String(updated.conversation_id),
      senderId: String(updated.sender_id),
      content: String(updated.content),
      parentMessageId: updated.parent_message_id == null ? undefined : String(updated.parent_message_id),
      createdAt: String(updated.created_at),
      editedAt: updated.edited_at == null ? undefined : String(updated.edited_at),
      deletedAt: updated.deleted_at == null ? undefined : String(updated.deleted_at),
    },
  };
}

export async function listProjectDocuments(
  projectId: string,
  filters?: { category?: string; folder?: string; search?: string; sort?: "newest" | "oldest" | "title" },
  limit = 50,
  offset = 0
): Promise<ProjectServiceResult<readonly ProjectDocument[]>> {
  if (!isUuid(projectId)) return error("invalid-data", "Invalid project ID.");
  if (!Number.isInteger(limit) || limit < 1 || limit > 100 || !Number.isInteger(offset) || offset < 0) {
    return error("invalid-data", "Invalid pagination.");
  }
  const { supabase, userId } = await authUser();
  if (!userId) return error("unauthenticated", "You must be logged in.");
  const participant = await isActiveProjectParticipant(supabase, projectId, userId);
  if (!participant.ok) return participant.code === "forbidden"
    ? error("forbidden", "Project membership is required.")
    : participant.code === "not-found"
      ? error("not-found", "Project not found or not accessible.")
      : error("database-error", "Could not verify project participation.");
  let query = supabase
    .from("project_documents")
    .select("*")
    .eq("project_id", projectId)
    .is("deleted_at", null);
  if (filters?.category) query = query.eq("category", filters.category);
  if (filters?.folder) query = query.eq("folder", filters.folder);
  if (filters?.search) query = query.or(`title.ilike.%${filters.search.replace(/[%_,]/g, "")}%,original_filename.ilike.%${filters.search.replace(/[%_,]/g, "")}%`);
  if (filters?.sort === "title") query = query.order("title", { ascending: true });
  else if (filters?.sort === "oldest") query = query.order("created_at", { ascending: true });
  else query = query.order("created_at", { ascending: false });
  const { data, error: queryError } = await query.range(offset, offset + limit - 1);
  if (queryError) return error("database-error", "Could not load project documents.");
  return { ok: true, data: (data ?? []).map((row) => mapDocument(row as DatabaseRow)) };
}

const DOCUMENT_MIME_TYPES = new Set([
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.ms-powerpoint",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  "image/jpeg",
  "image/png",
  "image/webp",
  "text/plain",
  "text/csv",
  "application/zip",
]);

interface DocumentUploadInput {
  readonly title: string;
  readonly description?: string;
  readonly category: "plan" | "drawing" | "contract" | "report" | "permit" | "photo" | "other";
  readonly folder?: string;
  readonly filename: string;
  readonly mimeType: string;
  readonly sizeBytes: number;
  readonly bytes: Uint8Array;
}

export async function createProjectDocument(
  projectId: string,
  input: DocumentUploadInput
): Promise<ProjectServiceResult<ProjectDocument>> {
  if (!isUuid(projectId)) return error("invalid-data", "Invalid project ID.");
  if (!input || typeof input !== "object") return error("invalid-data", "Document upload data is required.");
  if (!input.title.trim() || input.title.trim().length > 200) return error("invalid-data", "Document title must contain 1–200 characters.");
  if (input.description && input.description.length > 3000) return error("invalid-data", "Document description is too long.");
  if (!["plan", "drawing", "contract", "report", "permit", "photo", "other"].includes(input.category)) {
    return error("invalid-data", "Invalid document category.");
  }
  if (input.folder && input.folder.length > 200) return error("invalid-data", "Folder name is too long.");
  if (!input.filename || input.filename.length > 255) return error("invalid-data", "Invalid document filename.");
  if (!DOCUMENT_MIME_TYPES.has(input.mimeType)) return error("invalid-data", "This file type is not allowed.");
  if (!Number.isInteger(input.sizeBytes) || input.sizeBytes < 1 || input.sizeBytes > 20971520) {
    return error("invalid-data", "File size must be between 1 byte and 20 MB.");
  }
  const { supabase, userId } = await authUser();
  if (!userId) return error("unauthenticated", "You must be logged in.");
  const participant = await isActiveProjectParticipant(supabase, projectId, userId);
  if (!participant.ok) return participant.code === "forbidden"
    ? error("forbidden", "Only active project participants can upload documents.")
    : participant.code === "not-found"
      ? error("not-found", "Project not found or not accessible.")
      : error("database-error", "Could not verify project participation.");
  const documentId = crypto.randomUUID();
  const safeFilename = input.filename.replace(/[^a-zA-Z0-9_.-]/g, "_");
  const storagePath = `${projectId}/${documentId}/v1/${safeFilename}`;
  const { data: inserted, error: insertError } = await supabase
    .from("project_documents")
    .insert({
      id: documentId,
      project_id: projectId,
      uploaded_by: userId,
      title: input.title.trim(),
      description: input.description?.trim() || null,
      category: input.category,
      folder: input.folder?.trim() || null,
      original_filename: input.filename,
      storage_path: storagePath,
      mime_type: input.mimeType,
      size_bytes: input.sizeBytes,
      current_version: 1,
      status: "active",
    })
    .select("*")
    .single();
  if (insertError || !inserted) return error("database-error", "Could not create the document record.");
  const { error: uploadError } = await supabase.storage
    .from("project-documents")
    .upload(storagePath, input.bytes, { contentType: input.mimeType, upsert: false });
  if (uploadError) {
    await supabase.from("project_documents").delete().eq("id", documentId).eq("project_id", projectId);
    return error("database-error", "Could not upload the document.");
  }
  const { error: versionError } = await supabase.from("project_document_versions").insert({
    document_id: documentId,
    project_id: projectId,
    uploaded_by: userId,
    version: 1,
    original_filename: input.filename,
    storage_path: storagePath,
    mime_type: input.mimeType,
    size_bytes: input.sizeBytes,
    description: input.description?.trim() || null,
  });
  if (versionError) return error("database-error", "File uploaded but version metadata could not be saved.");
  await recordPlanningActivity(supabase, projectId, userId, "project-document-uploaded", `Document uploaded: ${input.title.trim()}`, { documentId });
  const { data: projectMembers } = await supabase
    .from("project_members").select("user_id").eq("project_id", projectId).eq("status", "active");
  for (const member of projectMembers ?? []) {
    const recipientId = String(member.user_id);
    if (recipientId === userId) continue;
    await supabase.rpc("projectos_notify", {
      p_recipient_id: recipientId,
      p_project_id: projectId,
      p_category: "project",
      p_title: "New project document",
      p_description: input.title.trim(),
      p_href: `/projects/${projectId}`,
      p_related_entity_id: documentId,
    });
  }
  return { ok: true, data: mapDocument(inserted as DatabaseRow) };
}

export async function listProjectDocumentVersions(
  projectId: string,
  documentId: string
): Promise<ProjectServiceResult<readonly ProjectDocumentVersion[]>> {
  if (!isUuid(projectId) || !isUuid(documentId)) return error("invalid-data", "Invalid project or document ID.");
  const { supabase, userId } = await authUser();
  if (!userId) return error("unauthenticated", "You must be logged in.");
  const participant = await isActiveProjectParticipant(supabase, projectId, userId);
  if (!participant.ok) return error("forbidden", "Project membership is required.");
  const { data, error: queryError } = await supabase
    .from("project_document_versions")
    .select("*")
    .eq("project_id", projectId)
    .eq("document_id", documentId)
    .order("version", { ascending: false });
  if (queryError) return error("database-error", "Could not load document versions.");
  return { ok: true, data: (data ?? []).map((row) => mapDocumentVersion(row as DatabaseRow)) };
}

export async function createProjectDocumentSignedDownload(
  projectId: string,
  documentId: string,
  versionId?: string
): Promise<ProjectServiceResult<{ url: string; expiresAt: string }>> {
  if (!isUuid(projectId) || !isUuid(documentId) || (versionId && !isUuid(versionId))) {
    return error("invalid-data", "Invalid project, document, or version ID.");
  }
  const { supabase, userId } = await authUser();
  if (!userId) return error("unauthenticated", "You must be logged in.");
  const participant = await isActiveProjectParticipant(supabase, projectId, userId);
  if (!participant.ok) return error("forbidden", "Project membership is required.");
  let storagePath: string | null = null;
  if (versionId) {
    const { data: version, error: versionError } = await supabase
      .from("project_document_versions").select("storage_path").eq("id", versionId).eq("document_id", documentId).eq("project_id", projectId).maybeSingle();
    if (versionError) return error("database-error", "Could not verify the document version.");
    storagePath = version?.storage_path ? String(version.storage_path) : null;
  } else {
    const { data: document, error: documentError } = await supabase
      .from("project_documents").select("storage_path").eq("id", documentId).eq("project_id", projectId).is("deleted_at", null).maybeSingle();
    if (documentError) return error("database-error", "Could not verify the document.");
    storagePath = document?.storage_path ? String(document.storage_path) : null;
  }
  if (!storagePath) return error("not-found", "Document not found or not accessible.");
  const expiresIn = 300;
  const { data, error: signedError } = await supabase.storage
    .from("project-documents")
    .createSignedUrl(storagePath, expiresIn);
  if (signedError || !data?.signedUrl) return error("database-error", "Could not create a secure download.");
  return {
    ok: true,
    data: {
      url: data.signedUrl,
      expiresAt: new Date(Date.now() + expiresIn * 1000).toISOString(),
    },
  };
}

export async function addProjectDocumentVersion(
  projectId: string,
  documentId: string,
  input: DocumentUploadInput
): Promise<ProjectServiceResult<ProjectDocumentVersion>> {
  if (!isUuid(projectId) || !isUuid(documentId)) return error("invalid-data", "Invalid project or document ID.");
  if (!input || input.sizeBytes > 20971520 || !DOCUMENT_MIME_TYPES.has(input.mimeType)) {
    return error("invalid-data", "Invalid document version.");
  }
  const { supabase, userId } = await authUser();
  if (!userId) return error("unauthenticated", "You must be logged in.");
  const participant = await isActiveProjectParticipant(supabase, projectId, userId);
  if (!participant.ok) return error("forbidden", "Only active project participants can add document versions.");
  const { data: document, error: documentError } = await supabase
    .from("project_documents").select("*").eq("id", documentId).eq("project_id", projectId).is("deleted_at", null).maybeSingle();
  if (documentError) return error("database-error", "Could not verify the document.");
  if (!document) return error("not-found", "Document not found or not accessible.");
  const nextVersion = Number(document.current_version) + 1;
  const safeFilename = input.filename.replace(/[^a-zA-Z0-9_.-]/g, "_");
  const storagePath = `${projectId}/${documentId}/v${nextVersion}/${safeFilename}`;
  const { error: uploadError } = await supabase.storage
    .from("project-documents")
    .upload(storagePath, input.bytes, { contentType: input.mimeType, upsert: false });
  if (uploadError) return error("database-error", "Could not upload the document version.");
  const { data: inserted, error: insertError } = await supabase
    .from("project_document_versions")
    .insert({
      document_id: documentId,
      project_id: projectId,
      uploaded_by: userId,
      version: nextVersion,
      original_filename: input.filename,
      storage_path: storagePath,
      mime_type: input.mimeType,
      size_bytes: input.sizeBytes,
      description: input.description?.trim() || null,
    })
    .select("*")
    .single();
  if (insertError) {
    await supabase.storage.from("project-documents").remove([storagePath]);
    return error("database-error", "Could not save document version metadata.");
  }
  const { error: updateError } = await supabase
    .from("project_documents")
    .update({
      storage_path: storagePath,
      mime_type: input.mimeType,
      size_bytes: input.sizeBytes,
      original_filename: input.filename,
      current_version: nextVersion,
    })
    .eq("id", documentId)
    .eq("project_id", projectId);
  if (updateError) return error("database-error", "Version uploaded but the document could not be updated.");
  await recordPlanningActivity(supabase, projectId, userId, "project-document-version-added", `Document version ${nextVersion} uploaded`, { documentId, versionId: inserted.id });
  return { ok: true, data: mapDocumentVersion(inserted as DatabaseRow) };
}

function mapDailyReport(row: DatabaseRow): ProjectDailyReport {
  return {
    id: String(row.id),
    projectId: String(row.project_id),
    reportDate: String(row.report_date),
    authorId: String(row.author_id),
    phaseId: row.phase_id == null ? undefined : String(row.phase_id),
    workCompleted: String(row.work_completed),
    workPlanned: row.work_planned == null ? undefined : String(row.work_planned),
    siteConditions: row.site_conditions == null ? undefined : String(row.site_conditions),
    labourSummary: typeof row.labour_summary === "object" && row.labour_summary !== null ? row.labour_summary as Record<string, unknown> : {},
    equipmentSummary: typeof row.equipment_summary === "object" && row.equipment_summary !== null ? row.equipment_summary as Record<string, unknown> : {},
    materialUsage: Array.isArray(row.material_usage) ? row.material_usage as Record<string, unknown>[] : [],
    delays: row.delays == null ? undefined : String(row.delays),
    supervisorObservations: row.supervisor_observations == null ? undefined : String(row.supervisor_observations),
    status: row.status as ProjectDailyReport["status"],
    submittedAt: row.submitted_at == null ? undefined : String(row.submitted_at),
    reviewedBy: row.reviewed_by == null ? undefined : String(row.reviewed_by),
    reviewedAt: row.reviewed_at == null ? undefined : String(row.reviewed_at),
    approvedBy: row.approved_by == null ? undefined : String(row.approved_by),
    approvedAt: row.approved_at == null ? undefined : String(row.approved_at),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export async function listProjectDailyReports(projectId: string): Promise<ProjectServiceResult<readonly ProjectDailyReport[]>> {
  if (!isUuid(projectId)) return error("invalid-data", "Invalid project ID.");
  const { supabase, userId } = await authUser();
  if (!userId) return error("unauthenticated", "You must be logged in.");
  const participant = await isActiveProjectParticipant(supabase, projectId, userId);
  if (!participant.ok) return error("forbidden", "Project membership is required.");
  const { data, error: queryError } = await supabase
    .from("project_daily_reports")
    .select("*")
    .eq("project_id", projectId)
    .order("report_date", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(100);
  if (queryError) return error("database-error", "Could not load daily reports.");
  return { ok: true, data: (data ?? []).map((row) => mapDailyReport(row as DatabaseRow)) };
}

export async function createProjectDailyReport(projectId: string, input: unknown): Promise<ProjectServiceResult<ProjectDailyReport>> {
  if (!isUuid(projectId)) return error("invalid-data", "Invalid project ID.");
  const { supabase, userId } = await authUser();
  if (!userId) return error("unauthenticated", "You must be logged in.");
  const participant = await isActiveProjectParticipant(supabase, projectId, userId);
  if (!participant.ok) return error("forbidden", "Project membership is required.");
  const validation = validateCreateProjectDailyReport(input);
  if (!validation.ok) return error("invalid-data", "Please correct the daily report.", validation.issues);
  const data = validation.data;
  const status = data.status ?? "draft";
  const { data: inserted, error: insertError } = await supabase
    .from("project_daily_reports")
    .insert({
      project_id: projectId,
      report_date: data.reportDate,
      author_id: userId,
      phase_id: data.phaseId ?? null,
      work_completed: data.workCompleted,
      work_planned: data.workPlanned ?? null,
      site_conditions: data.siteConditions ?? null,
      labour_summary: data.labourSummary ?? {},
      equipment_summary: data.equipmentSummary ?? {},
      material_usage: data.materialUsage ?? [],
      delays: data.delays ?? null,
      supervisor_observations: data.supervisorObservations ?? null,
      status,
      submitted_at: status === "submitted" ? new Date().toISOString() : null,
    })
    .select("*")
    .single();
  if (insertError) {
    if (String(insertError.message).includes("duplicate")) return error("invalid-data", "A report already exists for this date.");
    return error("database-error", "Could not create the daily report.");
  }
  await recordPlanningActivity(supabase, projectId, userId, "project-daily-report-created", `Daily site report created for ${data.reportDate}`, { reportId: inserted.id });
  return { ok: true, data: mapDailyReport(inserted as DatabaseRow) };
}

export async function updateProjectDailyReport(projectId: string, reportId: string, input: unknown): Promise<ProjectServiceResult<ProjectDailyReport>> {
  if (!isUuid(projectId) || !isUuid(reportId)) return error("invalid-data", "Invalid project or report ID.");
  const { supabase, userId } = await authUser();
  if (!userId) return error("unauthenticated", "You must be logged in.");
  const validation = validateUpdateProjectDailyReport(input);
  if (!validation.ok) return error("invalid-data", "Please correct the daily report.", validation.issues);
  const { data: current, error: fetchError } = await supabase
    .from("project_daily_reports")
    .select("*")
    .eq("id", reportId)
    .eq("project_id", projectId)
    .maybeSingle();
  if (fetchError) return error("database-error", "Could not verify the daily report.");
  if (!current) return error("not-found", "Daily report not found.");
  const access = await isProjectOwnerOrAdministrator(supabase, projectId, userId);
  const isAuthor = String(current.author_id) === userId;
  if (!isAuthor && !access.ok) return error("forbidden", "Only the report author, project owner or administrator can update this report.");
  const data = validation.data;
  if (data.status === "reviewed" || data.status === "approved") {
    if (!access.ok) return error("forbidden", "Only the project owner or administrator can review or approve reports.");
  }
  if (String(current.status) === "approved" && isAuthor) return error("illegal-transition", "Approved reports cannot be edited.");
  const oldStatus = String(current.status);
  const nextStatus = data.status ?? oldStatus;
  const allowed =
    (oldStatus === "draft" && ["draft", "submitted"].includes(nextStatus))
    || (oldStatus === "submitted" && ["submitted", "reviewed"].includes(nextStatus))
    || (oldStatus === "reviewed" && ["reviewed", "approved"].includes(nextStatus))
    || (oldStatus === "approved" && nextStatus === "approved");
  if (!allowed) return error("illegal-transition", "This daily report status transition is not valid.");
  const updates: Record<string, unknown> = {};
  if (data.workCompleted !== undefined) updates.work_completed = data.workCompleted;
  if (data.workPlanned !== undefined) updates.work_planned = data.workPlanned;
  if (data.siteConditions !== undefined) updates.site_conditions = data.siteConditions;
  if (data.labourSummary !== undefined) updates.labour_summary = data.labourSummary;
  if (data.equipmentSummary !== undefined) updates.equipment_summary = data.equipmentSummary;
  if (data.materialUsage !== undefined) updates.material_usage = data.materialUsage;
  if (data.delays !== undefined) updates.delays = data.delays;
  if (data.supervisorObservations !== undefined) updates.supervisor_observations = data.supervisorObservations;
  if (data.status !== undefined) updates.status = data.status;
  if (oldStatus === "draft" && nextStatus === "submitted") updates.submitted_at = new Date().toISOString();
  if (oldStatus === "submitted" && nextStatus === "reviewed") {
    updates.reviewed_by = userId;
    updates.reviewed_at = new Date().toISOString();
  }
  if (oldStatus === "reviewed" && nextStatus === "approved") {
    updates.approved_by = userId;
    updates.approved_at = new Date().toISOString();
  }
  const { data: updated, error: updateError } = await supabase
    .from("project_daily_reports")
    .update(updates)
    .eq("id", reportId)
    .eq("project_id", projectId)
    .select("*")
    .maybeSingle();
  if (updateError) return error("database-error", "Could not update the daily report.");
  if (!updated) return error("not-found", "Daily report not found.");
  await recordPlanningActivity(supabase, projectId, userId, "project-daily-report-updated", `Daily report changed to ${String(updated.status)}`, { reportId });
  return { ok: true, data: mapDailyReport(updated as DatabaseRow) };
}

function mapInspection(row: DatabaseRow): ProjectInspection {
  return {
    id: String(row.id),
    projectId: String(row.project_id),
    phaseId: row.phase_id == null ? undefined : String(row.phase_id),
    title: String(row.title),
    category: String(row.category),
    scheduledAt: String(row.scheduled_at),
    inspectorId: row.inspector_id == null ? undefined : String(row.inspector_id),
    checklist: Array.isArray(row.checklist) ? row.checklist as Record<string, unknown>[] : [],
    outcome: row.outcome == null ? undefined : row.outcome as ProjectInspection["outcome"],
    findings: row.findings == null ? undefined : String(row.findings),
    status: row.status as ProjectInspection["status"],
    reinspectionRequired: Boolean(row.reinspection_required),
    reinspectionDueAt: row.reinspection_due_at == null ? undefined : String(row.reinspection_due_at),
    approvedBy: row.approved_by == null ? undefined : String(row.approved_by),
    approvedAt: row.approved_at == null ? undefined : String(row.approved_at),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export async function listProjectInspections(projectId: string): Promise<ProjectServiceResult<readonly ProjectInspection[]>> {
  if (!isUuid(projectId)) return error("invalid-data", "Invalid project ID.");
  const { supabase, userId } = await authUser();
  if (!userId) return error("unauthenticated", "You must be logged in.");
  const participant = await isActiveProjectParticipant(supabase, projectId, userId);
  if (!participant.ok) return error("forbidden", "Project membership is required.");
  const { data, error: queryError } = await supabase
    .from("project_inspections")
    .select("*")
    .eq("project_id", projectId)
    .order("scheduled_at", { ascending: true })
    .limit(100);
  if (queryError) return error("database-error", "Could not load inspections.");
  return { ok: true, data: (data ?? []).map((row) => mapInspection(row as DatabaseRow)) };
}

export async function createProjectInspection(projectId: string, input: unknown): Promise<ProjectServiceResult<ProjectInspection>> {
  if (!isUuid(projectId)) return error("invalid-data", "Invalid project ID.");
  const { supabase, userId } = await authUser();
  if (!userId) return error("unauthenticated", "You must be logged in.");
  const participant = await isActiveProjectParticipant(supabase, projectId, userId);
  if (!participant.ok) return error("forbidden", "Project membership is required.");
  const validation = validateCreateProjectInspection(input);
  if (!validation.ok) return error("invalid-data", "Please correct the inspection.", validation.issues);
  const data = validation.data;
  const { data: inserted, error: insertError } = await supabase
    .from("project_inspections")
    .insert({
      project_id: projectId,
      phase_id: data.phaseId ?? null,
      title: data.title,
      category: data.category,
      scheduled_at: data.scheduledAt,
      inspector_id: data.inspectorId ?? null,
      checklist: data.checklist ?? [],
      status: "scheduled",
    })
    .select("*")
    .single();
  if (insertError) return error("database-error", "Could not create the inspection.");
  await recordPlanningActivity(supabase, projectId, userId, "project-inspection-scheduled", `Inspection scheduled: ${data.title}`, { inspectionId: inserted.id });
  return { ok: true, data: mapInspection(inserted as DatabaseRow) };
}

export async function updateProjectInspection(projectId: string, inspectionId: string, input: unknown): Promise<ProjectServiceResult<ProjectInspection>> {
  if (!isUuid(projectId) || !isUuid(inspectionId)) return error("invalid-data", "Invalid project or inspection ID.");
  const { supabase, userId } = await authUser();
  if (!userId) return error("unauthenticated", "You must be logged in.");
  const validation = validateUpdateProjectInspection(input);
  if (!validation.ok) return error("invalid-data", "Please correct the inspection.", validation.issues);
  const access = await isProjectOwnerOrAdministrator(supabase, projectId, userId);
  if (!access.ok) {
    const participant = await isActiveProjectParticipant(supabase, projectId, userId);
    if (!participant.ok) return error("forbidden", "Project membership is required.");
  }
  const data = validation.data;
  const updates: Record<string, unknown> = {};
  if (data.checklist !== undefined) updates.checklist = data.checklist;
  if (data.outcome !== undefined) updates.outcome = data.outcome;
  if (data.findings !== undefined) updates.findings = data.findings;
  if (data.status !== undefined) updates.status = data.status;
  if (data.reinspectionRequired !== undefined) updates.reinspection_required = data.reinspectionRequired;
  if (data.reinspectionDueAt !== undefined) updates.reinspection_due_at = data.reinspectionDueAt;
  if (data.status === "approved") {
    if (!access.ok) return error("forbidden", "Only the project owner or administrator can approve inspections.");
    updates.approved_by = userId;
    updates.approved_at = new Date().toISOString();
  }
  const { data: updated, error: updateError } = await supabase
    .from("project_inspections")
    .update(updates)
    .eq("id", inspectionId)
    .eq("project_id", projectId)
    .select("*")
    .maybeSingle();
  if (updateError) return error("database-error", "Could not update the inspection.");
  if (!updated) return error("not-found", "Inspection not found.");
  await recordPlanningActivity(supabase, projectId, userId, "project-inspection-updated", `Inspection changed to ${String(updated.status)}`, { inspectionId });
  return { ok: true, data: mapInspection(updated as DatabaseRow) };
}

function mapFieldIssue(row: DatabaseRow): ProjectFieldIssue {
  return {
    id: String(row.id),
    projectId: String(row.project_id),
    reference: String(row.reference),
    title: String(row.title),
    description: String(row.description),
    category: String(row.category),
    priority: row.priority as ProjectFieldIssue["priority"],
    phaseId: row.phase_id == null ? undefined : String(row.phase_id),
    location: row.location == null ? undefined : String(row.location),
    assignedUserId: row.assigned_user_id == null ? undefined : String(row.assigned_user_id),
    dueAt: row.due_at == null ? undefined : String(row.due_at),
    status: row.status as ProjectFieldIssue["status"],
    resolutionNotes: row.resolution_notes == null ? undefined : String(row.resolution_notes),
    resolvedAt: row.resolved_at == null ? undefined : String(row.resolved_at),
    createdBy: String(row.created_by),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export async function listProjectFieldIssues(projectId: string): Promise<ProjectServiceResult<readonly ProjectFieldIssue[]>> {
  if (!isUuid(projectId)) return error("invalid-data", "Invalid project ID.");
  const { supabase, userId } = await authUser();
  if (!userId) return error("unauthenticated", "You must be logged in.");
  const participant = await isActiveProjectParticipant(supabase, projectId, userId);
  if (!participant.ok) return error("forbidden", "Project membership is required.");
  const { data, error: queryError } = await supabase
    .from("project_field_issues")
    .select("*")
    .eq("project_id", projectId)
    .order("created_at", { ascending: false })
    .limit(100);
  if (queryError) return error("database-error", "Could not load project issues.");
  return { ok: true, data: (data ?? []).map((row) => mapFieldIssue(row as DatabaseRow)) };
}

export async function createProjectFieldIssue(projectId: string, input: unknown): Promise<ProjectServiceResult<ProjectFieldIssue>> {
  if (!isUuid(projectId)) return error("invalid-data", "Invalid project ID.");
  const { supabase, userId } = await authUser();
  if (!userId) return error("unauthenticated", "You must be logged in.");
  const participant = await isActiveProjectParticipant(supabase, projectId, userId);
  if (!participant.ok) return error("forbidden", "Project membership is required.");
  const validation = validateCreateProjectFieldIssue(input);
  if (!validation.ok) return error("invalid-data", "Please correct the issue.", validation.issues);
  const data = validation.data;
  const reference = `ISS-${crypto.randomUUID().replace(/-/g, "").slice(0, 10).toUpperCase()}`;
  const { data: inserted, error: insertError } = await supabase
    .from("project_field_issues")
    .insert({
      project_id: projectId,
      reference,
      title: data.title,
      description: data.description,
      category: data.category,
      priority: data.priority ?? "medium",
      phase_id: data.phaseId ?? null,
      location: data.location ?? null,
      assigned_user_id: data.assignedUserId ?? null,
      due_at: data.dueAt ?? null,
      status: data.assignedUserId ? "assigned" : "open",
      created_by: userId,
    })
    .select("*")
    .single();
  if (insertError) return error("database-error", "Could not create the project issue.");
  await recordPlanningActivity(supabase, projectId, userId, "project-field-issue-created", `Issue created: ${data.title}`, { issueId: inserted.id });
  return { ok: true, data: mapFieldIssue(inserted as DatabaseRow) };
}

export async function updateProjectFieldIssue(projectId: string, issueId: string, input: unknown): Promise<ProjectServiceResult<ProjectFieldIssue>> {
  if (!isUuid(projectId) || !isUuid(issueId)) return error("invalid-data", "Invalid project or issue ID.");
  const { supabase, userId } = await authUser();
  if (!userId) return error("unauthenticated", "You must be logged in.");
  if (typeof input !== "object" || input === null) return error("invalid-data", "Issue update details are required.");
  const value = input as Record<string, unknown>;
  const allowed = ["priority","assignedUserId","dueAt","status","resolutionNotes"];
  const supplied = Object.keys(value);
  if (!supplied.length || supplied.some((key) => !allowed.includes(key))) return error("invalid-data", "Invalid issue update fields.");
  const updates: Record<string, unknown> = {};
  if (typeof value.priority === "string" && ["low","medium","high","critical"].includes(value.priority)) updates.priority = value.priority;
  if (value.assignedUserId === null || typeof value.assignedUserId === "string") updates.assigned_user_id = value.assignedUserId;
  if (value.dueAt === null || typeof value.dueAt === "string") updates.due_at = value.dueAt;
  if (typeof value.status === "string" && ["open","assigned","in_progress","escalated","resolved","closed","cancelled"].includes(value.status)) updates.status = value.status;
  if (typeof value.resolutionNotes === "string") updates.resolution_notes = value.resolutionNotes;
  if (value.status === "resolved" || value.status === "closed") updates.resolved_at = new Date().toISOString();
  const access = await isProjectOwnerOrAdministrator(supabase, projectId, userId);
  if (!access.ok) {
    const participant = await isActiveProjectParticipant(supabase, projectId, userId);
    if (!participant.ok) return error("forbidden", "Project membership is required.");
  }
  const { data: updated, error: updateError } = await supabase
    .from("project_field_issues")
    .update(updates)
    .eq("id", issueId)
    .eq("project_id", projectId)
    .select("*")
    .maybeSingle();
  if (updateError) return error("database-error", "Could not update the project issue.");
  if (!updated) return error("not-found", "Issue not found.");
  await recordPlanningActivity(supabase, projectId, userId, "project-field-issue-updated", `Issue updated: ${String(updated.reference)}`, { issueId });
  return { ok: true, data: mapFieldIssue(updated as DatabaseRow) };
}

function mapFieldRisk(row: DatabaseRow): ProjectFieldRisk {
  return {
    id: String(row.id),
    projectId: String(row.project_id),
    reference: String(row.reference),
    description: String(row.description),
    likelihood: row.likelihood as ProjectFieldRisk["likelihood"],
    impact: row.impact as ProjectFieldRisk["impact"],
    mitigationPlan: row.mitigation_plan == null ? undefined : String(row.mitigation_plan),
    ownerUserId: row.owner_user_id == null ? undefined : String(row.owner_user_id),
    reviewAt: row.review_at == null ? undefined : String(row.review_at),
    status: row.status as ProjectFieldRisk["status"],
    escalatedAt: row.escalated_at == null ? undefined : String(row.escalated_at),
    resolvedAt: row.resolved_at == null ? undefined : String(row.resolved_at),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export async function listProjectFieldRisks(projectId: string): Promise<ProjectServiceResult<readonly ProjectFieldRisk[]>> {
  if (!isUuid(projectId)) return error("invalid-data", "Invalid project ID.");
  const { supabase, userId } = await authUser();
  if (!userId) return error("unauthenticated", "You must be logged in.");
  const participant = await isActiveProjectParticipant(supabase, projectId, userId);
  if (!participant.ok) return error("forbidden", "Project membership is required.");
  const { data, error: queryError } = await supabase
    .from("project_field_risks")
    .select("*")
    .eq("project_id", projectId)
    .order("created_at", { ascending: false })
    .limit(100);
  if (queryError) return error("database-error", "Could not load project risks.");
  return { ok: true, data: (data ?? []).map((row) => mapFieldRisk(row as DatabaseRow)) };
}

export async function createProjectFieldRisk(projectId: string, input: unknown): Promise<ProjectServiceResult<ProjectFieldRisk>> {
  if (!isUuid(projectId)) return error("invalid-data", "Invalid project ID.");
  const { supabase, userId } = await authUser();
  if (!userId) return error("unauthenticated", "You must be logged in.");
  const participant = await isActiveProjectParticipant(supabase, projectId, userId);
  if (!participant.ok) return error("forbidden", "Project membership is required.");
  const validation = validateCreateProjectFieldRisk(input);
  if (!validation.ok) return error("invalid-data", "Please correct the risk.", validation.issues);
  const data = validation.data;
  const reference = `RSK-${crypto.randomUUID().replace(/-/g, "").slice(0, 10).toUpperCase()}`;
  const { data: inserted, error: insertError } = await supabase
    .from("project_field_risks")
    .insert({
      project_id: projectId,
      reference,
      description: data.description,
      likelihood: data.likelihood,
      impact: data.impact,
      mitigation_plan: data.mitigationPlan ?? null,
      owner_user_id: data.ownerUserId ?? null,
      review_at: data.reviewAt ?? null,
      status: "active",
    })
    .select("*")
    .single();
  if (insertError) return error("database-error", "Could not create the project risk.");
  await recordPlanningActivity(supabase, projectId, userId, "project-field-risk-created", `Risk created: ${reference}`, { riskId: inserted.id });
  return { ok: true, data: mapFieldRisk(inserted as DatabaseRow) };
}

export async function uploadProjectReportPhoto(
  projectId: string,
  reportId: string,
  input: { filename: string; mimeType: string; sizeBytes: number; caption?: string; description?: string; bytes: Uint8Array }
): Promise<ProjectServiceResult<Record<string, unknown>>> {
  if (!isUuid(projectId) || !isUuid(reportId)) return error("invalid-data", "Invalid project or report ID.");
  if (!["image/jpeg","image/png","image/webp"].includes(input.mimeType)) return error("invalid-data", "Only JPEG, PNG and WebP photographs are allowed.");
  if (!Number.isInteger(input.sizeBytes) || input.sizeBytes < 1 || input.sizeBytes > 20971520) return error("invalid-data", "Photograph size must be between 1 byte and 20 MB.");
  if (!input.filename || input.filename.length > 255) return error("invalid-data", "Invalid filename.");
  const { supabase, userId } = await authUser();
  if (!userId) return error("unauthenticated", "You must be logged in.");
  const participant = await isActiveProjectParticipant(supabase, projectId, userId);
  if (!participant.ok) return error("forbidden", "Project membership is required.");
  const { data: report } = await supabase
    .from("project_daily_reports")
    .select("id")
    .eq("id", reportId)
    .eq("project_id", projectId)
    .maybeSingle();
  if (!report) return error("not-found", "Daily report not found.");
  const photoId = crypto.randomUUID();
  const safeFilename = input.filename.replace(/[^a-zA-Z0-9_.-]/g, "_");
  const storagePath = `${projectId}/${reportId}/${photoId}/${safeFilename}`;
  const { data: uploaded, error: uploadError } = await supabase.storage
    .from("project-field-evidence")
    .upload(storagePath, input.bytes, { contentType: input.mimeType, upsert: false });
  if (uploadError) return error("database-error", "Could not upload the photograph.");
  const { data: inserted, error: insertError } = await supabase
    .from("project_report_photos")
    .insert({
      id: photoId,
      project_id: projectId,
      report_id: reportId,
      uploader_id: userId,
      storage_path: storagePath,
      original_filename: input.filename,
      mime_type: input.mimeType,
      size_bytes: input.sizeBytes,
      caption: input.caption ?? null,
      description: input.description ?? null,
    })
    .select("*")
    .single();
  if (insertError) {
    await supabase.storage.from("project-field-evidence").remove([uploaded.path]);
    return error("database-error", "Could not save photograph metadata.");
  }
  await recordPlanningActivity(supabase, projectId, userId, "project-report-photo-uploaded", "Site report photograph uploaded", { reportId, photoId });
  return { ok: true, data: inserted as Record<string, unknown> };
}

export async function updateProjectFieldRisk(projectId: string, riskId: string, input: unknown): Promise<ProjectServiceResult<ProjectFieldRisk>> {
  if (!isUuid(projectId) || !isUuid(riskId)) return error("invalid-data", "Invalid project or risk ID.");
  const { supabase, userId } = await authUser();
  if (!userId) return error("unauthenticated", "You must be logged in.");
  if (typeof input !== "object" || input === null) return error("invalid-data", "Risk update details are required.");
  const value = input as Record<string, unknown>;
  const allowed = ["likelihood","impact","mitigationPlan","ownerUserId","reviewAt","status"];
  const supplied = Object.keys(value);
  if (!supplied.length || supplied.some((key) => !allowed.includes(key))) return error("invalid-data", "Invalid risk update fields.");
  const updates: Record<string, unknown> = {};
  if (typeof value.likelihood === "string" && ["unlikely","possible","likely","almost_certain"].includes(value.likelihood)) updates.likelihood = value.likelihood;
  if (typeof value.impact === "string" && ["minor","moderate","major","severe"].includes(value.impact)) updates.impact = value.impact;
  if (typeof value.mitigationPlan === "string") updates.mitigation_plan = value.mitigationPlan;
  if (value.ownerUserId === null || typeof value.ownerUserId === "string") updates.owner_user_id = value.ownerUserId;
  if (value.reviewAt === null || typeof value.reviewAt === "string") updates.review_at = value.reviewAt;
  if (typeof value.status === "string" && ["active","monitoring","escalated","closed","accepted"].includes(value.status)) updates.status = value.status;
  if (value.status === "escalated") updates.escalated_at = new Date().toISOString();
  if (value.status === "closed") updates.resolved_at = new Date().toISOString();
  const access = await isProjectOwnerOrAdministrator(supabase, projectId, userId);
  if (!access.ok) {
    const participant = await isActiveProjectParticipant(supabase, projectId, userId);
    if (!participant.ok) return error("forbidden", "Project membership is required.");
  }
  const { data: updated, error: updateError } = await supabase
    .from("project_field_risks")
    .update(updates)
    .eq("id", riskId)
    .eq("project_id", projectId)
    .select("*")
    .maybeSingle();
  if (updateError) return error("database-error", "Could not update the risk.");
  if (!updated) return error("not-found", "Risk not found.");
  await recordPlanningActivity(supabase, projectId, userId, "project-field-risk-updated", `Risk updated: ${String(updated.reference)}`, { riskId });
  return { ok: true, data: mapFieldRisk(updated as DatabaseRow) };
}

export async function listProjectMaterialRequests(projectId: string): Promise<ProjectServiceResult<readonly Record<string, unknown>[]>> {
  if (!isUuid(projectId)) return error("invalid-data", "Invalid project ID.");
  const { supabase, userId } = await authUser();
  if (!userId) return error("unauthenticated", "You must be logged in.");
  const participant = await isActiveProjectParticipant(supabase, projectId, userId);
  if (!participant.ok) return error("forbidden", "Project membership is required.");
  const { data, error: queryError } = await supabase
    .from("project_material_requests")
    .select("*")
    .eq("project_id", projectId)
    .order("created_at", { ascending: false })
    .limit(100);
  if (queryError) return error("database-error", "Could not load material requests.");
  return { ok: true, data: (data ?? []) as Record<string, unknown>[] };
}

export async function createProjectMaterialRequest(projectId: string, input: unknown): Promise<ProjectServiceResult<Record<string, unknown>>> {
  if (!isUuid(projectId)) return error("invalid-data", "Invalid project ID.");
  const { supabase, userId } = await authUser();
  if (!userId) return error("unauthenticated", "You must be logged in.");
  const participant = await isActiveProjectParticipant(supabase, projectId, userId);
  if (!participant.ok) return error("forbidden", "Project membership is required.");
  if (typeof input !== "object" || input === null) return error("invalid-data", "Material request details are required.");
  const value = input as Record<string, unknown>;
  if (typeof value.category !== "string" || typeof value.description !== "string" || typeof value.quantity !== "number" || typeof value.unit !== "string") {
    return error("invalid-data", "Category, description, quantity and unit are required.");
  }
  if (value.quantity <= 0) return error("invalid-data", "Quantity must be positive.");
  const reference = `MAT-${crypto.randomUUID().replace(/-/g, "").slice(0, 10).toUpperCase()}`;
  const { data: inserted, error: insertError } = await supabase
    .from("project_material_requests")
    .insert({
      project_id: projectId,
      reference,
      category: value.category,
      description: value.description,
      quantity: value.quantity,
      unit: value.unit,
      required_at: typeof value.requiredAt === "string" ? value.requiredAt : null,
      requested_by: userId,
      status: "requested",
    })
    .select("*")
    .single();
  if (insertError) return error("database-error", "Could not create the material request.");
  await recordPlanningActivity(supabase, projectId, userId, "project-material-requested", `Material request created: ${reference}`, { materialRequestId: inserted.id });
  return { ok: true, data: inserted as Record<string, unknown> };
}

export async function listProjectCostPosition(projectId: string): Promise<ProjectServiceResult<Record<string, unknown>>> {
  if (!isUuid(projectId)) return error("invalid-data", "Invalid project ID.");
  const { supabase, userId } = await authUser();
  if (!userId) return error("unauthenticated", "You must be logged in.");
  const participant = await isActiveProjectParticipant(supabase, projectId, userId);
  if (!participant.ok) return error("forbidden", "Project membership is required.");
  const [{ data: budgets }, { data: entries }] = await Promise.all([
    supabase.from("project_cost_budgets").select("*").eq("project_id", projectId),
    supabase.from("project_cost_entries").select("*").eq("project_id", projectId),
  ]);
  const approvedBudgetMinor = (budgets ?? []).reduce((sum, row) => sum + (Number(row.approved_minor) || 0), 0);
  const totals: Record<string, number> = { estimate: 0, commitment: 0, approved: 0, paid: 0, variation: 0 };
  for (const row of entries ?? []) {
    const type = String(row.entry_type);
    totals[type] = (totals[type] ?? 0) + (Number(row.amount_minor) || 0);
  }
  return {
    ok: true,
    data: {
      approvedBudgetMinor,
      currency: budgets?.[0]?.currency ?? null,
      ...totals,
      remainingMinor:
        approvedBudgetMinor -
        (totals.approved ?? 0) -
        (totals.paid ?? 0) -
        (totals.variation ?? 0),
    },
  };
}
