-- BuildCore ProjectOS Phase A: project foundation.
-- Additive only. No remote migration is performed by this repository.

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete restrict,
  title text not null,
  reference_number text,
  category text not null,
  description text not null,
  objectives text,
  location jsonb not null default '{}'::jsonb,
  project_type text not null,
  required_expertise jsonb not null default '[]'::jsonb,
  expected_start_date date,
  target_completion_date date,
  estimated_budget_minor bigint,
  budget_currency char(3),
  visibility text not null default 'private',
  status text not null default 'draft',
  attachments jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint projects_title_length check (char_length(title) between 3 and 200),
  constraint projects_reference_length check (reference_number is null or char_length(reference_number) between 1 and 80),
  constraint projects_category_length check (char_length(category) between 1 and 64),
  constraint projects_description_length check (char_length(description) between 20 and 5000),
  constraint projects_objectives_length check (objectives is null or char_length(objectives) <= 3000),
  constraint projects_type_length check (char_length(project_type) between 1 and 64),
  constraint projects_location_object check (jsonb_typeof(location) = 'object'),
  constraint projects_expertise_array check (jsonb_typeof(required_expertise) = 'array'),
  constraint projects_attachments_array check (jsonb_typeof(attachments) = 'array'),
  constraint projects_dates_valid check (target_completion_date is null or expected_start_date is null or target_completion_date >= expected_start_date),
  constraint projects_budget_minor_valid check (estimated_budget_minor is null or estimated_budget_minor >= 0),
  constraint projects_budget_currency_valid check (
    (estimated_budget_minor is null and budget_currency is null)
    or (estimated_budget_minor is not null and budget_currency ~ '^[A-Z]{3}$')
  ),
  constraint projects_visibility_valid check (visibility in ('private', 'team', 'public')),
  constraint projects_status_valid check (status in ('draft', 'awaiting-professional-selection', 'planning', 'active', 'on-hold', 'completed', 'cancelled', 'archived'))
);

create unique index if not exists projects_owner_reference_unique
  on public.projects(owner_id, lower(reference_number))
  where reference_number is not null;
create index if not exists idx_projects_owner_updated
  on public.projects(owner_id, updated_at desc);
create index if not exists idx_projects_status_updated
  on public.projects(status, updated_at desc);
create index if not exists idx_projects_public
  on public.projects(updated_at desc)
  where visibility = 'public';

create table if not exists public.project_members (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  project_role text not null,
  invited_by uuid references auth.users(id) on delete set null,
  status text not null default 'invited',
  joined_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint project_members_role_valid check (project_role in (
    'project-owner', 'project-manager', 'architect', 'engineer', 'contractor',
    'consultant', 'site-supervisor', 'procurement-officer', 'finance-viewer',
    'client', 'collaborator'
  )),
  constraint project_members_status_valid check (status in ('invited', 'active', 'inactive', 'removed')),
  constraint project_members_unique unique(project_id, user_id)
);

create index if not exists idx_project_members_user
  on public.project_members(user_id, status, project_id);
create index if not exists idx_project_members_project
  on public.project_members(project_id, status);

create table if not exists public.project_activity_events (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  actor_id uuid references auth.users(id) on delete set null,
  event_type text not null,
  message text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  constraint project_activity_event_type_length check (char_length(event_type) between 1 and 64),
  constraint project_activity_message_length check (char_length(message) between 1 and 1000),
  constraint project_activity_metadata_object check (jsonb_typeof(metadata) = 'object')
);

create index if not exists idx_project_activity_project_created
  on public.project_activity_events(project_id, created_at desc);

create or replace function public.projectos_can_access(p_project_id uuid)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select
    public.is_current_user_administrator()
    or exists (
      select 1 from public.projects p
      where p.id = p_project_id
        and (
          p.owner_id = auth.uid()
          or p.visibility = 'public'
          or exists (
            select 1 from public.project_members m
            where m.project_id = p.id
              and m.user_id = auth.uid()
              and m.status = 'active'
          )
        )
    );
$$;

revoke all on function public.projectos_can_access(uuid) from public, anon;
grant execute on function public.projectos_can_access(uuid) to authenticated;

create or replace function public.projectos_prepare_project_write()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_admin boolean := public.is_current_user_administrator();
begin
  if auth.uid() is null then
    raise exception 'Authentication is required';
  end if;

  if tg_op = 'INSERT' then
    if new.owner_id is distinct from auth.uid() then
      raise exception 'Projects must be owned by the authenticated user';
    end if;
    new.status := 'draft';
    new.created_at := now();
    new.updated_at := now();
  else
    if new.owner_id is distinct from old.owner_id then
      raise exception 'Project ownership is immutable';
    end if;
    if new.id is distinct from old.id or new.created_at is distinct from old.created_at then
      raise exception 'Project identity fields are immutable';
    end if;
    if not v_admin and new.status is distinct from old.status then
      case
        when old.status = 'draft' and new.status in ('awaiting-professional-selection', 'cancelled', 'archived') then
          null;
        when old.status = 'awaiting-professional-selection' and new.status in ('planning', 'cancelled', 'archived') then
          null;
        when old.status = 'planning' and new.status in ('active', 'on-hold', 'cancelled', 'archived') then
          null;
        when old.status = 'active' and new.status in ('on-hold', 'completed', 'cancelled', 'archived') then
          null;
        when old.status = 'on-hold' and new.status in ('active', 'cancelled', 'archived') then
          null;
        when old.status = 'completed' and new.status = 'archived' then
          null;
        else
          raise exception 'Invalid project status transition';
      end case;
    end if;
    new.updated_at := now();
  end if;
  return new;
end;
$$;

revoke all on function public.projectos_prepare_project_write() from public;

drop trigger if exists projects_set_updated_at on public.projects;
create trigger projects_set_updated_at
  before update on public.projects
  for each row execute function public.set_updated_at();

drop trigger if exists projects_prepare_write on public.projects;
create trigger projects_prepare_write
  before insert or update on public.projects
  for each row execute function public.projectos_prepare_project_write();

create or replace function public.projectos_prepare_member_write()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_owner_id uuid;
  v_admin boolean := public.is_current_user_administrator();
begin
  select owner_id into v_owner_id from public.projects where id = new.project_id;
  if v_owner_id is null then
    raise exception 'Project not found';
  end if;
  if not v_admin and v_owner_id is distinct from auth.uid() then
    raise exception 'Only the project owner or administrator may manage memberships';
  end if;
  if tg_op = 'UPDATE' then
    new.project_id := old.project_id;
    new.user_id := old.user_id;
    new.invited_by := old.invited_by;
  elsif tg_op = 'INSERT' then
    new.invited_by := auth.uid();
  end if;
  new.updated_at := now();
  return new;
end;
$$;

revoke all on function public.projectos_prepare_member_write() from public;

drop trigger if exists project_members_prepare_write on public.project_members;
create trigger project_members_prepare_write
  before insert or update on public.project_members
  for each row execute function public.projectos_prepare_member_write();

alter table public.projects enable row level security;
alter table public.project_members enable row level security;
alter table public.project_activity_events enable row level security;

create policy "projects_select_authorized" on public.projects
  for select to authenticated
  using (public.projectos_can_access(id));

create policy "projects_insert_owner" on public.projects
  for insert to authenticated
  with check (owner_id = auth.uid());

create policy "projects_update_owner_or_admin" on public.projects
  for update to authenticated
  using (owner_id = auth.uid() or public.is_current_user_administrator())
  with check (owner_id = auth.uid() or public.is_current_user_administrator());

create policy "project_members_select_authorized" on public.project_members
  for select to authenticated
  using (public.projectos_can_access(project_id));

create policy "project_members_manage_owner_or_admin" on public.project_members
  for all to authenticated
  using (
    public.is_current_user_administrator()
    or exists (
      select 1 from public.projects p
      where p.id = project_members.project_id
        and p.owner_id = auth.uid()
    )
  )
  with check (
    public.is_current_user_administrator()
    or exists (
      select 1 from public.projects p
      where p.id = project_members.project_id
        and p.owner_id = auth.uid()
    )
  );

create policy "project_activity_select_authorized" on public.project_activity_events
  for select to authenticated
  using (public.projectos_can_access(project_id));

create policy "project_activity_insert_authorized" on public.project_activity_events
  for insert to authenticated
  with check (
    public.projectos_can_access(project_id)
    and actor_id = auth.uid()
  );

revoke all on table public.projects, public.project_members, public.project_activity_events
  from public, anon;

grant select, insert, update on table public.projects to authenticated;
grant select, insert, update, delete on table public.project_members to authenticated;
grant select, insert on table public.project_activity_events to authenticated;
