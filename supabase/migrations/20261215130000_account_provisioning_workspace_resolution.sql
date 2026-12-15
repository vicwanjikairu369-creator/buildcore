-- Provision ordinary customer access for every public signup and provide an
-- idempotent repair path for authenticated accounts created before this migration.

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_display_name text;
begin
  if jsonb_typeof(new.raw_user_meta_data -> 'display_name') = 'string' then
    v_display_name := left(coalesce(new.raw_user_meta_data ->> 'display_name', ''), 120);
  elsif jsonb_typeof(new.raw_user_meta_data -> 'full_name') = 'string' then
    v_display_name := left(coalesce(new.raw_user_meta_data ->> 'full_name', ''), 120);
  elsif jsonb_typeof(new.raw_user_meta_data -> 'name') = 'string' then
    v_display_name := left(coalesce(new.raw_user_meta_data ->> 'name', ''), 120);
  else
    v_display_name := '';
  end if;

  insert into public.profiles (id, display_name)
  values (new.id, v_display_name)
  on conflict (id) do nothing;

  insert into public.user_roles (user_id, role)
  values (new.id, 'customer')
  on conflict (user_id, role) do nothing;

  return new;
end;
$$;

revoke all on function public.handle_new_user() from public;

create or replace function public.ensure_current_user_provisioned()
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_user_id uuid := auth.uid();
  v_metadata jsonb;
  v_display_name text;
begin
  if v_user_id is null then
    raise exception 'Authentication is required';
  end if;

  select u.raw_user_meta_data
    into v_metadata
    from auth.users as u
    where u.id = v_user_id;

  if not found then
    raise exception 'Authenticated account was not found';
  end if;

  if jsonb_typeof(v_metadata -> 'display_name') = 'string' then
    v_display_name := left(coalesce(v_metadata ->> 'display_name', ''), 120);
  elsif jsonb_typeof(v_metadata -> 'full_name') = 'string' then
    v_display_name := left(coalesce(v_metadata ->> 'full_name', ''), 120);
  elsif jsonb_typeof(v_metadata -> 'name') = 'string' then
    v_display_name := left(coalesce(v_metadata ->> 'name', ''), 120);
  else
    v_display_name := '';
  end if;

  insert into public.profiles (id, display_name)
  values (v_user_id, v_display_name)
  on conflict (id) do nothing;

  insert into public.user_roles (user_id, role)
  select v_user_id, 'customer'
  where not exists (
    select 1 from public.user_roles as ur where ur.user_id = v_user_id
  )
  on conflict (user_id, role) do nothing;
end;
$$;

revoke all on function public.ensure_current_user_provisioned() from public, anon;
grant execute on function public.ensure_current_user_provisioned() to authenticated;

-- Repair existing accounts that have a profile but no trusted role assignment.
insert into public.user_roles (user_id, role)
select p.id, 'customer'
from public.profiles as p
where not exists (
  select 1 from public.user_roles as ur where ur.user_id = p.id
)
on conflict (user_id, role) do nothing;

create table if not exists public.account_restrictions (
  user_id uuid primary key references auth.users(id) on delete cascade,
  reason_code text not null,
  restricted_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  constraint account_restrictions_reason_valid
    check (reason_code in ('suspended', 'policy_review', 'security_hold'))
);

alter table public.account_restrictions enable row level security;

drop policy if exists "account_restrictions_select_self_admin" on public.account_restrictions;
create policy "account_restrictions_select_self_admin"
  on public.account_restrictions
  for select
  to authenticated
  using (user_id = auth.uid() or public.is_current_user_administrator());

drop policy if exists "account_restrictions_insert_admin" on public.account_restrictions;
create policy "account_restrictions_insert_admin"
  on public.account_restrictions
  for insert
  to authenticated
  with check (public.is_current_user_administrator());

drop policy if exists "account_restrictions_update_admin" on public.account_restrictions;
create policy "account_restrictions_update_admin"
  on public.account_restrictions
  for update
  to authenticated
  using (public.is_current_user_administrator())
  with check (public.is_current_user_administrator());

drop policy if exists "account_restrictions_delete_admin" on public.account_restrictions;
create policy "account_restrictions_delete_admin"
  on public.account_restrictions
  for delete
  to authenticated
  using (public.is_current_user_administrator());

revoke all on table public.account_restrictions from public, anon;
grant select, insert, update, delete on table public.account_restrictions to authenticated;
