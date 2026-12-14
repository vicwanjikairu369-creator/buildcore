-- Central administration audit support.
-- Additive only. This migration is not applied to a remote Supabase project.

alter table public.admin_audit_events enable row level security;

create or replace function public.admin_prepare_audit_insert()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  if auth.uid() is null then
    raise exception 'Authentication is required';
  end if;

  if not public.is_current_user_administrator() then
    raise exception 'Administrator access is required';
  end if;

  new.actor_id := auth.uid();
  new.created_at := now();
  return new;
end;
$$;

revoke all on function public.admin_prepare_audit_insert() from public, anon;
grant execute on function public.admin_prepare_audit_insert() to authenticated;

drop trigger if exists admin_audit_events_prepare_insert on public.admin_audit_events;
create trigger admin_audit_events_prepare_insert
  before insert on public.admin_audit_events
  for each row execute function public.admin_prepare_audit_insert();

create or replace function public.admin_protect_audit_immutability()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  raise exception 'Administrative audit records are immutable';
  return null;
end;
$$;

revoke all on function public.admin_protect_audit_immutability() from public, anon;
grant execute on function public.admin_protect_audit_immutability() to authenticated;

drop trigger if exists admin_audit_events_protect_immutability on public.admin_audit_events;
create trigger admin_audit_events_protect_immutability
  before update or delete on public.admin_audit_events
  for each row execute function public.admin_protect_audit_immutability();

drop policy if exists "admin_audit_events_insert_administrator" on public.admin_audit_events;
create policy "admin_audit_events_insert_administrator"
  on public.admin_audit_events
  for insert
  to authenticated
  with check (public.is_current_user_administrator());

grant insert on table public.admin_audit_events to authenticated;
