-- Unified ecosystem workflow, outbox and activity foundations.
-- Additive only. This migration is not applied to a remote Supabase project.

create table if not exists public.ecosystem_workflow_events (
  id uuid primary key default gen_random_uuid(),
  event_type text not null,
  entity_type text not null,
  entity_id uuid not null,
  actor_user_id uuid references auth.users(id) on delete set null,
  customer_user_id uuid references auth.users(id) on delete set null,
  provider_user_id uuid references auth.users(id) on delete set null,
  idempotency_key text not null,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  constraint ecosystem_event_type_valid check (event_type in (
    'enquiry.created','enquiry.assigned','quotation.created','quotation.accepted',
    'booking.confirmed','order.created','payment.verified','project.created',
    'task.completed','document.uploaded','verification.approved','dispute.opened'
  )),
  constraint ecosystem_entity_type_length check (char_length(entity_type) between 1 and 64),
  constraint ecosystem_event_payload_object check (jsonb_typeof(payload) = 'object'),
  constraint ecosystem_event_idempotency_unique unique(idempotency_key)
);

create index if not exists idx_ecosystem_events_entity
  on public.ecosystem_workflow_events(entity_type, entity_id, created_at desc);
create index if not exists idx_ecosystem_events_actor
  on public.ecosystem_workflow_events(actor_user_id, created_at desc);

create table if not exists public.ecosystem_outbox (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.ecosystem_workflow_events(id) on delete cascade,
  status text not null default 'pending',
  attempt_count integer not null default 0,
  next_attempt_at timestamptz not null default now(),
  last_error text,
  processed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint ecosystem_outbox_status_valid check (status in ('pending','processing','completed','failed')),
  constraint ecosystem_outbox_attempt_valid check (attempt_count >= 0),
  constraint ecosystem_outbox_error_length check (last_error is null or char_length(last_error) <= 1000)
);

create unique index if not exists idx_ecosystem_outbox_event
  on public.ecosystem_outbox(event_id);
create index if not exists idx_ecosystem_outbox_pending
  on public.ecosystem_outbox(status, next_attempt_at);

create table if not exists public.ecosystem_activity_history (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.ecosystem_workflow_events(id) on delete cascade,
  entity_type text not null,
  entity_id uuid not null,
  title text not null,
  summary text,
  actor_user_id uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  constraint ecosystem_activity_title_length check (char_length(title) between 1 and 200),
  constraint ecosystem_activity_summary_length check (summary is null or char_length(summary) <= 2000)
);

create index if not exists idx_ecosystem_activity_entity
  on public.ecosystem_activity_history(entity_type, entity_id, created_at desc);

alter table public.ecosystem_workflow_events enable row level security;
alter table public.ecosystem_outbox enable row level security;
alter table public.ecosystem_activity_history enable row level security;

create policy "ecosystem_events_select_participants"
  on public.ecosystem_workflow_events for select to authenticated
  using (
    public.is_current_user_administrator()
    or actor_user_id = auth.uid()
    or customer_user_id = auth.uid()
    or provider_user_id = auth.uid()
  );

create policy "ecosystem_events_insert_authenticated"
  on public.ecosystem_workflow_events for insert to authenticated
  with check (
    actor_user_id = auth.uid()
    and length(idempotency_key) between 1 and 200
  );

create or replace function public.ecosystem_enqueue_outbox()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  insert into public.ecosystem_outbox(event_id)
  values (new.id)
  on conflict (event_id) do nothing;
  return new;
end;
$$;

revoke all on function public.ecosystem_enqueue_outbox() from public, anon, authenticated;

drop trigger if exists ecosystem_events_enqueue_outbox on public.ecosystem_workflow_events;
create trigger ecosystem_events_enqueue_outbox
  after insert on public.ecosystem_workflow_events
  for each row execute function public.ecosystem_enqueue_outbox();

create or replace function public.ecosystem_create_activity()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  insert into public.ecosystem_activity_history (
    event_id,
    entity_type,
    entity_id,
    title,
    summary,
    actor_user_id
  )
  values (
    new.id,
    new.entity_type,
    new.entity_id,
    replace(initcap(replace(new.event_type, '.', ' ')), '  ', ' '),
    left(new.event_type, 200),
    new.actor_user_id
  );
  return new;
end;
$$;

revoke all on function public.ecosystem_create_activity() from public, anon, authenticated;

drop trigger if exists ecosystem_events_create_activity on public.ecosystem_workflow_events;
create trigger ecosystem_events_create_activity
  after insert on public.ecosystem_workflow_events
  for each row execute function public.ecosystem_create_activity();

create policy "ecosystem_activity_select_participants"
  on public.ecosystem_activity_history for select to authenticated
  using (
    public.is_current_user_administrator()
    or exists (
      select 1 from public.ecosystem_workflow_events e
      where e.id = ecosystem_activity_history.event_id
        and (
          e.actor_user_id = auth.uid()
          or e.customer_user_id = auth.uid()
          or e.provider_user_id = auth.uid()
        )
    )
  );

create policy "ecosystem_outbox_admin"
  on public.ecosystem_outbox for all to authenticated
  using (public.is_current_user_administrator())
  with check (public.is_current_user_administrator());

create policy "ecosystem_activity_admin_insert"
  on public.ecosystem_activity_history for insert to authenticated
  with check (public.is_current_user_administrator());

revoke all on table public.ecosystem_workflow_events from public, anon, authenticated;
revoke all on table public.ecosystem_activity_history from public, anon, authenticated;
revoke all on table public.ecosystem_outbox from public, anon, authenticated;
grant select on table public.ecosystem_workflow_events to authenticated;
grant select on table public.ecosystem_activity_history to authenticated;
grant insert on table public.ecosystem_workflow_events to authenticated;
grant insert on table public.ecosystem_activity_history to authenticated;
