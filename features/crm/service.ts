import { createServerClient } from "@/lib/supabase/server";
import {
  calculateCrmQuotationTotals,
  validateCreateCrmQuotation,
  validateCrmEnquiryUpdate,
  validateCreateCrmBooking,
  validateUpdateCrmBooking,
  validateCreateCrmServiceOrder,
  validateUpdateCrmServiceOrder,
  isAllowedQuotationAction,
  isAllowedServiceOrderTransition,
  isAllowedBookingTransition,
  isQuotationExpired,
} from "./validation";
import type {
  CrmBooking,
  CrmQuotation,
  CrmQuotationItem,
  CrmServiceOrder,
} from "./types";
import {
  publishEcosystemEvent,
  reconcileAcceptedQuotationProject,
} from "@/features/integration/ecosystem";
import {
  getCrmEnquiryAccessLevel,
  canUpdateCrmTriageFields,
} from "./authorization";

export type CrmErrorCode =
  | "unauthenticated"
  | "forbidden"
  | "not-found"
  | "invalid-data"
  | "illegal-transition"
  | "database-error";

export interface CrmError {
  readonly ok: false;
  readonly code: CrmErrorCode;
  readonly message: string;
  readonly issues?: readonly { path: string; message: string }[];
}

export type CrmResult<T> =
  | { readonly ok: true; readonly data: T }
  | CrmError;

async function getUser(supabase: Awaited<ReturnType<typeof createServerClient>>) {
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return null;
  return data.user.id;
}

function error(code: CrmErrorCode, message: string, issues?: readonly { path: string; message: string }[]): CrmError {
  return { ok: false, code, message, issues };
}

async function isAdministrator(supabase: Awaited<ReturnType<typeof createServerClient>>, userId: string): Promise<boolean> {
  const { data } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", userId)
    .eq("role", "administrator")
    .limit(1);
  return Boolean(data?.length);
}

export async function updateCrmEnquiry(enquiryId: string, input: unknown): Promise<CrmResult<Record<string, unknown>>> {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(enquiryId)) {
    return error("invalid-data", "Invalid enquiry ID.");
  }
  const supabase = await createServerClient();
  const userId = await getUser(supabase);
  if (!userId) return error("unauthenticated", "You must be logged in.");
  const validation = validateCrmEnquiryUpdate(input);
  if (!validation.ok) return error("invalid-data", "Please correct the CRM update.", validation.issues);
  const { data: current, error: fetchError } = await supabase
    .from("service_enquiries")
    .select("id,professional_user_id,assigned_provider_user_id,assigned_team_member_user_id,customer_user_id,status")
    .eq("id", enquiryId)
    .maybeSingle();
  if (fetchError) return error("database-error", "Could not verify the enquiry.");
  if (!current) return error("not-found", "Enquiry not found.");
  const admin = await isAdministrator(supabase, userId);
  const accessLevel = getCrmEnquiryAccessLevel(userId, {
    customerUserId: String(current.customer_user_id),
    professionalUserId: String(current.professional_user_id),
    assignedProviderUserId: current.assigned_provider_user_id == null ? null : String(current.assigned_provider_user_id),
    assignedTeamMemberUserId: current.assigned_team_member_user_id == null ? null : String(current.assigned_team_member_user_id),
  }, admin);
  if (accessLevel === "none") return error("forbidden", "You are not authorized to manage this enquiry.");
  const data = validation.data!;
  const hasTriageFields =
    data.status !== undefined ||
    data.priority !== undefined ||
    data.assignedTeamMemberUserId !== undefined ||
    data.followUpAt !== undefined ||
    data.division !== undefined;
  if (hasTriageFields && !canUpdateCrmTriageFields(accessLevel)) {
    return error("forbidden", "Only the provider team or an administrator can update CRM fields.");
  }
  if (data.assignedTeamMemberUserId !== undefined && accessLevel !== "administrator") {
    return error("forbidden", "Only an administrator can assign an internal team member.");
  }
  if (data.assignedTeamMemberUserId !== undefined) {
    if (data.assignedTeamMemberUserId) {
      const { data: member } = await supabase
        .from("profiles")
        .select("id")
        .eq("id", data.assignedTeamMemberUserId)
        .limit(1);
      if (!member?.length && !admin) {
        return error("invalid-data", "Team assignment must reference a valid account.");
      }
    }
  }
  if (data.status && data.status === "contacted" && current.status !== "new") {
    return error("illegal-transition", "The enquiry cannot move to contacted from its current status.");
  }
  const updates: Record<string, unknown> = {};
  if (data.status !== undefined) updates.status = data.status;
  if (data.priority !== undefined) updates.priority = data.priority;
  if (data.assignedTeamMemberUserId !== undefined) updates.assigned_team_member_user_id = data.assignedTeamMemberUserId;
  if (data.followUpAt !== undefined) updates.follow_up_at = data.followUpAt;
  if (data.division !== undefined) updates.division = data.division;
  const { data: updated, error: updateError } = await supabase
    .from("service_enquiries")
    .update(updates)
    .eq("id", enquiryId)
    .select("*")
    .maybeSingle();
  if (updateError) return error("database-error", "Could not update the CRM enquiry.");
  if (!updated) return error("not-found", "Enquiry not found.");
  await supabase.from("crm_interaction_events").insert({
    enquiry_id: enquiryId,
    actor_user_id: userId,
    event_type: "crm-enquiry-updated",
    summary: "Enquiry CRM fields updated",
    metadata: updates,
  });
  return { ok: true, data: updated as Record<string, unknown> };
}

export async function listCrmAnalytics(): Promise<CrmResult<{
  byDivision: readonly { division: string; count: number }[];
  byStatus: readonly { status: string; count: number }[];
  totalEnquiries: number;
  activeEnquiries: number;
  acceptedQuotations: number;
  acceptedQuotationTotalMinor: number;
}>> {
  const supabase = await createServerClient();
  const userId = await getUser(supabase);
  if (!userId) return error("unauthenticated", "You must be logged in.");
  if (!(await isAdministrator(supabase, userId))) return error("forbidden", "Administrator access is required.");
  const [{ data: enquiries, error: enquiryError }, { data: quotations, error: quotationError }] = await Promise.all([
    supabase.from("service_enquiries").select("division,status"),
    supabase.from("crm_quotations").select("status,total_minor"),
  ]);
  if (enquiryError || quotationError) return error("database-error", "Could not load CRM analytics.");
  const divisionCounts = new Map<string, number>();
  const statusCounts = new Map<string, number>();
  let activeEnquiries = 0;
  for (const row of enquiries ?? []) {
    const division = typeof row.division === "string" ? row.division : "unassigned";
    divisionCounts.set(division, (divisionCounts.get(division) ?? 0) + 1);
    const status = String(row.status);
    statusCounts.set(status, (statusCounts.get(status) ?? 0) + 1);
    if (!["completed","rejected","cancelled","closed"].includes(status)) activeEnquiries++;
  }
  let acceptedQuotations = 0;
  let acceptedQuotationTotalMinor = 0;
  for (const row of quotations ?? []) {
    if (row.status === "accepted") {
      acceptedQuotations++;
      acceptedQuotationTotalMinor += Number(row.total_minor) || 0;
    }
  }
  return {
    ok: true,
    data: {
      byDivision: [...divisionCounts.entries()].map(([division, count]) => ({ division, count })),
      byStatus: [...statusCounts.entries()].map(([status, count]) => ({ status, count })),
      totalEnquiries: enquiries?.length ?? 0,
      activeEnquiries,
      acceptedQuotations,
      acceptedQuotationTotalMinor,
    },
  };
}

export async function createCrmQuotation(input: unknown): Promise<CrmResult<CrmQuotation>> {
  const supabase = await createServerClient();
  const userId = await getUser(supabase);
  if (!userId) return error("unauthenticated", "You must be logged in.");
  const validation = validateCreateCrmQuotation(input);
  if (!validation.ok) return error("invalid-data", "Please correct the quotation.", validation.issues);
  const data = validation.data!;
  const { data: enquiry, error: enquiryError } = await supabase
    .from("service_enquiries")
    .select("id,customer_user_id,professional_user_id,assigned_provider_user_id,status")
    .eq("id", data.enquiryId)
    .maybeSingle();
  if (enquiryError) return error("database-error", "Could not verify the enquiry.");
  if (!enquiry) return error("not-found", "Enquiry not found.");
  const providerId = enquiry.assigned_provider_user_id ?? enquiry.professional_user_id;
  const admin = await isAdministrator(supabase, userId);
  if (providerId !== userId && !admin) return error("forbidden", "Only the assigned provider or administrator can create a quotation.");
  let totals;
  try {
    totals = calculateCrmQuotationTotals(data.items, data.discountMinor ?? 0, data.taxMinor ?? 0);
  } catch (calculationError) {
    return error("invalid-data", calculationError instanceof Error ? calculationError.message : "Invalid quotation totals.");
  }
  const referenceNumber = `QT-${crypto.randomUUID().replace(/-/g, "").slice(0, 10).toUpperCase()}`;
  const { data: inserted, error: insertError } = await supabase
    .from("crm_quotations")
    .insert({
      enquiry_id: data.enquiryId,
      reference_number: referenceNumber,
      customer_user_id: enquiry.customer_user_id,
      provider_user_id: providerId,
      currency: data.currency,
      subtotal_minor: totals.subtotalMinor,
      discount_minor: totals.discountMinor,
      tax_minor: totals.taxMinor,
      total_minor: totals.totalMinor,
      validity_date: data.validityDate,
      terms: data.terms ?? null,
      status: "draft",
      revision: 1,
    })
    .select("*")
    .single();
  if (insertError || !inserted) return error("database-error", "Could not create the quotation.");
  const itemRows = data.items.map((item, index) => ({
    quotation_id: inserted.id,
    description: item.description,
    quantity: item.quantity,
    unit: item.unit,
    unit_price_minor: item.unitPriceMinor,
    line_total_minor: Math.round(item.quantity * item.unitPriceMinor),
    sort_order: index,
  }));
  const { error: itemsError } = await supabase.from("crm_quotation_items").insert(itemRows);
  if (itemsError) {
    await supabase.from("crm_quotations").delete().eq("id", inserted.id);
    return error("database-error", "Could not save quotation items.");
  }
  await supabase.from("crm_quotation_revisions").insert({
    quotation_id: inserted.id,
    revision: 1,
    actor_user_id: userId,
    snapshot: { quotation: inserted, items: itemRows },
  });
  await supabase.from("crm_interaction_events").insert({
    enquiry_id: data.enquiryId,
    actor_user_id: userId,
    event_type: "crm-quotation-created",
    summary: `Quotation ${referenceNumber} created`,
    metadata: { quotationId: inserted.id, status: "draft" },
  });
  return { ok: true, data: await mapQuotation(supabase, inserted, itemRows) };
}

async function mapQuotation(
  supabase: Awaited<ReturnType<typeof createServerClient>>,
  quotation: Record<string, unknown>,
  fallbackItems: readonly Record<string, unknown>[] = []
): Promise<CrmQuotation> {
  const { data: items } = await supabase
    .from("crm_quotation_items")
    .select("*")
    .eq("quotation_id", String(quotation.id))
    .order("sort_order");
  const sourceItems = items?.length ? items : fallbackItems;
  return {
    id: String(quotation.id),
    enquiryId: String(quotation.enquiry_id),
    referenceNumber: String(quotation.reference_number),
    customerUserId: String(quotation.customer_user_id),
    providerUserId: String(quotation.provider_user_id),
    currency: String(quotation.currency),
    subtotalMinor: Number(quotation.subtotal_minor),
    discountMinor: Number(quotation.discount_minor),
    taxMinor: Number(quotation.tax_minor),
    totalMinor: Number(quotation.total_minor),
    validityDate: String(quotation.validity_date),
    terms: quotation.terms == null ? undefined : String(quotation.terms),
    status: quotation.status as CrmQuotation["status"],
    revision: Number(quotation.revision),
    sentAt: quotation.sent_at == null ? undefined : String(quotation.sent_at),
    acceptedAt: quotation.accepted_at == null ? undefined : String(quotation.accepted_at),
    rejectedAt: quotation.rejected_at == null ? undefined : String(quotation.rejected_at),
    expiredAt: quotation.expired_at == null ? undefined : String(quotation.expired_at),
    createdAt: String(quotation.created_at),
    updatedAt: String(quotation.updated_at),
    items: sourceItems.map((item, index): CrmQuotationItem => ({
      id: item.id == null ? `new-${index}` : String(item.id),
      description: String(item.description),
      quantity: Number(item.quantity),
      unit: String(item.unit),
      unitPriceMinor: Number(item.unit_price_minor),
      lineTotalMinor: Number(item.line_total_minor),
      sortOrder: Number(item.sort_order ?? index),
    })),
  };
}

export async function updateCrmQuotationStatus(
  quotationId: string,
  action: "send" | "accept" | "reject"
): Promise<CrmResult<CrmQuotation>> {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(quotationId)) {
    return error("invalid-data", "Invalid quotation ID.");
  }
  if (!["send","accept","reject"].includes(action)) return error("invalid-data", "Invalid quotation action.");
  const supabase = await createServerClient();
  const userId = await getUser(supabase);
  if (!userId) return error("unauthenticated", "You must be logged in.");
  const { data: current, error: fetchError } = await supabase
    .from("crm_quotations")
    .select("*")
    .eq("id", quotationId)
    .maybeSingle();
  if (fetchError) return error("database-error", "Could not verify the quotation.");
  if (!current) return error("not-found", "Quotation not found.");
  if (action === "send" && current.provider_user_id !== userId) return error("forbidden", "Only the provider can send this quotation.");
  if (action !== "send" && current.customer_user_id !== userId) return error("forbidden", "Only the customer can accept or reject this quotation.");
  const allowed = isAllowedQuotationAction(String(current.status), action);
  if (!allowed) return error("illegal-transition", "This quotation action is not valid in its current state.");
  if ((action === "accept" || action === "reject") && isQuotationExpired(String(current.validity_date))) {
    return error("illegal-transition", "This quotation has expired.");
  }
  const now = new Date().toISOString();
  const updates: Record<string, unknown> =
    action === "send" ? { status: "sent", sent_at: now }
      : action === "accept" ? { status: "accepted", accepted_at: now }
        : { status: "rejected", rejected_at: now };
  const { data: updated, error: updateError } = await supabase
    .from("crm_quotations")
    .update(updates)
    .eq("id", quotationId)
    .select("*")
    .single();
  if (updateError || !updated) return error("database-error", "Could not update the quotation.");
  await supabase.from("crm_interaction_events").insert({
    enquiry_id: updated.enquiry_id,
    actor_user_id: userId,
    event_type: `crm-quotation-${action}`,
    summary: `Quotation ${action === "send" ? "sent" : action === "accept" ? "accepted" : "rejected"}`,
    metadata: { quotationId, status: updated.status },
  });
  if (action === "send" || action === "accept") {
    await publishEcosystemEvent({
      eventType: action === "accept" ? "quotation.accepted" : "quotation.created",
      entityType: "quotation",
      entityId: quotationId,
      idempotencyKey: `quotation:${quotationId}:${action}`,
      customerUserId: String(updated.customer_user_id),
      providerUserId: String(updated.provider_user_id),
      payload: { enquiryId: String(updated.enquiry_id), status: String(updated.status) },
    });
  }
  if (action === "accept") {
    const { data: enquiry } = await supabase
      .from("service_enquiries")
      .select("id,division,subject,details")
      .eq("id", updated.enquiry_id)
      .maybeSingle();
    await reconcileAcceptedQuotationProject({
      quotationId,
      customerUserId: String(updated.customer_user_id),
      providerUserId: String(updated.provider_user_id),
      enquiryId: String(updated.enquiry_id),
      title: String(enquiry?.subject ?? "Accepted service engagement"),
      description: String(enquiry?.details ?? "Project created from an accepted BuildCore quotation."),
      division: enquiry?.division == null ? null : String(enquiry.division),
    });
  }
  return { ok: true, data: await mapQuotation(supabase, updated) };
}

export async function requestCrmQuotationRevision(
  quotationId: string,
  reason: unknown
): Promise<CrmResult<{ quotationId: string }>> {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(quotationId)) {
    return error("invalid-data", "Invalid quotation ID.");
  }
  const text =
    typeof reason === "object" && reason !== null && "reason" in reason
      ? String((reason as { reason?: unknown }).reason ?? "").trim()
      : "";
  if (!text || text.length > 3000) return error("invalid-data", "A revision reason of 1–3000 characters is required.");
  const supabase = await createServerClient();
  const userId = await getUser(supabase);
  if (!userId) return error("unauthenticated", "You must be logged in.");
  const { data: quotation } = await supabase
    .from("crm_quotations")
    .select("id,enquiry_id,customer_user_id,status")
    .eq("id", quotationId)
    .maybeSingle();
  if (!quotation) return error("not-found", "Quotation not found.");
  if (String(quotation.customer_user_id) !== userId) return error("forbidden", "Only the customer can request a revision.");
  if (!["sent","revised"].includes(String(quotation.status))) return error("illegal-transition", "A revision can only be requested for a sent quotation.");
  await supabase.from("crm_interaction_events").insert({
    enquiry_id: quotation.enquiry_id,
    actor_user_id: userId,
    event_type: "crm-quotation-revision-requested",
    summary: "Customer requested a quotation revision",
    metadata: { quotationId, reason: text },
  });
  return { ok: true, data: { quotationId } };
}

export async function listCrmQuotations(): Promise<CrmResult<readonly CrmQuotation[]>> {
  const supabase = await createServerClient();
  const userId = await getUser(supabase);
  if (!userId) return error("unauthenticated", "You must be logged in.");
  const admin = await isAdministrator(supabase, userId);
  let query = supabase.from("crm_quotations").select("*").order("created_at", { ascending: false }).limit(100);
  if (!admin) query = query.or(`customer_user_id.eq.${userId},provider_user_id.eq.${userId}`);
  const { data, error: queryError } = await query;
  if (queryError) return error("database-error", "Could not load quotations.");
  const items: CrmQuotation[] = [];
  for (const quotation of data ?? []) items.push(await mapQuotation(supabase, quotation));
  return { ok: true, data: items };
}

export async function reviseCrmQuotation(
  quotationId: string,
  input: unknown
): Promise<CrmResult<CrmQuotation>> {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(quotationId)) {
    return error("invalid-data", "Invalid quotation ID.");
  }
  const supabase = await createServerClient();
  const userId = await getUser(supabase);
  if (!userId) return error("unauthenticated", "You must be logged in.");
  const validation = validateCreateCrmQuotation(input);
  if (!validation.ok) return error("invalid-data", "Please correct the quotation revision.", validation.issues);
  const data = validation.data!;
  const { data: current, error: fetchError } = await supabase
    .from("crm_quotations")
    .select("*")
    .eq("id", quotationId)
    .maybeSingle();
  if (fetchError) return error("database-error", "Could not verify the quotation.");
  if (!current) return error("not-found", "Quotation not found.");
  if (String(current.provider_user_id) !== userId && !(await isAdministrator(supabase, userId))) {
    return error("forbidden", "Only the provider or administrator can revise this quotation.");
  }
  if (!["draft","sent","revised"].includes(String(current.status))) {
    return error("illegal-transition", "Accepted or rejected quotations cannot be revised.");
  }
  let totals;
  try {
    totals = calculateCrmQuotationTotals(data.items, data.discountMinor ?? 0, data.taxMinor ?? 0);
  } catch (calculationError) {
    return error("invalid-data", calculationError instanceof Error ? calculationError.message : "Invalid quotation totals.");
  }
  const nextRevision = Number(current.revision) + 1;
  const itemRows = data.items.map((item, index) => ({
    quotation_id: quotationId,
    description: item.description,
    quantity: item.quantity,
    unit: item.unit,
    unit_price_minor: item.unitPriceMinor,
    line_total_minor: Math.round(item.quantity * item.unitPriceMinor),
    sort_order: index,
  }));
  const { error: deleteError } = await supabase
    .from("crm_quotation_items")
    .delete()
    .eq("quotation_id", quotationId);
  if (deleteError) return error("database-error", "Could not replace quotation items.");
  const { error: itemError } = await supabase
    .from("crm_quotation_items")
    .insert(itemRows);
  if (itemError) return error("database-error", "Could not save revised quotation items.");
  const { data: updated, error: updateError } = await supabase
    .from("crm_quotations")
    .update({
      currency: data.currency,
      subtotal_minor: totals.subtotalMinor,
      discount_minor: totals.discountMinor,
      tax_minor: totals.taxMinor,
      total_minor: totals.totalMinor,
      validity_date: data.validityDate,
      terms: data.terms ?? null,
      status: "revised",
      revision: nextRevision,
      sent_at: null,
      accepted_at: null,
      rejected_at: null,
      expired_at: null,
    })
    .eq("id", quotationId)
    .select("*")
    .single();
  if (updateError || !updated) return error("database-error", "Could not save the quotation revision.");
  await supabase.from("crm_quotation_revisions").insert({
    quotation_id: quotationId,
    revision: nextRevision,
    actor_user_id: userId,
    snapshot: { quotation: updated, items: itemRows },
  });
  await supabase.from("crm_interaction_events").insert({
    enquiry_id: updated.enquiry_id,
    actor_user_id: userId,
    event_type: "crm-quotation-revised",
    summary: `Quotation revision ${nextRevision} created`,
    metadata: { quotationId, revision: nextRevision },
  });
  return { ok: true, data: await mapQuotation(supabase, updated) };
}

function mapBooking(row: Record<string, unknown>): CrmBooking {
  return {
    id: String(row.id),
    referenceNumber: String(row.reference_number),
    customerUserId: String(row.customer_user_id),
    providerUserId: String(row.provider_user_id),
    enquiryId: row.enquiry_id == null ? undefined : String(row.enquiry_id),
    quotationId: row.quotation_id == null ? undefined : String(row.quotation_id),
    bookingType: row.booking_type as CrmBooking["bookingType"],
    title: String(row.title),
    description: row.description == null ? undefined : String(row.description),
    startsAt: String(row.starts_at),
    endsAt: String(row.ends_at),
    timezone: String(row.timezone),
    status: row.status as CrmBooking["status"],
    customerNotes: row.customer_notes == null ? undefined : String(row.customer_notes),
    providerNotes: row.provider_notes == null ? undefined : String(row.provider_notes),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export async function createCrmBooking(input: unknown): Promise<CrmResult<CrmBooking>> {
  const supabase = await createServerClient();
  const userId = await getUser(supabase);
  if (!userId) return error("unauthenticated", "You must be logged in.");
  const validation = validateCreateCrmBooking(input);
  if (!validation.ok) return error("invalid-data", "Please correct the booking.", validation.issues);
  const data = validation.data!;

  let providerUserId: string | null = null;
  if (data.quotationId) {
    const { data: quotation, error: quotationError } = await supabase
      .from("crm_quotations")
      .select("id,customer_user_id,provider_user_id,status")
      .eq("id", data.quotationId)
      .maybeSingle();
    if (quotationError) return error("database-error", "Could not verify the quotation.");
    if (!quotation) return error("not-found", "Quotation not found.");
    if (String(quotation.status) !== "accepted") return error("illegal-transition", "Bookings require an accepted quotation.");
    if (String(quotation.customer_user_id) !== userId) return error("forbidden", "Only the quotation customer can request a booking.");
    providerUserId = String(quotation.provider_user_id);
  } else if (data.enquiryId) {
    const { data: enquiry, error: enquiryError } = await supabase
      .from("service_enquiries")
      .select("id,customer_user_id,professional_user_id,assigned_provider_user_id,status")
      .eq("id", data.enquiryId)
      .maybeSingle();
    if (enquiryError) return error("database-error", "Could not verify the enquiry.");
    if (!enquiry) return error("not-found", "Enquiry not found.");
    if (String(enquiry.customer_user_id) !== userId) return error("forbidden", "Only the enquiry customer can request a booking.");
    providerUserId = String(enquiry.assigned_provider_user_id ?? enquiry.professional_user_id);
  }
  if (!providerUserId) return error("invalid-data", "A valid enquiry or accepted quotation is required.");

  if (data.idempotencyKey) {
    const { data: existing } = await supabase
      .from("crm_bookings")
      .select("*")
      .eq("customer_user_id", userId)
      .eq("idempotency_key", data.idempotencyKey)
      .maybeSingle();
    if (existing) return { ok: true, data: mapBooking(existing) };
  }

  const { data: conflict } = await supabase
    .from("crm_bookings")
    .select("id")
    .eq("provider_user_id", providerUserId)
    .eq("status", "confirmed")
    .lt("starts_at", data.endsAt)
    .gt("ends_at", data.startsAt)
    .limit(1)
    .maybeSingle();
  if (conflict) return error("illegal-transition", "The provider already has a confirmed booking in this time range.");

  const referenceNumber = `BK-${crypto.randomUUID().replace(/-/g, "").slice(0, 10).toUpperCase()}`;
  const { data: inserted, error: insertError } = await supabase
    .from("crm_bookings")
    .insert({
      reference_number: referenceNumber,
      customer_user_id: userId,
      provider_user_id: providerUserId,
      enquiry_id: data.enquiryId ?? null,
      quotation_id: data.quotationId ?? null,
      booking_type: data.bookingType,
      title: data.title,
      description: data.description ?? null,
      starts_at: data.startsAt,
      ends_at: data.endsAt,
      timezone: data.timezone,
      status: "requested",
      customer_notes: data.customerNotes ?? null,
      idempotency_key: data.idempotencyKey ?? null,
    })
    .select("*")
    .single();
  if (insertError || !inserted) return error("database-error", "Could not create the booking.");
  return { ok: true, data: mapBooking(inserted) };
}

export async function listCrmBookings(): Promise<CrmResult<readonly CrmBooking[]>> {
  const supabase = await createServerClient();
  const userId = await getUser(supabase);
  if (!userId) return error("unauthenticated", "You must be logged in.");
  const admin = await isAdministrator(supabase, userId);
  let query = supabase.from("crm_bookings").select("*").order("starts_at", { ascending: true }).limit(100);
  if (!admin) query = query.or(`customer_user_id.eq.${userId},provider_user_id.eq.${userId}`);
  const { data, error: queryError } = await query;
  if (queryError) return error("database-error", "Could not load bookings.");
  return { ok: true, data: (data ?? []).map((row) => mapBooking(row)) };
}

export async function updateCrmBooking(bookingId: string, input: unknown): Promise<CrmResult<CrmBooking>> {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(bookingId)) {
    return error("invalid-data", "Invalid booking ID.");
  }
  const supabase = await createServerClient();
  const userId = await getUser(supabase);
  if (!userId) return error("unauthenticated", "You must be logged in.");
  const validation = validateUpdateCrmBooking(input);
  if (!validation.ok) return error("invalid-data", "Please correct the booking update.", validation.issues);
  const data = validation.data!;
  const { data: current, error: fetchError } = await supabase
    .from("crm_bookings")
    .select("*")
    .eq("id", bookingId)
    .maybeSingle();
  if (fetchError) return error("database-error", "Could not verify the booking.");
  if (!current) return error("not-found", "Booking not found.");
  const admin = await isAdministrator(supabase, userId);
  if (current.customer_user_id !== userId && current.provider_user_id !== userId && !admin) {
    return error("forbidden", "Only the booking customer, provider, or administrator may update it.");
  }
  const startsAt = data.startsAt ?? current.starts_at;
  const endsAt = data.endsAt ?? current.ends_at;
  let nextStatus: CrmBooking["status"];
  if (data.action === "confirm") nextStatus = "confirmed";
  else if (data.action === "reject") nextStatus = "rejected";
  else if (data.action === "reschedule") nextStatus = "rescheduled";
  else if (data.action === "complete") nextStatus = "completed";
  else nextStatus = "cancelled";
  if (data.action === "confirm" || data.action === "reschedule") {
    const { data: conflict } = await supabase
      .from("crm_bookings")
      .select("id")
      .eq("provider_user_id", current.provider_user_id)
      .eq("status", "confirmed")
      .neq("id", bookingId)
      .lt("starts_at", endsAt)
      .gt("ends_at", startsAt)
      .limit(1)
      .maybeSingle();
    if (conflict) return error("illegal-transition", "The provider already has a confirmed booking in this time range.");
  }
  const allowed = isAllowedBookingTransition(String(current.status), data.action);
  if (!allowed) return error("illegal-transition", "This booking action is not valid in its current state.");
  if (data.action === "reject" && current.provider_user_id !== userId && !admin) {
    return error("forbidden", "Only the provider or administrator can reject a booking.");
  }
  if (data.action === "confirm" && current.provider_user_id !== userId && !admin) {
    return error("forbidden", "Only the provider or administrator can confirm a booking.");
  }
  if (data.action === "reschedule" && current.customer_user_id !== userId && current.provider_user_id !== userId && !admin) {
    return error("forbidden", "Only a booking participant may reschedule it.");
  }
  const updates: Record<string, unknown> = {
    status: nextStatus,
    starts_at: startsAt,
    ends_at: endsAt,
  };
  if (data.timezone) updates.timezone = data.timezone;
  if (data.providerNotes !== undefined) updates.provider_notes = data.providerNotes;
  const { data: updated, error: updateError } = await supabase
    .from("crm_bookings")
    .update(updates)
    .eq("id", bookingId)
    .select("*")
    .single();
  if (updateError || !updated) return error("database-error", "Could not update the booking.");
  if (data.action === "confirm") {
    await publishEcosystemEvent({
      eventType: "booking.confirmed",
      entityType: "booking",
      entityId: bookingId,
      idempotencyKey: `booking:${bookingId}:${data.action}`,
      customerUserId: String(updated.customer_user_id),
      providerUserId: String(updated.provider_user_id),
      payload: { enquiryId: updated.enquiry_id ?? null, quotationId: updated.quotation_id ?? null, status: String(updated.status) },
    });
  }
  return { ok: true, data: mapBooking(updated) };
}

function mapServiceOrder(row: Record<string, unknown>): CrmServiceOrder {
  return {
    id: String(row.id),
    referenceNumber: String(row.reference_number),
    customerUserId: String(row.customer_user_id),
    providerUserId: String(row.provider_user_id),
    enquiryId: row.enquiry_id == null ? undefined : String(row.enquiry_id),
    quotationId: row.quotation_id == null ? undefined : String(row.quotation_id),
    serviceCategory: String(row.service_category),
    description: String(row.description),
    currency: String(row.currency),
    agreedTotalMinor: Number(row.agreed_total_minor),
    scheduledStartsAt: row.scheduled_starts_at == null ? undefined : String(row.scheduled_starts_at),
    scheduledEndsAt: row.scheduled_ends_at == null ? undefined : String(row.scheduled_ends_at),
    timezone: String(row.timezone),
    assignedUserId: row.assigned_user_id == null ? undefined : String(row.assigned_user_id),
    status: row.status as CrmServiceOrder["status"],
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export async function createCrmServiceOrder(input: unknown): Promise<CrmResult<CrmServiceOrder>> {
  const supabase = await createServerClient();
  const userId = await getUser(supabase);
  if (!userId) return error("unauthenticated", "You must be logged in.");
  const validation = validateCreateCrmServiceOrder(input);
  if (!validation.ok) return error("invalid-data", "Please correct the service order.", validation.issues);
  const data = validation.data!;

  let customerUserId: string | null = null;
  let providerUserId: string | null = null;
  if (data.quotationId) {
    const { data: quotation } = await supabase
      .from("crm_quotations")
      .select("id,customer_user_id,provider_user_id,status,currency,total_minor,enquiry_id")
      .eq("id", data.quotationId)
      .maybeSingle();
    if (!quotation) return error("not-found", "Quotation not found.");
    if (String(quotation.status) !== "accepted") return error("invalid-data", "Only accepted quotations may create service orders.");
    customerUserId = String(quotation.customer_user_id);
    providerUserId = String(quotation.provider_user_id);
  }
  if (data.enquiryId) {
    const { data: enquiry } = await supabase
      .from("service_enquiries")
      .select("id,customer_user_id,professional_user_id,assigned_provider_user_id")
      .eq("id", data.enquiryId)
      .maybeSingle();
    if (!enquiry) return error("not-found", "Enquiry not found.");
    const enquiryCustomerId = String(enquiry.customer_user_id);
    const enquiryProviderId = String(enquiry.assigned_provider_user_id ?? enquiry.professional_user_id);
    if (customerUserId && customerUserId !== enquiryCustomerId) return error("invalid-data", "The enquiry and quotation belong to different customers.");
    if (providerUserId && providerUserId !== enquiryProviderId) return error("invalid-data", "The enquiry and quotation belong to different professionals.");
    customerUserId = enquiryCustomerId;
    providerUserId = enquiryProviderId;
  }
  if (!customerUserId || !providerUserId) return error("invalid-data", "A valid enquiry or accepted quotation is required.");
  if (providerUserId !== userId && !(await isAdministrator(supabase, userId))) {
    return error("forbidden", "Only the provider or administrator can create a service order.");
  }
  if (data.idempotencyKey) {
    const { data: existing } = await supabase
      .from("crm_service_orders")
      .select("*")
      .eq("customer_user_id", customerUserId)
      .eq("provider_user_id", providerUserId)
      .eq("idempotency_key", data.idempotencyKey)
      .maybeSingle();
    if (existing) return { ok: true, data: mapServiceOrder(existing) };
  }
  const referenceNumber = `SO-${crypto.randomUUID().replace(/-/g, "").slice(0, 10).toUpperCase()}`;
  const { data: inserted, error: insertError } = await supabase
    .from("crm_service_orders")
    .insert({
      reference_number: referenceNumber,
      customer_user_id: customerUserId,
      provider_user_id: providerUserId,
      enquiry_id: data.enquiryId ?? null,
      quotation_id: data.quotationId ?? null,
      service_category: data.serviceCategory,
      description: data.description,
      currency: data.currency,
      agreed_total_minor: data.agreedTotalMinor,
      scheduled_starts_at: data.scheduledStartsAt ?? null,
      scheduled_ends_at: data.scheduledEndsAt ?? null,
      timezone: data.timezone ?? "UTC",
      assigned_user_id: data.assignedUserId ?? null,
      status: "awaiting_confirmation",
      idempotency_key: data.idempotencyKey ?? null,
    })
    .select("*")
    .single();
  if (insertError || !inserted) return error("database-error", "Could not create the service order.");
  await supabase.from("crm_service_order_events").insert({
    order_id: inserted.id,
    actor_user_id: userId,
    event_type: "service-order-created",
    summary: `Service order ${referenceNumber} created`,
    metadata: { status: "awaiting_confirmation" },
  });
  await publishEcosystemEvent({
    eventType: "order.created",
    entityType: "service-order",
    entityId: inserted.id,
    idempotencyKey: `service-order:${inserted.id}:created`,
    customerUserId: String(inserted.customer_user_id),
    providerUserId: String(inserted.provider_user_id),
    payload: { enquiryId: inserted.enquiry_id ?? null, quotationId: inserted.quotation_id ?? null, status: String(inserted.status) },
  });
  return { ok: true, data: mapServiceOrder(inserted) };
}

export async function listCrmServiceOrders(): Promise<CrmResult<readonly CrmServiceOrder[]>> {
  const supabase = await createServerClient();
  const userId = await getUser(supabase);
  if (!userId) return error("unauthenticated", "You must be logged in.");
  const admin = await isAdministrator(supabase, userId);
  let query = supabase.from("crm_service_orders").select("*").order("created_at", { ascending: false }).limit(100);
  if (!admin) query = query.or(`customer_user_id.eq.${userId},provider_user_id.eq.${userId},assigned_user_id.eq.${userId}`);
  const { data, error: queryError } = await query;
  if (queryError) return error("database-error", "Could not load service orders.");
  return { ok: true, data: (data ?? []).map((row) => mapServiceOrder(row)) };
}

export async function updateCrmServiceOrder(orderId: string, input: unknown): Promise<CrmResult<CrmServiceOrder>> {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(orderId)) {
    return error("invalid-data", "Invalid service order ID.");
  }
  const supabase = await createServerClient();
  const userId = await getUser(supabase);
  if (!userId) return error("unauthenticated", "You must be logged in.");
  const validation = validateUpdateCrmServiceOrder(input);
  if (!validation.ok) return error("invalid-data", "Please correct the service order.", validation.issues);
  const data = validation.data!;
  const { data: current, error: fetchError } = await supabase
    .from("crm_service_orders")
    .select("*")
    .eq("id", orderId)
    .maybeSingle();
  if (fetchError) return error("database-error", "Could not verify the service order.");
  if (!current) return error("not-found", "Service order not found.");
  const admin = await isAdministrator(supabase, userId);
  if (current.customer_user_id !== userId && current.provider_user_id !== userId && current.assigned_user_id !== userId && !admin) {
    return error("forbidden", "Only authorized service order participants may update it.");
  }
  const oldStatus = String(current.status);
  const nextStatus = data.status;
  const allowed = isAllowedServiceOrderTransition(oldStatus, nextStatus);
  if (!allowed) return error("illegal-transition", "This service order status transition is not valid.");
  if (current.provider_user_id !== userId && current.assigned_user_id !== userId && !admin && ["confirmed","scheduled","in_progress","awaiting_customer_approval","disputed"].includes(nextStatus)) {
    return error("forbidden", "Only the provider or assigned personnel may progress this service order.");
  }
  if (current.customer_user_id === userId && nextStatus !== "completed" && nextStatus !== "cancelled" && nextStatus !== "disputed") {
    return error("forbidden", "Customers may only approve, cancel or dispute a service order.");
  }
  const updates: Record<string, unknown> = { status: nextStatus };
  if (data.scheduledStartsAt !== undefined) updates.scheduled_starts_at = data.scheduledStartsAt;
  if (data.scheduledEndsAt !== undefined) updates.scheduled_ends_at = data.scheduledEndsAt;
  if (data.timezone !== undefined) updates.timezone = data.timezone;
  if (data.assignedUserId !== undefined) updates.assigned_user_id = data.assignedUserId;
  const { data: updated, error: updateError } = await supabase
    .from("crm_service_orders")
    .update(updates)
    .eq("id", orderId)
    .select("*")
    .single();
  if (updateError || !updated) return error("database-error", "Could not update the service order.");
  await supabase.from("crm_service_order_events").insert({
    order_id: orderId,
    actor_user_id: userId,
    event_type: "service-order-status-changed",
    summary: `Service order changed to ${nextStatus}`,
    metadata: { previousStatus: oldStatus, status: nextStatus },
  });
  return { ok: true, data: mapServiceOrder(updated) };
}

export async function setCrmAvailability(
  startsAt: unknown,
  endsAt: unknown,
  timezone: unknown
): Promise<CrmResult<Record<string, unknown>>> {
  const supabase = await createServerClient();
  const userId = await getUser(supabase);
  if (!userId) return error("unauthenticated", "You must be logged in.");
  if (typeof startsAt !== "string" || typeof endsAt !== "string" || typeof timezone !== "string") {
    return error("invalid-data", "Availability start, end and timezone are required.");
  }
  const start = new Date(startsAt);
  const end = new Date(endsAt);
  if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime()) || end <= start) {
    return error("invalid-data", "Availability end must be after its start.");
  }
  const { data, error: insertError } = await supabase
    .from("crm_booking_availability")
    .insert({
      provider_user_id: userId,
      starts_at: start.toISOString(),
      ends_at: end.toISOString(),
      timezone,
      status: "available",
    })
    .select("*")
    .single();
  if (insertError || !data) return error("database-error", "Could not save availability.");
  return { ok: true, data: data as Record<string, unknown> };
}

export async function listCrmAvailability(providerUserId: string): Promise<CrmResult<readonly Record<string, unknown>[]>> {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(providerUserId)) {
    return error("invalid-data", "Invalid provider ID.");
  }
  const supabase = await createServerClient();
  const userId = await getUser(supabase);
  if (!userId) return error("unauthenticated", "You must be logged in.");
  const { data, error: queryError } = await supabase
    .from("crm_booking_availability")
    .select("*")
    .eq("provider_user_id", providerUserId)
    .eq("status", "available")
    .gte("ends_at", new Date().toISOString())
    .order("starts_at", { ascending: true })
    .limit(100);
  if (queryError) return error("database-error", "Could not load availability.");
  return { ok: true, data: (data ?? []) as Record<string, unknown>[] };
}
