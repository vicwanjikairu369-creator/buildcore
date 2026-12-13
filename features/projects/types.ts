export type ProjectStatus =
  | "draft"
  | "awaiting-professional-selection"
  | "planning"
  | "active"
  | "on-hold"
  | "completed"
  | "cancelled"
  | "archived";

export type ProjectVisibility = "private" | "team" | "public";

export interface ProjectLocation {
  readonly country?: string;
  readonly region?: string;
  readonly address?: string;
}

export interface Project {
  readonly id: string;
  readonly ownerId: string;
  readonly title: string;
  readonly referenceNumber?: string;
  readonly category: string;
  readonly description: string;
  readonly objectives?: string;
  readonly location: ProjectLocation;
  readonly projectType: string;
  readonly requiredExpertise: readonly string[];
  readonly expectedStartDate?: string;
  readonly targetCompletionDate?: string;
  readonly estimatedBudgetMinor?: number;
  readonly budgetCurrency?: string;
  readonly visibility: ProjectVisibility;
  readonly status: ProjectStatus;
  readonly attachments: readonly unknown[];
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface ProjectMember {
  readonly id: string;
  readonly projectId: string;
  readonly userId: string;
  readonly projectRole: string;
  readonly invitedBy?: string;
  readonly status: "invited" | "active" | "inactive" | "removed";
  readonly joinedAt?: string;
}

export interface ProjectActivityEvent {
  readonly id: string;
  readonly projectId: string;
  readonly actorId?: string;
  readonly eventType: string;
  readonly message: string;
  readonly metadata: Record<string, unknown>;
  readonly createdAt: string;
}

export type ProjectInvitationStatus = "pending" | "accepted" | "declined" | "cancelled" | "expired";

export interface ProjectInvitation {
  readonly id: string;
  readonly projectId: string;
  readonly invitedUserId: string;
  readonly invitedBy: string;
  readonly projectRole: string;
  readonly status: ProjectInvitationStatus;
  readonly expiresAt: string;
  readonly respondedAt?: string;
  readonly createdAt: string;
}

export interface CreateProjectInput {
  readonly title: string;
  readonly referenceNumber?: string;
  readonly category: string;
  readonly description: string;
  readonly objectives?: string;
  readonly location: ProjectLocation;
  readonly projectType: string;
  readonly requiredExpertise: readonly string[];
  readonly expectedStartDate?: string;
  readonly targetCompletionDate?: string;
  readonly estimatedBudgetMinor?: number;
  readonly budgetCurrency?: string;
  readonly visibility: ProjectVisibility;
}

export interface UpdateProjectInput {
  readonly title?: string;
  readonly referenceNumber?: string | null;
  readonly category?: string;
  readonly description?: string;
  readonly objectives?: string | null;
  readonly location?: ProjectLocation;
  readonly projectType?: string;
  readonly requiredExpertise?: readonly string[];
  readonly expectedStartDate?: string | null;
  readonly targetCompletionDate?: string | null;
  readonly estimatedBudgetMinor?: number | null;
  readonly budgetCurrency?: string | null;
  readonly visibility?: ProjectVisibility;
  readonly status?: ProjectStatus;
}

export type ProjectPhaseStatus = "planned" | "in-progress" | "completed" | "archived";

export interface ProjectPhase {
  readonly id: string;
  readonly projectId: string;
  readonly name: string;
  readonly description?: string;
  readonly status: ProjectPhaseStatus;
  readonly startDate?: string;
  readonly endDate?: string;
  readonly sortOrder: number;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export type ProjectTaskPriority = "low" | "medium" | "high" | "urgent";
export type ProjectTaskStatus = "pending" | "in-progress" | "blocked" | "completed" | "cancelled";

export interface ProjectTask {
  readonly id: string;
  readonly projectId: string;
  readonly phaseId?: string;
  readonly milestoneId?: string;
  readonly title: string;
  readonly description?: string;
  readonly assigneeId?: string;
  readonly priority: ProjectTaskPriority;
  readonly status: ProjectTaskStatus;
  readonly startDate?: string;
  readonly deadline?: string;
  readonly completedAt?: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export type ProjectMilestoneStatus = "pending" | "completed" | "cancelled";

export interface ProjectMilestone {
  readonly id: string;
  readonly projectId: string;
  readonly phaseId?: string;
  readonly title: string;
  readonly description?: string;
  readonly targetDate: string;
  readonly status: ProjectMilestoneStatus;
  readonly completedAt?: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface ProjectTaskDependency {
  readonly id: string;
  readonly projectId: string;
  readonly taskId: string;
  readonly dependsOnTaskId: string;
  readonly createdAt: string;
}

export interface ProjectPlanningData {
  readonly phases: readonly ProjectPhase[];
  readonly tasks: readonly ProjectTask[];
  readonly milestones: readonly ProjectMilestone[];
  readonly dependencies: readonly ProjectTaskDependency[];
  readonly progress: ProjectProgress;
}

export interface ProjectProgress {
  readonly totalTasks: number;
  readonly completedTasks: number;
  readonly inProgressTasks: number;
  readonly blockedTasks: number;
  readonly pendingTasks: number;
  readonly cancelledTasks: number;
  readonly overdueTasks: number;
  readonly completionPercent: number;
  readonly completedPhases: number;
  readonly totalPhases: number;
  readonly completedMilestones: number;
  readonly totalMilestones: number;
}

export interface CreateProjectPhaseInput {
  readonly name: string;
  readonly description?: string;
  readonly status?: ProjectPhaseStatus;
  readonly startDate?: string;
  readonly endDate?: string;
  readonly sortOrder?: number;
}

export interface UpdateProjectPhaseInput {
  readonly name?: string;
  readonly description?: string | null;
  readonly status?: ProjectPhaseStatus;
  readonly startDate?: string | null;
  readonly endDate?: string | null;
  readonly sortOrder?: number;
}

export interface CreateProjectTaskInput {
  readonly title: string;
  readonly description?: string;
  readonly phaseId?: string;
  readonly milestoneId?: string;
  readonly assigneeId?: string;
  readonly priority?: ProjectTaskPriority;
  readonly status?: ProjectTaskStatus;
  readonly startDate?: string;
  readonly deadline?: string;
}

export interface UpdateProjectTaskInput {
  readonly title?: string;
  readonly description?: string | null;
  readonly phaseId?: string | null;
  readonly milestoneId?: string | null;
  readonly assigneeId?: string | null;
  readonly priority?: ProjectTaskPriority;
  readonly status?: ProjectTaskStatus;
  readonly startDate?: string | null;
  readonly deadline?: string | null;
}

export interface CreateProjectMilestoneInput {
  readonly title: string;
  readonly description?: string;
  readonly phaseId?: string;
  readonly targetDate: string;
  readonly status?: ProjectMilestoneStatus;
}

export interface UpdateProjectMilestoneInput {
  readonly title?: string;
  readonly description?: string | null;
  readonly phaseId?: string | null;
  readonly targetDate?: string;
  readonly status?: ProjectMilestoneStatus;
}

export interface ProjectAnnouncement {
  readonly id: string;
  readonly projectId: string;
  readonly authorId: string;
  readonly title: string;
  readonly body: string;
  readonly pinned: boolean;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface ProjectDocument {
  readonly id: string;
  readonly projectId: string;
  readonly uploadedBy: string;
  readonly title: string;
  readonly description?: string;
  readonly category: "plan" | "drawing" | "contract" | "report" | "permit" | "photo" | "other";
  readonly folder?: string;
  readonly originalFilename: string;
  readonly storagePath: string;
  readonly mimeType: string;
  readonly sizeBytes: number;
  readonly currentVersion: number;
  readonly status: "active" | "archived";
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface ProjectDocumentVersion {
  readonly id: string;
  readonly documentId: string;
  readonly projectId: string;
  readonly uploadedBy: string;
  readonly version: number;
  readonly originalFilename: string;
  readonly storagePath: string;
  readonly mimeType: string;
  readonly sizeBytes: number;
  readonly description?: string;
  readonly createdAt: string;
}

export interface ProjectDiscussionMessage {
  readonly id: string;
  readonly conversationId: string;
  readonly senderId: string;
  readonly content: string;
  readonly parentMessageId?: string;
  readonly createdAt: string;
  readonly editedAt?: string;
  readonly deletedAt?: string;
}

export interface ProjectDiscussion {
  readonly id: string;
  readonly projectId: string;
  readonly title: string;
  readonly createdBy: string;
  readonly createdAt: string;
  readonly messages: readonly ProjectDiscussionMessage[];
}

export type ProjectDailyReportStatus = "draft" | "submitted" | "reviewed" | "approved";

export interface ProjectDailyReport {
  readonly id: string;
  readonly projectId: string;
  readonly reportDate: string;
  readonly authorId: string;
  readonly phaseId?: string;
  readonly workCompleted: string;
  readonly workPlanned?: string;
  readonly siteConditions?: string;
  readonly labourSummary: Record<string, unknown>;
  readonly equipmentSummary: Record<string, unknown>;
  readonly materialUsage: readonly Record<string, unknown>[];
  readonly delays?: string;
  readonly supervisorObservations?: string;
  readonly status: ProjectDailyReportStatus;
  readonly submittedAt?: string;
  readonly reviewedBy?: string;
  readonly reviewedAt?: string;
  readonly approvedBy?: string;
  readonly approvedAt?: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface ProjectInspection {
  readonly id: string;
  readonly projectId: string;
  readonly phaseId?: string;
  readonly title: string;
  readonly category: string;
  readonly scheduledAt: string;
  readonly inspectorId?: string;
  readonly checklist: readonly Record<string, unknown>[];
  readonly outcome?: "pass" | "fail" | "pending";
  readonly findings?: string;
  readonly status: "scheduled" | "in_progress" | "pending" | "passed" | "failed" | "cancelled" | "approved";
  readonly reinspectionRequired: boolean;
  readonly reinspectionDueAt?: string;
  readonly approvedBy?: string;
  readonly approvedAt?: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface ProjectFieldIssue {
  readonly id: string;
  readonly projectId: string;
  readonly reference: string;
  readonly title: string;
  readonly description: string;
  readonly category: string;
  readonly priority: "low" | "medium" | "high" | "critical";
  readonly phaseId?: string;
  readonly location?: string;
  readonly assignedUserId?: string;
  readonly dueAt?: string;
  readonly status: "open" | "assigned" | "in_progress" | "escalated" | "resolved" | "closed" | "cancelled";
  readonly resolutionNotes?: string;
  readonly resolvedAt?: string;
  readonly createdBy: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface ProjectFieldRisk {
  readonly id: string;
  readonly projectId: string;
  readonly reference: string;
  readonly description: string;
  readonly likelihood: "unlikely" | "possible" | "likely" | "almost_certain";
  readonly impact: "minor" | "moderate" | "major" | "severe";
  readonly mitigationPlan?: string;
  readonly ownerUserId?: string;
  readonly reviewAt?: string;
  readonly status: "active" | "monitoring" | "escalated" | "closed" | "accepted";
  readonly escalatedAt?: string;
  readonly resolvedAt?: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}
