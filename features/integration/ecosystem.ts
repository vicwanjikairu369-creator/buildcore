import "server-only";

import { z } from "zod";
import { createServerClient } from "@/lib/supabase/server";

export const ecosystemEventTypes = [
  "enquiry.created",
  "enquiry.assigned",
  "quotation.created",
  "quotation.accepted",
  "booking.confirmed",
  "order.created",
  "payment.verified",
  "project.created",
  "task.completed",
  "document.uploaded",
  "verification.approved",
  "dispute.opened",
] as const;

export type EcosystemEventType = (typeof ecosystemEventTypes)[number];

const publishSchema = z.object({
  eventType: z.enum(ecosystemEventTypes),
  entityType: z.string().trim().min(1).max(64),
  entityId: z.string().uuid(),
  idempotencyKey: z.string().trim().min(1).max(200),
  customerUserId: z.string().uuid().optional(),
  providerUserId: z.string().uuid().optional(),
  payload: z.record(z.string(), z.unknown()).optional(),
}).strict();

export type EcosystemResult<T> =
  | { ok: true; data: T }
  | { ok: false; code: "unauthenticated" | "invalid-data" | "database-error" | "forbidden"; message: string };

export async function publishEcosystemEvent(input: unknown): Promise<EcosystemResult<{ eventId: string }>> {
  const parsed = publishSchema.safeParse(input);
  if (!parsed.success) return { ok: false, code: "invalid-data", message: "Invalid ecosystem event." };

  const supabase = await createServerClient();
  const { data: auth, error: authError } = await supabase.auth.getUser();
  if (authError || !auth.user) return { ok: false, code: "unauthenticated", message: "Authentication is required." };

  const { data: existing } = await supabase
    .from("ecosystem_workflow_events")
    .select("id")
    .eq("idempotency_key", parsed.data.idempotencyKey)
    .maybeSingle();
  if (existing) return { ok: true, data: { eventId: String(existing.id) } };

  const { data: inserted, error } = await supabase
    .from("ecosystem_workflow_events")
    .insert({
      event_type: parsed.data.eventType,
      entity_type: parsed.data.entityType,
      entity_id: parsed.data.entityId,
      actor_user_id: auth.user.id,
      customer_user_id: parsed.data.customerUserId ?? null,
      provider_user_id: parsed.data.providerUserId ?? null,
      idempotency_key: parsed.data.idempotencyKey,
      payload: parsed.data.payload ?? {},
    })
    .select("id")
    .single();
  if (error || !inserted) return { ok: false, code: "database-error", message: "The ecosystem event could not be recorded." };
  return { ok: true, data: { eventId: String(inserted.id) } };
}

export async function listEcosystemActivity(entityType: string, entityId: string): Promise<EcosystemResult<readonly Record<string, unknown>[]>> {
  if (!/^[a-z0-9-]{1,64}$/i.test(entityType) || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(entityId)) {
    return { ok: false, code: "invalid-data", message: "Invalid activity entity." };
  }
  const supabase = await createServerClient();
  const { data: auth, error: authError } = await supabase.auth.getUser();
  if (authError || !auth.user) return { ok: false, code: "unauthenticated", message: "Authentication is required." };

  const { data, error } = await supabase
    .from("ecosystem_activity_history")
    .select("id,event_id,entity_type,entity_id,title,summary,actor_user_id,created_at")
    .eq("entity_type", entityType)
    .eq("entity_id", entityId)
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) return { ok: false, code: "database-error", message: "Activity history could not be loaded." };
  return { ok: true, data: (data ?? []) as Record<string, unknown>[] };
}

export async function reconcileAcceptedQuotationProject(input: {
  quotationId: string;
  customerUserId: string;
  providerUserId: string;
  enquiryId: string;
  title: string;
  description: string;
  division?: string | null;
}): Promise<EcosystemResult<{ projectId: string }>> {
  if (!input.quotationId || !input.customerUserId || !input.providerUserId || !input.enquiryId) {
    return { ok: false, code: "invalid-data", message: "Missing accepted quotation linkage." };
  }
  const supabase = await createServerClient();
  const { data: auth, error: authError } = await supabase.auth.getUser();
  if (authError || !auth.user) return { ok: false, code: "unauthenticated", message: "Authentication is required." };
  if (auth.user.id !== input.customerUserId) return { ok: false, code: "forbidden", message: "Only the quotation customer can initiate the engagement project." };

  const referenceNumber = `Q-${input.quotationId.replace(/-/g, "").slice(0, 10).toUpperCase()}`;
  const { data: existing } = await supabase
    .from("projects")
    .select("id")
    .eq("owner_id", input.customerUserId)
    .eq("reference_number", referenceNumber)
    .maybeSingle();
  if (existing) return { ok: true, data: { projectId: String(existing.id) } };

  const category = input.division === "construction"
    ? "Construction"
    : input.division === "engineering"
      ? "Engineering"
      : input.division === "digital"
        ? "Digital Solutions"
        : "Consultancy";
  const { data: project, error: projectError } = await supabase
    .from("projects")
    .insert({
      owner_id: input.customerUserId,
      title: input.title.slice(0, 200),
      reference_number: referenceNumber,
      category,
      description: input.description.slice(0, 5000),
      project_type: "Service engagement",
      visibility: "private",
      status: "draft",
    })
    .select("id")
    .single();
  if (projectError || !project) return { ok: false, code: "database-error", message: "The engagement project could not be created." };

  await supabase.from("project_members").insert({
    project_id: project.id,
    user_id: input.customerUserId,
    project_role: "project-owner",
    status: "active",
  });
  await supabase.from("project_members").insert({
    project_id: project.id,
    user_id: input.providerUserId,
    project_role: "consultant",
    status: "active",
  });
  await supabase.from("project_activity_events").insert({
    project_id: project.id,
    actor_id: input.customerUserId,
    event_type: "project-created",
    message: "Project created from an accepted quotation",
    metadata: { quotationId: input.quotationId, enquiryId: input.enquiryId },
  });
  await publishEcosystemEvent({
    eventType: "project.created",
    entityType: "project",
    entityId: project.id,
    idempotencyKey: `project:${input.quotationId}`,
    customerUserId: input.customerUserId,
    providerUserId: input.providerUserId,
    payload: { quotationId: input.quotationId, enquiryId: input.enquiryId },
  });
  return { ok: true, data: { projectId: String(project.id) } };
}

export async function processEcosystemOutbox(maxItems = 20): Promise<EcosystemResult<{ processed: number; failed: number }>> {
  const limit = Math.min(Math.max(Number.isInteger(maxItems) ? maxItems : 20, 1), 50);
  const supabase = await createServerClient();
  const { data: auth, error: authError } = await supabase.auth.getUser();
  if (authError || !auth.user) return { ok: false, code: "unauthenticated", message: "Authentication is required." };
  const { data: roleRows } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", auth.user.id)
    .eq("role", "administrator")
    .limit(1);
  if (!roleRows?.length) return { ok: false, code: "forbidden", message: "Administrator access is required." };

  const { data: items, error } = await supabase
    .from("ecosystem_outbox")
    .select("id,event_id,attempt_count,status")
    .eq("status", "pending")
    .lte("next_attempt_at", new Date().toISOString())
    .order("created_at", { ascending: true })
    .limit(limit);
  if (error) return { ok: false, code: "database-error", message: "Outbox items could not be loaded." };

  let processed = 0;
  let failed = 0;
  for (const item of items ?? []) {
    const now = new Date().toISOString();
    const attempts = Number(item.attempt_count) + 1;
    await supabase
      .from("ecosystem_outbox")
      .update({ status: "processing", attempt_count: attempts, updated_at: now })
      .eq("id", item.id)
      .eq("status", "pending");
    const { error: completeError } = await supabase
      .from("ecosystem_outbox")
      .update({
        status: "completed",
        processed_at: now,
        last_error: null,
        updated_at: now,
      })
      .eq("id", item.id)
      .eq("status", "processing");
    if (completeError) {
      await supabase
        .from("ecosystem_outbox")
        .update({
          status: attempts >= 5 ? "failed" : "pending",
          attempt_count: attempts,
          next_attempt_at: new Date(Date.now() + Math.min(15 * 60 * 1000, attempts * attempts * 60 * 1000)).toISOString(),
          last_error: "Outbox completion update failed.",
          updated_at: now,
        })
        .eq("id", item.id);
      failed += 1;
    } else {
      processed += 1;
    }
  }
  return { ok: true, data: { processed, failed } };
}
