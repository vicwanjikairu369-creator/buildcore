export type CrmDivision =
  | "engineering"
  | "construction"
  | "supply"
  | "properties"
  | "legal"
  | "digital"
  | "academy"
  | "engiconnect"
  | "marketplace"
  | "projectos";

export type CrmPriority = "low" | "medium" | "high" | "urgent";

export type CrmEnquiryStatus =
  | "new"
  | "contacted"
  | "qualified"
  | "quotation_requested"
  | "quotation_sent"
  | "accepted"
  | "in_progress"
  | "completed"
  | "rejected"
  | "cancelled"
  | "closed";

export interface CrmQuotationItemInput {
  readonly description: string;
  readonly quantity: number;
  readonly unit: string;
  readonly unitPriceMinor: number;
}

export interface CreateCrmQuotationInput {
  readonly enquiryId: string;
  readonly currency: string;
  readonly validityDate: string;
  readonly terms?: string;
  readonly discountMinor?: number;
  readonly taxMinor?: number;
  readonly items: readonly CrmQuotationItemInput[];
}

export interface CrmQuotationItem {
  readonly id: string;
  readonly description: string;
  readonly quantity: number;
  readonly unit: string;
  readonly unitPriceMinor: number;
  readonly lineTotalMinor: number;
  readonly sortOrder: number;
}

export interface CrmQuotation {
  readonly id: string;
  readonly enquiryId: string;
  readonly referenceNumber: string;
  readonly customerUserId: string;
  readonly providerUserId: string;
  readonly currency: string;
  readonly subtotalMinor: number;
  readonly discountMinor: number;
  readonly taxMinor: number;
  readonly totalMinor: number;
  readonly validityDate: string;
  readonly terms?: string;
  readonly status: "draft" | "sent" | "revised" | "accepted" | "rejected" | "expired";
  readonly revision: number;
  readonly sentAt?: string;
  readonly acceptedAt?: string;
  readonly rejectedAt?: string;
  readonly expiredAt?: string;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly items: readonly CrmQuotationItem[];
}

export type BookingStatus = "requested" | "confirmed" | "rescheduled" | "completed" | "cancelled" | "rejected";

export interface CrmBooking {
  readonly id: string;
  readonly referenceNumber: string;
  readonly customerUserId: string;
  readonly providerUserId: string;
  readonly enquiryId?: string;
  readonly quotationId?: string;
  readonly bookingType: "consultation" | "site_visit" | "property_viewing" | "training" | "other";
  readonly title: string;
  readonly description?: string;
  readonly startsAt: string;
  readonly endsAt: string;
  readonly timezone: string;
  readonly status: BookingStatus;
  readonly customerNotes?: string;
  readonly providerNotes?: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export type ServiceOrderStatus =
  | "awaiting_confirmation"
  | "confirmed"
  | "scheduled"
  | "in_progress"
  | "awaiting_customer_approval"
  | "completed"
  | "cancelled"
  | "disputed";

export interface CrmServiceOrder {
  readonly id: string;
  readonly referenceNumber: string;
  readonly customerUserId: string;
  readonly providerUserId: string;
  readonly enquiryId?: string;
  readonly quotationId?: string;
  readonly serviceCategory: string;
  readonly description: string;
  readonly currency: string;
  readonly agreedTotalMinor: number;
  readonly scheduledStartsAt?: string;
  readonly scheduledEndsAt?: string;
  readonly timezone: string;
  readonly assignedUserId?: string;
  readonly status: ServiceOrderStatus;
  readonly createdAt: string;
  readonly updatedAt: string;
}
