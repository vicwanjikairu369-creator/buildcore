-- =============================================================================
-- BUILDCORE SOLUTIONS — Identity and Roles Schema
-- =============================================================================
-- Purpose:
--   Introduces the profile extension table and the trusted role assignment
--   table required by the authentication and profile features.
--
-- Identity model:
--   * auth.users(id)  — canonical identity (Supabase Auth, unchanged).
--   * profiles        — extended user attributes (1:1 with auth.users).
--   * user_roles      — multi-role assignment (1:N with auth.users).
--
-- Explicit non-goals:
--   * No passwords, tokens, or authentication secrets in profiles.
--   * No role→permission mapping (deferred — belongs in trusted server code
--     or a future role_permissions table, decided later).
--   * No organization/team tables.
--   * No modification to the communication migration's foreign keys. Communication tables
--     continue to reference auth.users(id), not profiles(id).
--
-- Compatibility with application types:
--   * user_roles.role CHECK matches USER_ROLES in lib/auth/roles.ts exactly.
--     When USER_ROLES grows, a follow-up migration must ALTER the CHECK.
--   * profiles.id is the auth user id (UUID). This allows joins between
--     profiles and auth.users without an extra foreign key elsewhere.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- TABLE: profiles
-- -----------------------------------------------------------------------------
-- 1:1 with auth.users. Deletes cascade — if a user is deleted from auth,
-- their profile goes with them. This is a deliberate privacy-respecting
-- default: BuildCore should not retain profiles after an account is closed
-- (subject to regulatory retention requirements, which will be handled via
-- soft-delete + archival policy later if needed).
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  username text,
  avatar_url text,
  bio text,
  country text,
  city text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Constraints
  constraint profiles_display_name_length check (char_length(display_name) <= 120),
  constraint profiles_username_format check (
    username is null or username ~ '^[a-zA-Z0-9_]{3,30}$'
  ),
  constraint profiles_bio_length check (bio is null or char_length(bio) <= 500),
  constraint profiles_avatar_url_length check (
    avatar_url is null or char_length(avatar_url) <= 500
  ),
  constraint profiles_country_length check (
    country is null or char_length(country) <= 80
  ),
  constraint profiles_city_length check (city is null or char_length(city) <= 120)
);

-- Username must be unique *when set*. Case-insensitive uniqueness is the
-- correct default for usernames (prevents "Alice" vs "alice" collisions).
create unique index if not exists profiles_username_unique
  on public.profiles (lower(username))
  where username is not null;

-- updated_at maintenance — reuses the function created in 0001.
drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- TABLE: user_roles
-- -----------------------------------------------------------------------------
-- Multiple roles per user. Composite primary key (user_id, role) enforces
-- uniqueness without needing a synthetic id column. This matches the
-- domain model: "this user is a professional" — either true or not.
--
-- granted_by is nullable (system-granted roles have no human grantor).
-- It is ON DELETE SET NULL so that deleting an admin does not cascade
-- the roles they granted (audit trail preserved via granted_at, but the
-- grantor identity becomes null — align with a future soft-delete policy
-- if full audit is required).
create table if not exists public.user_roles (
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null,
  granted_at timestamptz not null default now(),
  granted_by uuid references auth.users(id) on delete set null,
  primary key (user_id, role),
  -- CHECK matches USER_ROLES in lib/auth/roles.ts exactly. When that tuple
  -- grows, a follow-up migration must ALTER this constraint.
  constraint user_roles_role_valid check (
    role in (
      'customer',
      'professional',
      'contractor',
      'supplier',
      'property_owner',
      'property_agent',
      'student',
      'trainer',
      'administrator'
    )
  )
);

-- Index to answer "who has role X?" quickly (admin dashboards).
create index if not exists idx_user_roles_role
  on public.user_roles (role);

-- -----------------------------------------------------------------------------
-- ROW LEVEL SECURITY
-- -----------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.user_roles enable row level security;

-- ---- profiles ----
-- A user can read their own profile.
create policy "profiles_select_self"
  on public.profiles
  for select
  to authenticated
  using (id = auth.uid());

-- Public profiles (e.g. professionals, suppliers) will need broader read
-- access — but that is a *feature* decision and belongs to the division
-- that exposes them, not the identity layer. The default here is
-- self-only, which is the safe baseline. Broader read policies should be
-- added per-role in later migrations once visibility rules are decided.

-- A user can update their own profile. Column-level restrictions are
-- enforced below via a trigger (RLS alone cannot restrict individual
-- columns — this is a documented Postgres limitation).
create policy "profiles_update_self"
  on public.profiles
  for update
  to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

-- Insert is handled by the signup trigger (SECURITY DEFINER). No client
-- INSERT policy — clients cannot create profiles for arbitrary user ids.

-- No DELETE policy for authenticated users. Account deletion flows through
-- auth.users (which cascades), not through direct profile deletion.

-- ---- user_roles ----
-- A user can read their own role assignments (for UI to show "you are a
-- professional, customer"). This is purely informational — it does not
-- grant any permissions.
create policy "user_roles_select_self"
  on public.user_roles
  for select
  to authenticated
  using (user_id = auth.uid());

-- Administrators can read all role assignments (needed for user management
-- dashboards). The admin check is self-referential (a role assignment that
-- says the current user is an administrator). This is safe because the only
-- way to INSERT a row into user_roles is via privileged server-side ops or
-- the administrator role itself — the INSERT policy below is strict.
create policy "user_roles_select_admin"
  on public.user_roles
  for select
  to authenticated
  using (
    exists (
      select 1 from public.user_roles ur
      where ur.user_id = auth.uid()
        and ur.role = 'administrator'
    )
  );

-- NO insert policy for ordinary users. Only administrators can insert.
-- Even administrators are restricted: they cannot grant 'administrator'
-- to themselves via direct INSERT; that requires a separate elevation
-- flow which will be built later (File 1XX — admin workflows). This is
-- deliberate: preventing privilege escalation paths even from admins
-- who have been compromised or who fat-finger a request.
create policy "user_roles_insert_admin_only"
  on public.user_roles
  for insert
  to authenticated
  with check (
    exists (
      select 1 from public.user_roles ur
      where ur.user_id = auth.uid()
        and ur.role = 'administrator'
    )
    -- An admin can grant any role except 'administrator' via this policy.
    -- Elevating another user to administrator requires a trusted
    -- server-side operation (service role) — not available to clients.
    and role <> 'administrator'
  );

-- Only administrators can revoke roles.
create policy "user_roles_delete_admin_only"
  on public.user_roles
  for delete
  to authenticated
  using (
    exists (
      select 1 from public.user_roles ur
      where ur.user_id = auth.uid()
        and ur.role = 'administrator'
    )
  );

-- No UPDATE policy. Role assignments are immutable: to change a role, the
-- admin deletes and re-inserts. This is audit-friendly (granted_at is
-- always accurate) and prevents "update in place" bugs that lose history.

-- -----------------------------------------------------------------------------
-- TRIGGER: profile protection for privileged fields
-- -----------------------------------------------------------------------------
-- RLS cannot restrict column updates on a per-column basis. This trigger
-- enforces immutability of the profile id and prevents accidental
-- future expansion from allowing id tampering. Other fields (username,
-- display_name, avatar_url, bio, country, city) remain user-editable
-- via the "profiles_update_self" policy above.
create or replace function public.enforce_profile_immutables()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  if new.id <> old.id then
    raise exception 'profiles.id is immutable';
  end if;
  -- created_at is also immutable (audit trail integrity).
  if new.created_at <> old.created_at then
    raise exception 'profiles.created_at is immutable';
  end if;
  return new;
end;
$$;

revoke all on function public.enforce_profile_immutables() from public;

drop trigger if exists profiles_enforce_immutables on public.profiles;
create trigger profiles_enforce_immutables
  before update on public.profiles
  for each row execute function public.enforce_profile_immutables();

-- -----------------------------------------------------------------------------
-- TRIGGER: auto-create profile on new auth user
-- -----------------------------------------------------------------------------
-- Runs as SECURITY DEFINER because it inserts into public.profiles, which
-- RLS would block if executed as the new user (they don't have a session
-- yet at INSERT time). The function is minimal by design: it creates only
-- the profile row with the id, and copies display_name from auth metadata
-- IF AND ONLY IF that metadata is a plain string (never trust structured
-- metadata for privileged data). NO roles are auto-assigned.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_display_name text;
begin
  -- Extract display_name from raw_user_meta_data ONLY if it is a string.
  -- Metadata is user-supplied at signup and must never be trusted for
  -- privileged decisions — here it is used purely as a display hint.
  if (new.raw_user_meta_data ? 'display_name')
     and jsonb_typeof(new.raw_user_meta_data -> 'display_name') = 'string'
  then
    v_display_name := left(
      coalesce(new.raw_user_meta_data ->> 'display_name', ''),
      120
    );
  else
    v_display_name := '';
  end if;

  insert into public.profiles (id, display_name)
  values (new.id, v_display_name)
  on conflict (id) do nothing;

  -- Deliberately NOT assigning any role here. A new user has zero roles
  -- until an onboarding flow or administrator assigns them. Assigning
  -- 'customer' by default would be a business decision that must be
  -- explicit, not silent.

  return new;
exception
  when others then
    -- If profile creation fails, we must NOT silently swallow it — that
    -- would create an auth user with no profile, leading to subtle bugs
    -- across every downstream feature. Re-raise so signup rolls back.
    raise;
end;
$$;

revoke all on function public.handle_new_user() from public;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();