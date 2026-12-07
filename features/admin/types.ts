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
