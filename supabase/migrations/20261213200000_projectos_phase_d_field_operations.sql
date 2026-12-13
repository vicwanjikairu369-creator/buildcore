-- BuildCore ProjectOS Phase D: field operations.
-- Additive migration only. Not applied to a Supabase project.

create table if not exists public.project_daily_reports (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  report_date date not null,
  author_id uuid not null references auth.users(id) on delete restrict,
  phase_id uuid references public.project_phases(id) on delete set null,
  work_completed text not null,
  work_planned text,
  site_conditions text,
  labour_summary jsonb not null default '{}'::jsonb,
  equipment_summary jsonb not null default '{}'::jsonb,
  material_usage jsonb not null default '[]'::jsonb,
  delays text,
  supervisor_observations text,
  status text not null default 'draft',
  submitted_at timestamptz,
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  approved_by uuid references auth.users(id) on delete set null,
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint project_daily_reports_date_valid check (report_date <= current_date),
  constraint project_daily_reports_work_length check (char_length(work_completed) between 1 and 10000),
  constraint project_daily_reports_status_valid check (status in ('draft','submitted','reviewed','approved')),
  constraint project_daily_reports_labour_object check (jsonb_typeof(labour_summary) = 'object'),
  constraint project_daily_reports_equipment_object check (jsonb_typeof(equipment_summary) = 'object'),
  constraint project_daily_reports_material_array check (jsonb_typeof(material_usage) = 'array'),
  constraint project_daily_reports_review_valid check (
    (status in ('draft') and submitted_at is null)
    or (status in ('submitted','reviewed','approved'))
  )
);

create unique index if not exists idx_project_daily_reports_project_date_author
  on public.project_daily_reports(project_id, report_date, author_id);
create index if not exists idx_project_daily_reports_project_date
  on public.project_daily_reports(project_id, report_date desc);

create table if not exists public.project_report_photos (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  report_id uuid not null references public.project_daily_reports(id) on delete cascade,
  uploader_id uuid not null references auth.users(id) on delete restrict,
  storage_path text not null,
  original_filename text not null,
  mime_type text not null,
  size_bytes bigint not null,
  caption text,
  description text,
  created_at timestamptz not null default now(),
  constraint project_report_photos_filename_length check (char_length(original_filename) between 1 and 255),
  constraint project_report_photos_size_valid check (size_bytes between 1 and 20971520),
  constraint project_report_photos_caption_length check (caption is null or char_length(caption) <= 300),
  constraint project_report_photos_description_length check (description is null or char_length(description) <= 3000)
);

create index if not exists idx_project_report_photos_report
  on public.project_report_photos(report_id, created_at desc);

create table if not exists public.project_inspections (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  phase_id uuid references public.project_phases(id) on delete set null,
  title text not null,
  category text not null,
  scheduled_at timestamptz not null,
  inspector_id uuid references auth.users(id) on delete set null,
  checklist jsonb not null default '[]'::jsonb,
  outcome text,
  findings text,
  status text not null default 'scheduled',
  reinspection_required boolean not null default false,
  reinspection_due_at timestamptz,
  approved_by uuid references auth.users(id) on delete set null,
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint project_inspections_title_length check (char_length(title) between 1 and 200),
  constraint project_inspections_category_length check (char_length(category) between 1 and 64),
  constraint project_inspections_checklist_array check (jsonb_typeof(checklist) = 'array'),
  constraint project_inspections_outcome_valid check (outcome is null or outcome in ('pass','fail','pending')),
  constraint project_inspections_status_valid check (status in ('scheduled','in_progress','pending','passed','failed','cancelled','approved'))
);

create index if not exists idx_project_inspections_project_status
  on public.project_inspections(project_id, status, scheduled_at);

create table if not exists public.project_inspection_defects (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  inspection_id uuid not null references public.project_inspections(id) on delete cascade,
  reference text not null,
  description text not null,
  severity text not null,
  responsible_user_id uuid references auth.users(id) on delete set null,
  due_at timestamptz,
  status text not null default 'open',
  corrective_action text,
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint project_defects_reference_length check (char_length(reference) between 5 and 40),
  constraint project_defects_description_length check (char_length(description) between 1 and 5000),
  constraint project_defects_severity_valid check (severity in ('low','medium','high','critical')),
  constraint project_defects_status_valid check (status in ('open','assigned','in_progress','resolved','closed','reinspection'))
);

create index if not exists idx_project_defects_project_status
  on public.project_inspection_defects(project_id, status, due_at);

create table if not exists public.project_field_issues (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  reference text not null,
  title text not null,
  description text not null,
  category text not null,
  priority text not null default 'medium',
  phase_id uuid references public.project_phases(id) on delete set null,
  location text,
  assigned_user_id uuid references auth.users(id) on delete set null,
  due_at timestamptz,
  status text not null default 'open',
  resolution_notes text,
  resolved_at timestamptz,
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint project_field_issues_reference_length check (char_length(reference) between 5 and 40),
  constraint project_field_issues_title_length check (char_length(title) between 1 and 200),
  constraint project_field_issues_description_length check (char_length(description) between 1 and 5000),
  constraint project_field_issues_priority_valid check (priority in ('low','medium','high','critical')),
  constraint project_field_issues_status_valid check (status in ('open','assigned','in_progress','escalated','resolved','closed','cancelled'))
);

create unique index if not exists idx_project_field_issues_reference
  on public.project_field_issues(project_id, reference);

create table if not exists public.project_field_risks (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  reference text not null,
  description text not null,
  likelihood text not null,
  impact text not null,
  mitigation_plan text,
  owner_user_id uuid references auth.users(id) on delete set null,
  review_at timestamptz,
  status text not null default 'active',
  escalated_at timestamptz,
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint project_field_risks_reference_length check (char_length(reference) between 5 and 40),
  constraint project_field_risks_description_length check (char_length(description) between 1 and 5000),
  constraint project_field_risks_likelihood_valid check (likelihood in ('unlikely','possible','likely','almost_certain')),
  constraint project_field_risks_impact_valid check (impact in ('minor','moderate','major','severe')),
  constraint project_field_risks_status_valid check (status in ('active','monitoring','escalated','closed','accepted'))
);

create table if not exists public.project_material_requests (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  reference text not null,
  category text not null,
  description text not null,
  quantity numeric not null,
  unit text not null,
  required_at timestamptz,
  requested_by uuid not null references auth.users(id) on delete restrict,
  status text not null default 'requested',
  supplier_reference text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint project_material_requests_reference_length check (char_length(reference) between 5 and 40),
  constraint project_material_requests_quantity_valid check (quantity > 0),
  constraint project_material_requests_status_valid check (status in ('requested','approved','ordered','partially_delivered','delivered','rejected','cancelled'))
);

create table if not exists public.project_procurement_deliveries (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  material_request_id uuid not null references public.project_material_requests(id) on delete cascade,
  reference text,
  received_quantity numeric,
  rejected_quantity numeric,
  damaged_quantity numeric,
  received_by uuid references auth.users(id) on delete set null,
  received_at timestamptz,
  status text not null default 'pending',
  notes text,
  created_at timestamptz not null default now(),
  constraint project_procurement_delivery_quantities_valid check (
    (received_quantity is null or received_quantity >= 0)
    and (rejected_quantity is null or rejected_quantity >= 0)
    and (damaged_quantity is null or damaged_quantity >= 0)
  ),
  constraint project_procurement_delivery_status_valid check (status in ('pending','received','partial','rejected','damaged'))
);

create or replace function public.projectos_field_participant(p_project_id uuid)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select
    public.is_current_user_administrator()
    or exists (
      select 1
      from public.projects p
      where p.id = p_project_id
        and (
          p.owner_id = auth.uid()
          or exists (
            select 1
            from public.project_members m
            where m.project_id = p.id
              and m.user_id = auth.uid()
              and m.status = 'active'
          )
        )
    );
$$;

revoke all on function public.projectos_field_participant(uuid) from public, anon;
grant execute on function public.projectos_field_participant(uuid) to authenticated;

create or replace function public.projectos_prepare_field_write()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_owner uuid;
  v_admin boolean := public.is_current_user_administrator();
begin
  if auth.uid() is null then
    raise exception 'Authentication is required';
  end if;
  select owner_id into v_owner from public.projects where id = new.project_id;
  if v_owner is null then
    raise exception 'Project not found';
  end if;
  if not v_admin
    and v_owner is distinct from auth.uid()
    and not exists (
      select 1
      from public.project_members m
      where m.project_id = new.project_id
        and m.user_id = auth.uid()
        and m.status = 'active'
        and m.project_role in ('project-manager','engineer','contractor','site-supervisor','architect','consultant')
    ) then
    raise exception 'Only authorized field personnel may change this project record';
  end if;
  new.updated_at := now();
  return new;
end;
$$;

revoke all on function public.projectos_prepare_field_write() from public;

drop trigger if exists project_daily_reports_prepare_write on public.project_daily_reports;
create trigger project_daily_reports_prepare_write
  before insert or update on public.project_daily_reports
  for each row execute function public.projectos_prepare_field_write();

drop trigger if exists project_inspections_prepare_write on public.project_inspections;
create trigger project_inspections_prepare_write
  before insert or update on public.project_inspections
  for each row execute function public.projectos_prepare_field_write();

drop trigger if exists project_defects_prepare_write on public.project_inspection_defects;
create trigger project_defects_prepare_write
  before insert or update on public.project_inspection_defects
  for each row execute function public.projectos_prepare_field_write();

drop trigger if exists project_field_issues_prepare_write on public.project_field_issues;
create trigger project_field_issues_prepare_write
  before insert or update on public.project_field_issues
  for each row execute function public.projectos_prepare_field_write();

drop trigger if exists project_field_risks_prepare_write on public.project_field_risks;
create trigger project_field_risks_prepare_write
  before insert or update on public.project_field_risks
  for each row execute function public.projectos_prepare_field_write();

drop trigger if exists project_material_requests_prepare_write on public.project_material_requests;
create trigger project_material_requests_prepare_write
  before insert or update on public.project_material_requests
  for each row execute function public.projectos_prepare_field_write();

alter table public.project_daily_reports enable row level security;
alter table public.project_report_photos enable row level security;
alter table public.project_inspections enable row level security;
alter table public.project_inspection_defects enable row level security;
alter table public.project_field_issues enable row level security;
alter table public.project_field_risks enable row level security;
alter table public.project_material_requests enable row level security;
alter table public.project_procurement_deliveries enable row level security;

create policy "project_field_reports_select" on public.project_daily_reports
  for select to authenticated using (public.projectos_field_participant(project_id));

create policy "project_field_reports_write" on public.project_daily_reports
  for all to authenticated
  using (public.projectos_field_participant(project_id))
  with check (public.projectos_field_participant(project_id));

create policy "project_field_photos_select" on public.project_report_photos
  for select to authenticated using (public.projectos_field_participant(project_id));

create policy "project_field_photos_write" on public.project_report_photos
  for all to authenticated
  using (public.projectos_field_participant(project_id))
  with check (public.projectos_field_participant(project_id));

create policy "project_field_inspections_select" on public.project_inspections
  for select to authenticated using (public.projectos_field_participant(project_id));

create policy "project_field_inspections_write" on public.project_inspections
  for all to authenticated
  using (public.projectos_field_participant(project_id))
  with check (public.projectos_field_participant(project_id));

create policy "project_field_defects_select" on public.project_inspection_defects
  for select to authenticated using (public.projectos_field_participant(project_id));

create policy "project_field_defects_write" on public.project_inspection_defects
  for all to authenticated
  using (public.projectos_field_participant(project_id))
  with check (public.projectos_field_participant(project_id));

create policy "project_field_issues_select" on public.project_field_issues
  for select to authenticated using (public.projectos_field_participant(project_id));

create policy "project_field_issues_write" on public.project_field_issues
  for all to authenticated
  using (public.projectos_field_participant(project_id))
  with check (public.projectos_field_participant(project_id));

create policy "project_field_risks_select" on public.project_field_risks
  for select to authenticated using (public.projectos_field_participant(project_id));

create policy "project_field_risks_write" on public.project_field_risks
  for all to authenticated
  using (public.projectos_field_participant(project_id))
  with check (public.projectos_field_participant(project_id));

create policy "project_material_requests_select" on public.project_material_requests
  for select to authenticated using (public.projectos_field_participant(project_id));

create policy "project_material_requests_write" on public.project_material_requests
  for all to authenticated
  using (public.projectos_field_participant(project_id))
  with check (public.projectos_field_participant(project_id));

create policy "project_procurement_deliveries_select" on public.project_procurement_deliveries
  for select to authenticated using (public.projectos_field_participant(project_id));

create policy "project_procurement_deliveries_write" on public.project_procurement_deliveries
  for all to authenticated
  using (public.projectos_field_participant(project_id))
  with check (public.projectos_field_participant(project_id));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'project-field-evidence',
  'project-field-evidence',
  false,
  20971520,
  array['image/jpeg','image/png','image/webp','application/pdf','text/plain']
)
on conflict (id) do update set
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create or replace function public.projectos_field_evidence_readable(p_object_name text)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public, storage
as $$
  select public.projectos_field_participant(
    nullif((storage.foldername(p_object_name))[1], '')::uuid
  );
$$;

revoke all on function public.projectos_field_evidence_readable(text) from public, anon;
grant execute on function public.projectos_field_evidence_readable(text) to authenticated;

drop policy if exists "project_field_evidence_storage_insert" on storage.objects;
create policy "project_field_evidence_storage_insert"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'project-field-evidence'
    and public.projectos_field_participant(
      nullif((storage.foldername(name))[1], '')::uuid
    )
  );

drop policy if exists "project_field_evidence_storage_select" on storage.objects;
create policy "project_field_evidence_storage_select"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'project-field-evidence'
    and public.projectos_field_evidence_readable(name)
  );

revoke all on table public.project_daily_reports,
  public.project_report_photos,
  public.project_inspections,
  public.project_inspection_defects,
  public.project_field_issues,
  public.project_field_risks,
  public.project_material_requests,
  public.project_procurement_deliveries
  from public, anon;

grant select, insert, update, delete on table public.project_daily_reports,
  public.project_report_photos,
  public.project_inspections,
  public.project_inspection_defects,
  public.project_field_issues,
  public.project_field_risks,
  public.project_material_requests,
  public.project_procurement_deliveries
  to authenticated;

create table if not exists public.project_cost_budgets (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  category text not null,
  approved_minor bigint not null,
  currency char(3) not null,
  effective_at timestamptz not null default now(),
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  constraint project_cost_budgets_category_length check (char_length(category) between 1 and 64),
  constraint project_cost_budgets_amount_valid check (approved_minor >= 0),
  constraint project_cost_budgets_currency_valid check (currency ~ '^[A-Z]{3}$')
);

create table if not exists public.project_cost_entries (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  category text not null,
  entry_type text not null,
  amount_minor bigint not null,
  currency char(3) not null,
  description text,
  financial_transaction_id uuid,
  created_by uuid not null references auth.users(id) on delete restrict,
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  constraint project_cost_entries_category_length check (char_length(category) between 1 and 64),
  constraint project_cost_entries_type_valid check (entry_type in ('estimate','commitment','approved','paid','variation')),
  constraint project_cost_entries_amount_valid check (amount_minor >= 0),
  constraint project_cost_entries_currency_valid check (currency ~ '^[A-Z]{3}$')
);

create index if not exists idx_project_cost_entries_project
  on public.project_cost_entries(project_id, entry_type, created_at desc);

create table if not exists public.project_workforce_assignments (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null,
  status text not null default 'active',
  assigned_at timestamptz not null default now(),
  released_at timestamptz,
  constraint project_workforce_role_length check (char_length(role) between 1 and 64),
  constraint project_workforce_status_valid check (status in ('active','paused','released'))
);

create table if not exists public.project_equipment_records (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  name text not null,
  identifier text,
  status text not null default 'allocated',
  utilization_hours numeric,
  maintenance_issue text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint project_equipment_name_length check (char_length(name) between 1 and 200),
  constraint project_equipment_status_valid check (status in ('allocated','active','idle','maintenance','returned')),
  constraint project_equipment_hours_valid check (utilization_hours is null or utilization_hours >= 0)
);

alter table public.project_cost_budgets enable row level security;
alter table public.project_cost_entries enable row level security;
alter table public.project_workforce_assignments enable row level security;
alter table public.project_equipment_records enable row level security;

create policy "project_cost_budgets_select" on public.project_cost_budgets
  for select to authenticated using (public.projectos_field_participant(project_id));

create policy "project_cost_budgets_write" on public.project_cost_budgets
  for all to authenticated
  using (public.projectos_field_participant(project_id))
  with check (public.projectos_field_participant(project_id));

create policy "project_cost_entries_select" on public.project_cost_entries
  for select to authenticated using (public.projectos_field_participant(project_id));

create policy "project_cost_entries_write" on public.project_cost_entries
  for all to authenticated
  using (public.projectos_field_participant(project_id))
  with check (public.projectos_field_participant(project_id));

create policy "project_workforce_select" on public.project_workforce_assignments
  for select to authenticated using (public.projectos_field_participant(project_id));

create policy "project_workforce_write" on public.project_workforce_assignments
  for all to authenticated
  using (public.projectos_field_participant(project_id))
  with check (public.projectos_field_participant(project_id));

create policy "project_equipment_select" on public.project_equipment_records
  for select to authenticated using (public.projectos_field_participant(project_id));

create policy "project_equipment_write" on public.project_equipment_records
  for all to authenticated
  using (public.projectos_field_participant(project_id))
  with check (public.projectos_field_participant(project_id));

revoke all on table public.project_cost_budgets,
  public.project_cost_entries,
  public.project_workforce_assignments,
  public.project_equipment_records
  from public, anon;

grant select, insert, update, delete on table public.project_cost_budgets,
  public.project_cost_entries,
  public.project_workforce_assignments,
  public.project_equipment_records
  to authenticated;
