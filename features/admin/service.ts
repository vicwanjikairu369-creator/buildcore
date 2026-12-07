import 'server-only';

import { createServerClient } from '@/lib/supabase/server';
import {
  requireAdministrator,
  AuthServiceError,
  ForbiddenError,
  MissingProfileError,
  UnauthenticatedError,
} from '@/lib/auth/guard';
import type { AdminActivityItem, AdminMetric, AdminOverview } from './types';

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

  const [profiles, roles, projects, enquiries, credentials] = await Promise.all([
    count(supabase, 'profiles'),
    countRowsByRole(supabase),
    count(supabase, 'projects'),
    countWithStatuses(supabase, 'service_enquiries', 'status', ['new', 'open', 'responded']),
    countWithStatuses(supabase, 'professional_credentials', 'verification_status', ['submitted', 'under_review']),
  ]);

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
    metric('Payments & transactions', {
      value: null,
      unavailableReason: 'No payment or transaction data module is available in the current database schema.',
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
