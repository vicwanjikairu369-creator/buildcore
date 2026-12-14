import type { UserRole } from "@/lib/auth/roles";

export interface AdminMetric {
  readonly label: string;
  readonly value: number | null;
  readonly unavailableReason?: string;
  readonly href?: string;
}

export interface AdminActivityItem {
  readonly id: string;
  readonly title: string;
  readonly detail: string;
  readonly createdAt: string;
  readonly href?: string;
}

export interface AdminOverview {
  readonly metrics: readonly AdminMetric[];
  readonly recentActivity: readonly AdminActivityItem[];
  readonly activityUnavailableReason?: string;
  readonly activityWarning?: string;
}

export interface AdminUserRow {
  readonly id: string;
  readonly displayName: string;
  readonly username: string | null;
  readonly country: string | null;
  readonly city: string | null;
  readonly createdAt: string;
  readonly roles: readonly string[];
}

export interface AdminRoleMutation {
  readonly action: "grant" | "revoke";
  readonly role: UserRole;
  readonly reason: string;
}
