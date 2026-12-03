"use client";

import * as React from "react";
import {
  NotificationPanel as CanonicalNotificationPanel,
  type NotificationPanelProps as CanonicalNotificationPanelProps,
} from "./NotificationPanel";
import type {
  NotificationCategory as SharedNotificationCategory,
  NotificationItem as SharedNotificationItem,
} from "./types";

export type NotificationCategory = SharedNotificationCategory;
export type NotificationItem = Omit<SharedNotificationItem, "createdAt"> & {
  createdAt: string | Date;
};
export type NotificationPanelLabels = import("./NotificationPanel").NotificationPanelLabels;

export interface NotificationPanelProps
  extends Omit<CanonicalNotificationPanelProps, "notifications" | "onSelect"> {
  notifications: readonly NotificationItem[];
  onSelect?: (notification: NotificationItem) => void | Promise<void>;
}

function toIsoTimestamp(value: string | Date): string {
  if (typeof value === "string") return value;
  return Number.isNaN(value.getTime()) ? "" : value.toISOString();
}

export function NotificationPanel({
  notifications,
  onSelect,
  ...props
}: NotificationPanelProps) {
  const originalById = React.useMemo(
    () => new Map(notifications.map((notification) => [notification.id, notification])),
    [notifications],
  );
  const normalized = React.useMemo(
    () =>
      notifications.map((notification) => ({
        ...notification,
        createdAt: toIsoTimestamp(notification.createdAt),
      })),
    [notifications],
  );

  return (
    <CanonicalNotificationPanel
      {...props}
      notifications={normalized}
      onSelect={
        onSelect
          ? (notificationId) => {
              const original = originalById.get(notificationId);
              if (original) return onSelect(original);
            }
          : undefined
      }
    />
  );
}
