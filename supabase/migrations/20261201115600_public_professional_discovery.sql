-- Read-only public profile surface for professional discovery.
-- The view owner evaluates the underlying tables so the profiles table's
-- self-only RLS policy does not hide other public profiles. The view itself
-- exposes only explicitly approved fields and only public professionals.
create or replace view public.public_professional_profiles
with (security_invoker = false, security_barrier = true)
as
select
  p.id,
  p.display_name,
  p.username,
  p.bio,
  p.country,
  p.city,
  p.created_at,
  p.updated_at
from public.profiles as p
where p.profile_visibility = 'public'
  and exists (
    select 1
    from public.user_roles as ur
    where ur.user_id = p.id
      and ur.role = 'professional'
  );

revoke all privileges
  on table public.public_professional_profiles
  from public, anon, authenticated, service_role;

grant select
  on table public.public_professional_profiles
  to anon, authenticated;
