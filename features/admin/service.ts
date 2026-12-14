import 'server-only';

import { createServerClient } from '@/lib/supabase/server';
import {
  requireAdministrator,
  requirePermission,
  AuthServiceError,
  ForbiddenError,
  MissingProfileError,
  UnauthenticatedError,
} from '@/lib/auth/guard';
import { isUserRole } from '@/lib/auth/roles';
import type { AdminActivityItem, AdminMetric, AdminOverview, AdminUserRow } from './types';
import { adminModerationSchema, validateAdminRoleMutation } from './validation';
import { z } from 'zod';

export type AdminServiceResult<T> =
  | { readonly ok: true; readonly data: T }
  | { readonly ok: false; readonly code: 'unauthenticated' | 'forbidden' | 'database-error'; readonly message: string };

export async function getAdminOverview(): Promise<AdminServiceResult<AdminOverview>> {
  try {
    await requireAdministrator();
  } catch (error) {
    if (error instanceof UnauthenticatedError) {
      return { ok: false, code: 'unauthenticated', message: 'Authentication is required.' };
    }
    if (error instanceof ForbiddenError || error instanceof MissingProfileError) {
      return { ok: false, code: 'forbidden', message: 'Administrator access is required.' };
    }
    if (error instanceof AuthServiceError) {
      return { ok: false, code: 'database-error', message: 'The administrator session could not be verified.' };
    }
    throw error;
  }

  let supabase: Awaited<ReturnType<typeof createServerClient>>;
  try {
    supabase = await createServerClient();
  } catch {
    return { ok: false, code: 'database-error', message: 'The administrator data service is unavailable.' };
  }

  const [profiles, roles, projects, enquiries, credentials, marketplaceProperties, marketplaceCourses, supplierProducts, paymentAttempts, projectIssues] = await Promise.all([
    count(supabase, 'profiles'),
    countRowsByRole(supabase),
    count(supabase, 'projects'),
    countWithStatuses(supabase, 'service_enquiries', 'status', ['new', 'open', 'responded']),
    countWithStatuses(supabase, 'professional_credentials', 'verification_status', ['submitted', 'under_review']),
    count(supabase, 'marketplace_properties'),
    count(supabase, 'marketplace_courses'),
    count(supabase, 'marketplace_supplier_products'),
    count(supabase, 'financial_payment_attempts'),
    countWithStatuses(supabase, 'project_field_issues', 'status', ['open', 'assigned', 'in_progress', 'escalated']),
  ]);

  const marketplaceCount = sumCounts(marketplaceProperties, marketplaceCourses, supplierProducts);

  const metrics: readonly AdminMetric[] = [
    metric('Total registered users', profiles),
    metric('Customers', roles.customers),
    metric('Professionals', roles.professionals),
    metric('Suppliers', roles.suppliers),
    metric('Property owners', roles.propertyOwners),
    metric('Property agents', roles.propertyAgents),
    metric('Learners', roles.learners),
    metric('Projects', projects),
    metric('Open service enquiries', enquiries),
    metric('Pending verifications', credentials),
    metric('Marketplace listings', marketplaceCount),
    metric('Open project issues', projectIssues),
    metric('Payments & transactions', {
      value: paymentAttempts.value,
      unavailableReason: paymentAttempts.unavailableReason,
    }),
  ];

  const activity = await getRecentActivity(supabase);
  return {
    ok: true,
    data: {
      metrics,
      recentActivity: activity.items,
      activityUnavailableReason: activity.unavailableReason,
      activityWarning: activity.warning,
    },
  };
}

interface CountResult {
  readonly value: number | null;
  readonly unavailableReason?: string;
}

async function count(supabase: Awaited<ReturnType<typeof createServerClient>>, table: string): Promise<CountResult> {
  const { count, error } = await supabase
    .from(table)
    .select('id', { count: 'exact', head: true });
  if (error) return { value: null, unavailableReason: 'This database table or policy could not be queried.' };
  return { value: count ?? 0 };
}

async function countWithStatuses(
  supabase: Awaited<ReturnType<typeof createServerClient>>,
  table: string,
  column: string,
  statuses: readonly string[]
): Promise<CountResult> {
  const { count, error } = await supabase
    .from(table)
    .select('id', { count: 'exact', head: true })
    .in(column, statuses);
  if (error) return { value: null, unavailableReason: `Records from ${table} could not be queried.` };
  return { value: count ?? 0 };
}

async function countRowsByRole(supabase: Awaited<ReturnType<typeof createServerClient>>) {
  const result = await Promise.all([
    roleCount(supabase, 'customer'),
    roleCount(supabase, 'professional'),
    roleCount(supabase, 'supplier'),
    roleCount(supabase, 'property_owner'),
    roleCount(supabase, 'property_agent'),
    roleCount(supabase, 'student'),
  ]);

  return {
    customers: result[0],
    professionals: result[1],
    suppliers: result[2],
    propertyOwners: result[3],
    propertyAgents: result[4],
    learners: result[5],
  };
}

async function roleCount(supabase: Awaited<ReturnType<typeof createServerClient>>, role: string): Promise<CountResult> {
  const { count, error } = await supabase
    .from('user_roles')
    .select('user_id', { count: 'exact', head: true })
    .eq('role', role);
  if (error) return { value: null, unavailableReason: 'Role assignments could not be queried.' };
  return { value: count ?? 0 };
}

async function getRecentActivity(supabase: Awaited<ReturnType<typeof createServerClient>>): Promise<{
  items: readonly AdminActivityItem[];
  unavailableReason?: string;
  warning?: string;
}> {
  const [auditEvents, credentialReviews, projectActivity, enquiries] = await Promise.all([
    supabase.from('admin_audit_events').select('id, action, target_type, created_at').order('created_at', { ascending: false }).limit(5),
    supabase.from('credential_reviews').select('id, decision, decided_at').order('decided_at', { ascending: false }).limit(5),
    supabase.from('project_activity_events').select('id, event_type, created_at').order('created_at', { ascending: false }).limit(5),
    supabase.from('service_enquiries').select('id, created_at').order('created_at', { ascending: false }).limit(5),
  ]);

  const items: AdminActivityItem[] = [];
  if (!auditEvents.error) {
    for (const row of auditEvents.data ?? []) {
      items.push({
        id: `audit-${row.id}`,
        title: `Admin action: ${row.action}`,
        detail: row.target_type ? `Target type: ${row.target_type}` : 'Administrative action recorded',
        createdAt: row.created_at,
        href: '/admin/audit',
      });
    }
  }
  if (!credentialReviews.error) {
    for (const row of credentialReviews.data ?? []) {
      items.push({
        id: `credential-${row.id}`,
        title: `Credential review: ${row.decision}`,
        detail: 'Professional credential review recorded',
        createdAt: row.decided_at,
        href: '/admin/professional-verification',
      });
    }
  }
  if (!projectActivity.error) {
    for (const row of projectActivity.data ?? []) {
      items.push({
        id: `project-${row.id}`,
        title: `Project activity: ${row.event_type}`,
        detail: 'A project event was recorded.',
        createdAt: row.created_at,
        href: '/admin/projects',
      });
    }
  }
  if (!enquiries.error) {
    for (const row of enquiries.data ?? []) {
      items.push({
        id: `enquiry-${row.id}`,
        title: 'Service enquiry submitted',
        detail: 'A service enquiry was recorded.',
        createdAt: row.created_at,
        href: '/admin/enquiries',
      });
    }
  }

  const errors = [auditEvents, credentialReviews, projectActivity, enquiries].filter((result) => result.error).length;
  const result = items
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 12);

  if (errors === 4) {
    return {
      items: result,
      unavailableReason: 'Activity sources could not be queried. Check the database schema and administrator read policies.',
    };
  }
  return {
    items: result,
    warning: errors > 0 ? 'Some activity sources were unavailable; the events shown may be incomplete.' : undefined,
  };
}

function metric(label: string, result: CountResult): AdminMetric {
  return {
    label,
    value: result.value,
    unavailableReason: result.unavailableReason,
  };
}

function sumCounts(...results: readonly CountResult[]): CountResult {
  if (results.some((result) => result.value === null)) {
    return {
      value: null,
      unavailableReason: 'One or more marketplace data sources could not be queried.',
    };
  }
  return { value: results.reduce((sum, result) => sum + (result.value ?? 0), 0) };
}

export type AdminMutationResult =
  | { readonly ok: true; readonly message: string }
  | { readonly ok: false; readonly code: 'unauthenticated' | 'forbidden' | 'invalid-data' | 'not-found' | 'database-error'; readonly message: string };

async function requireAdminForPermission(permission: 'users.manage' | 'roles.manage' | 'professionals.verify' | 'properties.manage' | 'catalog.manage' | 'courses.manage' | 'audit_logs.read') {
  try {
    await requirePermission(permission);
  } catch (error) {
    if (error instanceof UnauthenticatedError) return { ok: false as const, code: 'unauthenticated' as const, message: 'Authentication is required.' };
    if (error instanceof ForbiddenError || error instanceof MissingProfileError) return { ok: false as const, code: 'forbidden' as const, message: 'Administrator access is required.' };
    return { ok: false as const, code: 'database-error' as const, message: 'The administrator session could not be verified.' };
  }
  return { ok: true as const };
}

async function recordAdminAudit(
  supabase: Awaited<ReturnType<typeof createServerClient>>,
  actorId: string,
  action: string,
  targetType: string,
  targetId: string,
  outcome: 'attempted' | 'succeeded' | 'rejected',
  reason: string,
  metadata: Record<string, unknown> = {}
) {
  const { error } = await supabase.from('admin_audit_events').insert({
    actor_id: actorId,
    action,
    target_type: targetType,
    target_id: targetId,
    metadata: { reason, outcome, ...metadata },
  });
  return error ? false : true;
}

export async function listAdminUsers(input: { search?: string; role?: string; limit?: number } = {}):
  Promise<AdminServiceResult<readonly AdminUserRow[]>> {
  const guard = await requireAdminForPermission('users.manage');
  if (!guard.ok) return guard;
  let supabase: Awaited<ReturnType<typeof createServerClient>>;
  try {
    supabase = await createServerClient();
  } catch {
    return { ok: false, code: 'database-error', message: 'The account directory is unavailable.' };
  }

  const limit = Math.min(Math.max(input.limit ?? 100, 1), 200);
  let query = supabase
    .from('profiles')
    .select('id, display_name, username, country, city, created_at')
    .order('created_at', { ascending: false })
    .limit(limit);
  const search = input.search?.trim();
  if (search) {
    query = query.or(`display_name.ilike.%${search}%,username.ilike.%${search}%`);
  }

  const profilesResult = await query;
  if (profilesResult.error) return { ok: false, code: 'database-error', message: 'Registered profiles could not be loaded.' };

  const profileIds = (profilesResult.data ?? []).map((row) => String(row.id));
  const rolesResult = profileIds.length
    ? await supabase.from('user_roles').select('user_id, role').in('user_id', profileIds)
    : { data: [] as { user_id: string; role: string }[], error: null };
  if (rolesResult.error) return { ok: false, code: 'database-error', message: 'User roles could not be loaded.' };

  const rolesByUser = new Map<string, string[]>();
  for (const row of rolesResult.data ?? []) {
    const userId = String(row.user_id);
    rolesByUser.set(userId, [...(rolesByUser.get(userId) ?? []), String(row.role)]);
  }

  const roleFilter = input.role && isUserRole(input.role) ? input.role : null;
  const rows = (profilesResult.data ?? [])
    .map((row) => ({
      id: String(row.id),
      displayName: String(row.display_name),
      username: row.username == null ? null : String(row.username),
      country: row.country == null ? null : String(row.country),
      city: row.city == null ? null : String(row.city),
      createdAt: String(row.created_at),
      roles: rolesByUser.get(String(row.id)) ?? [],
    }))
    .filter((row) => !roleFilter || row.roles.includes(roleFilter));

  return { ok: true, data: rows };
}

export async function mutateAdminUserRole(userId: string, input: unknown): Promise<AdminMutationResult> {
  const validation = validateAdminRoleMutation(input);
  if (!validation.ok) return { ok: false, code: 'invalid-data', message: validation.message };
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(userId)) {
    return { ok: false, code: 'invalid-data', message: 'Invalid user ID.' };
  }

  const supabase = await createServerClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { ok: false, code: 'unauthenticated', message: 'Authentication is required.' };
  if (auth.user.id === userId) return { ok: false, code: 'forbidden', message: 'Administrators cannot change their own role assignments.' };
  if (validation.data.role === 'administrator') return { ok: false, code: 'forbidden', message: 'Administrator elevation requires a separate privileged workflow.' };

  const guard = await requireAdminForPermission('roles.manage');
  if (!guard.ok) return guard;

  const { data: targetProfile } = await supabase.from('profiles').select('id').eq('id', userId).maybeSingle();
  if (!targetProfile) return { ok: false, code: 'not-found', message: 'User not found.' };

  const auditStarted = await recordAdminAudit(supabase, auth.user.id, `role.${validation.data.action}`, 'user_role', userId, 'attempted', validation.data.reason, { role: validation.data.role });
  if (!auditStarted) return { ok: false, code: 'database-error', message: 'The audit trail is unavailable. No role change was applied.' };

  if (validation.data.action === 'grant') {
    const { error } = await supabase.from('user_roles').insert({
      user_id: userId,
      role: validation.data.role,
      granted_by: auth.user.id,
    });
    if (error) return { ok: false, code: 'database-error', message: 'The role could not be assigned.' };
  } else {
    const { error } = await supabase
      .from('user_roles')
      .delete()
      .eq('user_id', userId)
      .eq('role', validation.data.role);
    if (error) return { ok: false, code: 'database-error', message: 'The role could not be revoked.' };
  }

  await recordAdminAudit(supabase, auth.user.id, `role.${validation.data.action}`, 'user_role', userId, 'succeeded', validation.data.reason, { role: validation.data.role });
  return { ok: true, message: validation.data.action === 'grant' ? 'Role assigned.' : 'Role revoked.' };
}

const credentialDecisionSchema = z.object({
  credentialId: z.string().uuid(),
  decision: z.enum(['under_review', 'verified', 'rejected', 'expired']),
  reason: z.string().trim().min(3).max(2000),
}).strict();

export async function reviewAdminCredential(input: unknown): Promise<AdminMutationResult> {
  const validation = credentialDecisionSchema.safeParse(input);
  if (!validation.success) return { ok: false, code: 'invalid-data', message: 'Please provide a valid credential decision and reason.' };
  const guard = await requireAdminForPermission('professionals.verify');
  if (!guard.ok) return guard;

  const supabase = await createServerClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { ok: false, code: 'unauthenticated', message: 'Authentication is required.' };

  const { data: credential, error: credentialError } = await supabase
    .from('professional_credentials')
    .select('id, user_id, verification_status')
    .eq('id', validation.data.credentialId)
    .maybeSingle();
  if (credentialError) return { ok: false, code: 'database-error', message: 'The credential could not be loaded.' };
  if (!credential) return { ok: false, code: 'not-found', message: 'Credential not found.' };
  if (String(credential.user_id) === auth.user.id) return { ok: false, code: 'forbidden', message: 'You cannot review your own credential.' };

  const currentStatus = String(credential.verification_status);
  const decision = validation.data.decision;
  const allowed =
    (currentStatus === 'submitted' || currentStatus === 'unverified') ||
    (currentStatus === 'under_review' && ['verified', 'rejected', 'expired'].includes(decision)) ||
    (currentStatus === 'rejected' && decision === 'under_review') ||
    (currentStatus === 'verified' && decision === 'expired');
  if (!allowed) return { ok: false, code: 'forbidden', message: `Cannot apply "${decision}" from "${currentStatus}".` };

  const auditStarted = await recordAdminAudit(supabase, auth.user.id, `credential.${decision}`, 'professional_credential', validation.data.credentialId, 'attempted', validation.data.reason, { previousStatus: currentStatus });
  if (!auditStarted) return { ok: false, code: 'database-error', message: 'The audit trail is unavailable. No credential decision was applied.' };

  const newStatus = decision === 'verified' ? 'verified' : decision === 'rejected' ? 'rejected' : decision === 'expired' ? 'expired' : 'under_review';
  const now = new Date().toISOString();
  const { error: updateError } = await supabase
    .from('professional_credentials')
    .update({
      verification_status: newStatus,
      verified_at: newStatus === 'verified' ? now : null,
      verified_by: newStatus === 'verified' ? auth.user.id : null,
      updated_at: now,
    })
    .eq('id', validation.data.credentialId);
  if (updateError) return { ok: false, code: 'database-error', message: 'The credential decision could not be recorded.' };

  const { error: reviewError } = await supabase.from('credential_reviews').insert({
    credential_id: validation.data.credentialId,
    reviewer_user_id: auth.user.id,
    decision,
    notes: validation.data.reason,
    decided_at: now,
  });
  if (reviewError) return { ok: false, code: 'database-error', message: 'The status changed, but the review history could not be recorded.' };

  await recordAdminAudit(supabase, auth.user.id, `credential.${decision}`, 'professional_credential', validation.data.credentialId, 'succeeded', validation.data.reason, { previousStatus: currentStatus, newStatus });
  return { ok: true, message: `Credential marked ${newStatus}.` };
}

export function validateAdminModeration(input: unknown) {
  return adminModerationSchema.safeParse(input);
}

export async function moderateAdminEntity(input: unknown): Promise<AdminMutationResult> {
  const validation = adminModerationSchema.safeParse(input);
  if (!validation.success) return { ok: false, code: 'invalid-data', message: 'Please provide a valid moderation action and reason.' };

  const guard = await requireAdminForPermission('catalog.manage');
  if (!guard.ok) return guard;
  const supabase = await createServerClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { ok: false, code: 'unauthenticated', message: 'Authentication is required.' };

  let table: 'marketplace_properties' | 'marketplace_courses' | 'marketplace_supplier_products' | 'marketplace_suppliers' | 'professional_service_offerings';
  let statusColumn = 'status';
  if (validation.data.entity === 'property') table = 'marketplace_properties';
  else if (validation.data.entity === 'course') table = 'marketplace_courses';
  else if (validation.data.entity === 'supplier-product') table = 'marketplace_supplier_products';
  else if (validation.data.entity === 'supplier') table = 'marketplace_suppliers';
  else {
    table = 'professional_service_offerings';
    statusColumn = 'publication_status';
  }

  const status =
    validation.data.action === 'publish' ? 'published'
      : validation.data.action === 'suspend' ? 'suspended'
        : validation.data.action === 'archive' ? 'archived'
          : 'published';
  if (table === 'professional_service_offerings' && status === 'suspended') {
    return { ok: false, code: 'invalid-data', message: 'Service offerings support archive/restore, not suspended status.' };
  }

  const auditStarted = await recordAdminAudit(supabase, auth.user.id, `moderation.${validation.data.action}`, validation.data.entity, validation.data.entityId, 'attempted', validation.data.reason);
  if (!auditStarted) return { ok: false, code: 'database-error', message: 'The audit trail is unavailable. No moderation change was applied.' };
  const updateData: Record<string, unknown> = { [statusColumn]: status, updated_at: new Date().toISOString() };
  if (table === 'professional_service_offerings') {
    updateData.status_changed_at = new Date().toISOString();
    updateData.published_at = status === 'published' ? new Date().toISOString() : null;
  }
  if (table === 'marketplace_suppliers') {
    updateData.verification_status =
      status === 'published' ? 'verified'
        : status === 'suspended' ? 'suspended'
          : 'pending';
  }
  const { error } = await supabase.from(table).update(updateData).eq('id', validation.data.entityId);
  if (error) return { ok: false, code: 'database-error', message: 'The moderation decision could not be applied.' };
  await recordAdminAudit(supabase, auth.user.id, `moderation.${validation.data.action}`, validation.data.entity, validation.data.entityId, 'succeeded', validation.data.reason);
  return { ok: true, message: `Entity ${validation.data.action === 'restore' ? 'restored' : `${validation.data.action}ed`}.` };
}
