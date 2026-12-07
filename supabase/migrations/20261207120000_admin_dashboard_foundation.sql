-- BuildCore Admin Dashboard foundation.
-- Additive only. No remote migration is performed by this repository.

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'profiles'
      and policyname = 'profiles_select_administrator'
  ) then
    create policy "profiles_select_administrator"
      on public.profiles
      for select
      to authenticated
      using (public.is_current_user_administrator());
  end if;
end
$$;

create table if not exists public.admin_audit_events (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid not null references auth.users(id) on delete restrict,
  action text not null,
  target_type text,
  target_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  constraint admin_audit_action_length check (char_length(action) between 1 and 100),
  constraint admin_audit_target_type_length check (target_type is null or char_length(target_type) between 1 and 100),
  constraint admin_audit_metadata_object check (jsonb_typeof(metadata) = 'object')
);

create index if not exists idx_admin_audit_events_created
  on public.admin_audit_events(created_at desc);
create index if not exists idx_admin_audit_events_actor
  on public.admin_audit_events(actor_id, created_at desc);

alter table public.admin_audit_events enable row level security;

create policy "admin_audit_events_select_administrator"
  on public.admin_audit_events
  for select
  to authenticated
  using (public.is_current_user_administrator());

revoke all on table public.admin_audit_events from public, anon, authenticated;
grant select on table public.admin_audit_events to authenticated;
