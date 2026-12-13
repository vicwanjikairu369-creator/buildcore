-- BuildCore ProjectOS Phase B: phases, tasks, milestones, and dependencies.
-- Additive migration only. It is reviewed locally and is not applied here.

create table if not exists public.project_phases (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  name text not null,
  description text,
  status text not null default 'planned',
  start_date date,
  end_date date,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint project_phases_name_length check (char_length(name) between 1 and 200),
  constraint project_phases_description_length check (description is null or char_length(description) <= 3000),
  constraint project_phases_status_valid check (status in ('planned', 'in-progress', 'completed', 'archived')),
  constraint project_phases_sort_valid check (sort_order >= 0),
  constraint project_phases_dates_valid check (end_date is null or start_date is null or end_date >= start_date)
);

create index if not exists idx_project_phases_project_sort
  on public.project_phases(project_id, sort_order, created_at);
create index if not exists idx_project_phases_project_status
  on public.project_phases(project_id, status);

create table if not exists public.project_tasks (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  phase_id uuid references public.project_phases(id) on delete set null,
  milestone_id uuid,
  title text not null,
  description text,
  assignee_id uuid references auth.users(id) on delete set null,
  priority text not null default 'medium',
  status text not null default 'pending',
  start_date date,
  deadline date,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint project_tasks_title_length check (char_length(title) between 1 and 200),
  constraint project_tasks_description_length check (description is null or char_length(description) <= 5000),
  constraint project_tasks_priority_valid check (priority in ('low', 'medium', 'high', 'urgent')),
  constraint project_tasks_status_valid check (status in ('pending', 'in-progress', 'blocked', 'completed', 'cancelled')),
  constraint project_tasks_dates_valid check (deadline is null or start_date is null or deadline >= start_date),
  constraint project_tasks_completion_valid check (
    (status = 'completed' and completed_at is not null)
    or (status <> 'completed' and completed_at is null)
  )
);

create index if not exists idx_project_tasks_project_status
  on public.project_tasks(project_id, status);
create index if not exists idx_project_tasks_project_phase
  on public.project_tasks(project_id, phase_id);
create index if not exists idx_project_tasks_project_assignee
  on public.project_tasks(project_id, assignee_id);
create index if not exists idx_project_tasks_project_deadline
  on public.project_tasks(project_id, deadline);

create table if not exists public.project_milestones (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  phase_id uuid references public.project_phases(id) on delete set null,
  title text not null,
  description text,
  target_date date not null,
  status text not null default 'pending',
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint project_milestones_title_length check (char_length(title) between 1 and 200),
  constraint project_milestones_description_length check (description is null or char_length(description) <= 3000),
  constraint project_milestones_status_valid check (status in ('pending', 'completed', 'cancelled')),
  constraint project_milestones_completion_valid check (
    (status = 'completed' and completed_at is not null)
    or (status <> 'completed' and completed_at is null)
  )
);

create index if not exists idx_project_milestones_project_date
  on public.project_milestones(project_id, target_date);
create index if not exists idx_project_milestones_project_phase
  on public.project_milestones(project_id, phase_id);

alter table public.project_tasks
  add constraint project_tasks_milestone_fk
  foreign key (milestone_id)
  references public.project_milestones(id)
  on delete set null;

create table if not exists public.project_task_dependencies (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  task_id uuid not null references public.project_tasks(id) on delete cascade,
  depends_on_task_id uuid not null references public.project_tasks(id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint project_task_dependencies_distinct
    check (task_id <> depends_on_task_id),
  constraint project_task_dependencies_unique
    unique(project_id, task_id, depends_on_task_id)
);

create index if not exists idx_project_task_dependencies_project
  on public.project_task_dependencies(project_id);
create index if not exists idx_project_task_dependencies_task
  on public.project_task_dependencies(task_id);
create index if not exists idx_project_task_dependencies_blocker
  on public.project_task_dependencies(depends_on_task_id);

create or replace function public.projectos_prepare_planning_write()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_owner_id uuid;
  v_admin boolean := public.is_current_user_administrator();
  v_phase_project uuid;
  v_milestone_project uuid;
begin
  if auth.uid() is null then
    raise exception 'Authentication is required';
  end if;

  select owner_id into v_owner_id
  from public.projects
  where id = new.project_id;

  if v_owner_id is null then
    raise exception 'Project not found';
  end if;
  if not v_admin and v_owner_id is distinct from auth.uid() then
    raise exception 'Only the project owner or administrator may change the plan';
  end if;

  new.updated_at := now();

  if tg_table_name = 'project_tasks' then
    if new.phase_id is not null then
      select project_id into v_phase_project
      from public.project_phases
      where id = new.phase_id;
      if v_phase_project is null or v_phase_project is distinct from new.project_id then
        raise exception 'Phase must belong to the same project';
      end if;
    end if;
    if new.milestone_id is not null then
      select project_id into v_milestone_project
      from public.project_milestones
      where id = new.milestone_id;
      if v_milestone_project is null or v_milestone_project is distinct from new.project_id then
        raise exception 'Milestone must belong to the same project';
      end if;
    end if;
    if new.assignee_id is not null then
      if new.assignee_id is distinct from v_owner_id
        and not exists (
          select 1
          from public.project_members m
          where m.project_id = new.project_id
            and m.user_id = new.assignee_id
            and m.status = 'active'
        ) then
        raise exception 'Assignee must be an active project member';
      end if;
    end if;
  elsif tg_table_name = 'project_milestones' and new.phase_id is not null then
    select project_id into v_phase_project
    from public.project_phases
    where id = new.phase_id;
    if v_phase_project is null or v_phase_project is distinct from new.project_id then
      raise exception 'Phase must belong to the same project';
    end if;
  end if;

  return new;
end;
$$;

revoke all on function public.projectos_prepare_planning_write() from public;

drop trigger if exists project_phases_prepare_write on public.project_phases;
create trigger project_phases_prepare_write
  before insert or update on public.project_phases
  for each row execute function public.projectos_prepare_planning_write();

drop trigger if exists project_tasks_prepare_write on public.project_tasks;
create trigger project_tasks_prepare_write
  before insert or update on public.project_tasks
  for each row execute function public.projectos_prepare_planning_write();

drop trigger if exists project_milestones_prepare_write on public.project_milestones;
create trigger project_milestones_prepare_write
  before insert or update on public.project_milestones
  for each row execute function public.projectos_prepare_planning_write();

create or replace function public.projectos_prepare_dependency_write()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_owner_id uuid;
  v_admin boolean := public.is_current_user_administrator();
  v_task_project uuid;
  v_blocker_project uuid;
  v_cycle_exists boolean;
begin
  if auth.uid() is null then
    raise exception 'Authentication is required';
  end if;
  if new.task_id = new.depends_on_task_id then
    raise exception 'A task cannot depend on itself';
  end if;

  select owner_id into v_owner_id
  from public.projects
  where id = new.project_id;
  if v_owner_id is null then
    raise exception 'Project not found';
  end if;
  if not v_admin and v_owner_id is distinct from auth.uid() then
    raise exception 'Only the project owner or administrator may change task dependencies';
  end if;

  select project_id into v_task_project
  from public.project_tasks
  where id = new.task_id;
  select project_id into v_blocker_project
  from public.project_tasks
  where id = new.depends_on_task_id;
  if v_task_project is null
    or v_blocker_project is null
    or v_task_project is distinct from new.project_id
    or v_blocker_project is distinct from new.project_id then
    raise exception 'Both tasks must belong to the same project';
  end if;

  with recursive dependency_chain(task_id) as (
    select new.depends_on_task_id
    union
    select d.depends_on_task_id
    from public.project_task_dependencies d
    join dependency_chain r on d.task_id = r.task_id
  )
  select exists(select 1 from dependency_chain where task_id = new.task_id)
  into v_cycle_exists;

  if v_cycle_exists then
    raise exception 'Task dependency would create a cycle';
  end if;

  return new;
end;
$$;

revoke all on function public.projectos_prepare_dependency_write() from public;

drop trigger if exists project_task_dependencies_prepare_write on public.project_task_dependencies;
create trigger project_task_dependencies_prepare_write
  before insert or update on public.project_task_dependencies
  for each row execute function public.projectos_prepare_dependency_write();

alter table public.project_phases enable row level security;
alter table public.project_tasks enable row level security;
alter table public.project_milestones enable row level security;
alter table public.project_task_dependencies enable row level security;

create policy "project_phases_select_authorized" on public.project_phases
  for select to authenticated
  using (public.projectos_can_access(project_id));

create policy "project_phases_write_owner_or_admin" on public.project_phases
  for all to authenticated
  using (
    public.is_current_user_administrator()
    or exists (
      select 1 from public.projects p
      where p.id = project_phases.project_id
        and p.owner_id = auth.uid()
    )
  )
  with check (
    public.is_current_user_administrator()
    or exists (
      select 1 from public.projects p
      where p.id = project_phases.project_id
        and p.owner_id = auth.uid()
    )
  );

create policy "project_tasks_select_authorized" on public.project_tasks
  for select to authenticated
  using (public.projectos_can_access(project_id));

create policy "project_tasks_write_owner_or_admin" on public.project_tasks
  for all to authenticated
  using (
    public.is_current_user_administrator()
    or exists (
      select 1 from public.projects p
      where p.id = project_tasks.project_id
        and p.owner_id = auth.uid()
    )
  )
  with check (
    public.is_current_user_administrator()
    or exists (
      select 1 from public.projects p
      where p.id = project_tasks.project_id
        and p.owner_id = auth.uid()
    )
  );

create policy "project_milestones_select_authorized" on public.project_milestones
  for select to authenticated
  using (public.projectos_can_access(project_id));

create policy "project_milestones_write_owner_or_admin" on public.project_milestones
  for all to authenticated
  using (
    public.is_current_user_administrator()
    or exists (
      select 1 from public.projects p
      where p.id = project_milestones.project_id
        and p.owner_id = auth.uid()
    )
  )
  with check (
    public.is_current_user_administrator()
    or exists (
      select 1 from public.projects p
      where p.id = project_milestones.project_id
        and p.owner_id = auth.uid()
    )
  );

create policy "project_task_dependencies_select_authorized" on public.project_task_dependencies
  for select to authenticated
  using (public.projectos_can_access(project_id));

create policy "project_task_dependencies_write_owner_or_admin" on public.project_task_dependencies
  for all to authenticated
  using (
    public.is_current_user_administrator()
    or exists (
      select 1 from public.projects p
      where p.id = project_task_dependencies.project_id
        and p.owner_id = auth.uid()
    )
  )
  with check (
    public.is_current_user_administrator()
    or exists (
      select 1 from public.projects p
      where p.id = project_task_dependencies.project_id
        and p.owner_id = auth.uid()
    )
  );

revoke all on table public.project_phases,
  public.project_tasks,
  public.project_milestones,
  public.project_task_dependencies
  from public, anon;

grant select, insert, update, delete on table public.project_phases to authenticated;
grant select, insert, update, delete on table public.project_tasks to authenticated;
grant select, insert, update, delete on table public.project_milestones to authenticated;
grant select, insert, update, delete on table public.project_task_dependencies to authenticated;
