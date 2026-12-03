-- user_roles admin policies previously queried user_roles directly from
-- their own policy expressions, causing infinite RLS recursion. This
-- security-definer helper checks only the current authenticated identity.
create or replace function public.is_current_user_administrator()
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select exists (
    select 1
    from public.user_roles as ur
    where ur.user_id = auth.uid()
      and ur.role = 'administrator'
  );
$$;

revoke all on function public.is_current_user_administrator()
  from public, anon, authenticated;
grant execute on function public.is_current_user_administrator()
  to authenticated;

drop policy if exists "user_roles_select_admin" on public.user_roles;
create policy "user_roles_select_admin"
  on public.user_roles
  for select
  to authenticated
  using (public.is_current_user_administrator());

drop policy if exists "user_roles_insert_admin_only" on public.user_roles;
create policy "user_roles_insert_admin_only"
  on public.user_roles
  for insert
  to authenticated
  with check (
    public.is_current_user_administrator()
    and role <> 'administrator'
  );

drop policy if exists "user_roles_delete_admin_only" on public.user_roles;
create policy "user_roles_delete_admin_only"
  on public.user_roles
  for delete
  to authenticated
  using (public.is_current_user_administrator());
