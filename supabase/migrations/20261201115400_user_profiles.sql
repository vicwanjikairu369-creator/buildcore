-- =============================================================================
-- BUILDCORE SOLUTIONS — User Profiles Extension
-- =============================================================================
-- Purpose:
--   Extends the existing `profiles` table (created by the preceding migration) with the fields
--   required by the profile-update and user-settings features.
--
-- Design decision:
--   The `profiles` table ALREADY EXISTS. This migration
--   ALTERS it rather than creating a duplicate. This preserves:
--     - Existing RLS policies (profiles_select_self, profiles_update_self)
--     - Existing immutability trigger (profiles_enforce_immutables)
--     - Existing signup trigger (handle_new_user)
--     - Existing getUserAuthorizationContext queries
--     - Existing ProfileUpdateSchema contract
--
-- Columns added (nullable unless noted):
--   - first_name            : optional given name
--   - last_name             : optional family name
--   - phone_number          : optional E.164-formatted phone (no SMS verification yet)
--   - preferred_language    : BCP-47 language tag (default 'en')
--   - timezone              : IANA tz name (default 'Africa/Nairobi')
--   - profile_visibility    : 'private' | 'members' | 'public' (default 'members')
--   - onboarding_completed  : boolean (default false) — flips true when
--                             the user finishes role-selection onboarding
--
-- Data integrity:
--   * E.164 phone format enforced by CHECK (when set).
--   * Language tag format loosely enforced (ISO-639-1 or BCP-47 subset).
--   * Timezone validated by a trigger against pg_timezone_names. PostgreSQL
--     CHECK constraints cannot query other relations, including this view.
--   * profile_visibility constrained to 3 known values.
--
-- Compatibility:
--   * All new columns are NULLABLE except the ones with defaults.
--   * No existing data is modified.
--   * No existing column is dropped or renamed.
--   * Existing authorization-context queries continue to work unchanged.
--
-- Security:
--   * No new sensitive fields (no SSN, no ID numbers, no government IDs).
--   * No passwords, tokens, or credentials are added.
--   * RLS policies are UNCHANGED — the existing self-only
--     access rules apply to the new columns automatically.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Extend profiles with new columns
-- -----------------------------------------------------------------------------

alter table public.profiles
  add column if not exists first_name text,
  add column if not exists last_name text,
  add column if not exists phone_number text,
  add column if not exists preferred_language text not null default 'en',
  add column if not exists timezone text not null default 'Africa/Nairobi',
  add column if not exists profile_visibility text not null default 'members',
  add column if not exists onboarding_completed boolean not null default false;

-- -----------------------------------------------------------------------------
-- Constraints on new columns
-- -----------------------------------------------------------------------------
-- Each constraint is added conditionally so the migration is idempotent.

-- first_name / last_name length caps
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'profiles_first_name_length'
      and conrelid = 'public.profiles'::regclass
  ) then
    alter table public.profiles
      add constraint profiles_first_name_length
      check (first_name is null or char_length(first_name) <= 80);
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'profiles_last_name_length'
      and conrelid = 'public.profiles'::regclass
  ) then
    alter table public.profiles
      add constraint profiles_last_name_length
      check (last_name is null or char_length(last_name) <= 80);
  end if;
end $$;

-- phone_number: E.164 format when set.
-- E.164 = "+" followed by 1-15 digits. We do NOT enforce country code
-- validity (that requires libphonenumber at the app layer).
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'profiles_phone_e164'
      and conrelid = 'public.profiles'::regclass
  ) then
    alter table public.profiles
      add constraint profiles_phone_e164
      check (phone_number is null or phone_number ~ '^\+[1-9]\d{1,14}$');
  end if;
end $$;

-- preferred_language: BCP-47 subset (letters, optionally with dash and 2-8
-- alphanumeric subtags). Kept deliberately loose — full BCP-47 validation
-- is a rabbit hole and does not belong in a CHECK constraint.
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'profiles_language_format'
      and conrelid = 'public.profiles'::regclass
  ) then
    alter table public.profiles
      add constraint profiles_language_format
      check (preferred_language ~ '^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$');
  end if;
end $$;

-- Timezone validation is implemented by public.validate_profile_timezone(),
-- below. CHECK constraints cannot contain a subquery against pg_timezone_names.

-- profile_visibility: three known values.
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'profiles_visibility_valid'
      and conrelid = 'public.profiles'::regclass
  ) then
    alter table public.profiles
      add constraint profiles_visibility_valid
      check (profile_visibility in ('private', 'members', 'public'));
  end if;
end $$;

-- -----------------------------------------------------------------------------
-- Indexes
-- -----------------------------------------------------------------------------
-- Only add indexes with a clear query pattern. Two qualify:

-- 1. Admin dashboards will filter by visibility (e.g. "show all public profiles").
-- 2. Onboarding completion is checked for every authenticated user in the
--    dashboard redirect logic — frequently queried on user id already
--    (via PK), so no additional index needed for that.
-- 3. Future search will filter by country_code + visibility. A partial
--    index helps "discover public members" queries.

create index if not exists idx_profiles_visibility
  on public.profiles (profile_visibility)
  where profile_visibility <> 'private';

create or replace function public.validate_profile_timezone()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $$
begin
  if new.timezone = 'UTC'
     or exists (
       select 1
       from pg_catalog.pg_timezone_names as timezones
       where timezones.name = new.timezone
     ) then
    return new;
  end if;

  raise exception 'Invalid timezone name: %', new.timezone
    using errcode = '22023';
end;
$$;

revoke all on function public.validate_profile_timezone()
  from public, anon, authenticated;

drop trigger if exists profiles_validate_timezone on public.profiles;
create trigger profiles_validate_timezone
  before insert or update of timezone on public.profiles
  for each row execute function public.validate_profile_timezone();

-- -----------------------------------------------------------------------------
-- Documentation on the RLS implications
-- -----------------------------------------------------------------------------
-- IMPORTANT: NO new RLS policies are needed. The existing policies from
-- the identity migration (profiles_select_self, profiles_update_self) apply to
-- ALL columns — Postgres RLS operates at row level, not column level.
--
-- This means a user can currently UPDATE any non-immutable column of their
-- own profile, including:
--   - display_name  (intended)
--   - username      (intended)
--   - avatar_url    (intended)
--   - bio           (intended)
--   - country       (intended)
--   - city          (intended)
--   - first_name    (intended — new)
--   - last_name     (intended — new)
--   - phone_number  (intended — new)
--   - preferred_language (intended — new)
--   - timezone      (intended — new)
--   - profile_visibility (intended — new)
--   - onboarding_completed (intended — new, but see note below)
--
-- onboarding_completed is user-settable per the current RLS. This is
-- intentional: the onboarding flow happens entirely client-side against
-- the user's own row, and the flag is informational (used for redirect
-- logic, not authorization). If you later need server-verified onboarding
-- (e.g. "onboarding complete" requires a profession record), replace this
-- with a trigger that sets the flag when the profession record is created.
--
-- If you want to LOCK onboarding_completed so users can only flip it once
-- (false → true, never back), add this trigger in a future migration:
--
--   create or replace function public.prevent_onboarding_regression()
--   returns trigger language plpgsql as $$
--   begin
--     if old.onboarding_completed = true and new.onboarding_completed = false then
--       raise exception 'onboarding_completed cannot be reset to false';
--     end if;
--     return new;
--   end;
--   $$;
--   create trigger profiles_no_onboarding_reset
--     before update on public.profiles
--     for each row execute function public.prevent_onboarding_regression();
--
-- Not added here — needs to be a deliberate decision, not a migration default.
-- =============================================================================