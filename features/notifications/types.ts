export type {
  NotificationCategory,
  NotificationItem,
} from "@/components/communication/types";

export type NotificationEventType =
  | "service_enquiry.created"
  | "service_enquiry.opened"
  | "service_enquiry.responded"
  | "service_enquiry.converted"
  | "service_enquiry.closed"
  | "service_enquiry.cancelled";
