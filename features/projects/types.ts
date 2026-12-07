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
