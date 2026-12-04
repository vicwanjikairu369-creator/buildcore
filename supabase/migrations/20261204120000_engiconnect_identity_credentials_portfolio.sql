-- EngiConnect identity, credentials, and portfolio persistence.
-- This migration is additive: it does not modify or seed existing profiles.

create table if not exists public.professional_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null,
  headline text not null,
  category text not null,
  specialisations jsonb not null default '[]'::jsonb,
  biography text,
  skills jsonb not null default '[]'::jsonb,
  years_of_experience integer,
  primary_location text not null,
  service_areas jsonb not null default '[]'::jsonb,
  availability text not null default 'available',
  affiliations jsonb not null default '[]'::jsonb,
  verification_status text not null default 'unverified',
  visibility text not null default 'public',
  avatar_url text,
  cover_image_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint professional_profiles_name_length check (char_length(display_name) between 2 and 100),
  constraint professional_profiles_headline_length check (char_length(headline) between 5 and 150),
  constraint professional_profiles_category_length check (char_length(category) between 1 and 64),
  constraint professional_profiles_bio_length check (biography is null or char_length(biography) <= 5000),
  constraint professional_profiles_experience_range check (years_of_experience is null or years_of_experience between 0 and 80),
  constraint professional_profiles_location_length check (char_length(primary_location) between 2 and 150),
  constraint professional_profiles_availability_valid check (availability in ('available', 'busy', 'unavailable', 'open-to-offers')),
  constraint professional_profiles_verification_valid check (verification_status in ('unverified', 'pending', 'verified', 'rejected', 'expired')),
  constraint professional_profiles_visibility_valid check (visibility in ('public', 'private', 'connections-only')),
  constraint professional_profiles_arrays_valid check (
    jsonb_typeof(specialisations) = 'array'
    and jsonb_typeof(skills) = 'array'
    and jsonb_typeof(service_areas) = 'array'
    and jsonb_typeof(affiliations) = 'array'
  )
);

create index if not exists idx_professional_profiles_category
  on public.professional_profiles (category, updated_at desc);
create index if not exists idx_professional_profiles_public
  on public.professional_profiles (visibility, verification_status)
  where visibility = 'public';

create table if not exists public.professional_credentials (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  category text not null,
  name text not null,
  issuer_name text not null,
  issuer_company_id uuid,
  issuer_country text,
  registration_number text,
  issue_date date,
  expiry_date date,
  verification_status text not null default 'unverified',
  verified_at timestamptz,
  verified_by uuid references auth.users(id) on delete set null,
  submitted_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint professional_credentials_name_length check (char_length(name) between 2 and 200),
  constraint professional_credentials_issuer_length check (char_length(issuer_name) between 2 and 200),
  constraint professional_credentials_status_valid check (verification_status in ('unverified', 'submitted', 'under_review', 'verified', 'rejected', 'expired')),
  constraint professional_credentials_dates_valid check (expiry_date is null or issue_date is null or expiry_date >= issue_date),
  constraint professional_credentials_verified_requires_reviewer check (
    verification_status <> 'verified' or (verified_at is not null and verified_by is not null)
  )
);

create index if not exists idx_professional_credentials_owner
  on public.professional_credentials (user_id, submitted_at desc);
create index if not exists idx_professional_credentials_review
  on public.professional_credentials (verification_status, submitted_at asc);

create table if not exists public.credential_evidence (
  id uuid primary key default gen_random_uuid(),
  credential_id uuid not null references public.professional_credentials(id) on delete cascade,
  kind text not null,
  storage_ref text not null,
  mime_type text,
  file_size integer,
  uploaded_at timestamptz not null default now(),
  constraint credential_evidence_kind_valid check (kind in ('certificate-scan', 'issuer-letter', 'supporting-document')),
  constraint credential_evidence_storage_ref_length check (char_length(storage_ref) between 1 and 500),
  constraint credential_evidence_file_size_valid check (file_size is null or file_size between 1 and 10485760)
);

create index if not exists idx_credential_evidence_credential
  on public.credential_evidence (credential_id);

create table if not exists public.credential_reviews (
  id uuid primary key default gen_random_uuid(),
  credential_id uuid not null references public.professional_credentials(id) on delete cascade,
  reviewer_user_id uuid not null references auth.users(id) on delete restrict,
  decision text not null,
  notes text,
  decided_at timestamptz not null default now(),
  constraint credential_reviews_decision_valid check (decision in ('under_review', 'verified', 'rejected', 'expired')),
  constraint credential_reviews_notes_length check (notes is null or char_length(notes) <= 5000)
);

create index if not exists idx_credential_reviews_credential
  on public.credential_reviews (credential_id, decided_at desc);

create table if not exists public.professional_experience (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null,
  organisation_name text not null,
  organisation_id uuid,
  start_date date not null,
  end_date date,
  description text,
  location text,
  is_verified boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint professional_experience_dates_valid check (end_date is null or end_date >= start_date)
);

create table if not exists public.professional_education (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  institution text not null,
  qualification text not null,
  field_of_study text not null,
  start_year integer,
  end_year integer,
  is_verified boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint professional_education_years_valid check (end_year is null or start_year is null or end_year >= start_year)
);

create table if not exists public.professional_portfolios (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  build_core_project_id uuid,
  title text not null,
  description text not null,
  category text not null,
  status text not null,
  contribution_role text not null,
  responsibilities text,
  skills_demonstrated jsonb not null default '[]'::jsonb,
  tools_used jsonb,
  start_date date,
  end_date date,
  location text,
  country text,
  associated_organisation_id uuid,
  associated_organisation_name text,
  verification_status text not null default 'self-reported',
  verified_at timestamptz,
  verified_by uuid references auth.users(id) on delete set null,
  visibility text not null default 'private',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint professional_portfolios_title_length check (char_length(title) between 2 and 200),
  constraint professional_portfolios_description_length check (char_length(description) between 10 and 5000),
  constraint professional_portfolios_visibility_valid check (visibility in ('public', 'private', 'restricted')),
  constraint professional_portfolios_verification_valid check (verification_status in ('self-reported', 'pending', 'confirmed', 'disputed')),
  constraint professional_portfolios_dates_valid check (end_date is null or start_date is null or end_date >= start_date)
);

create index if not exists idx_professional_portfolios_owner
  on public.professional_portfolios (user_id, created_at desc);
create index if not exists idx_professional_portfolios_public
  on public.professional_portfolios (created_at desc)
  where visibility = 'public';

create table if not exists public.portfolio_media (
  id uuid primary key default gen_random_uuid(),
  portfolio_id uuid not null references public.professional_portfolios(id) on delete cascade,
  type text not null,
  url text not null,
  thumbnail_url text,
  title text,
  description text,
  mime_type text,
  file_size integer,
  is_public boolean not null default false,
  created_at timestamptz not null default now(),
  constraint portfolio_media_type_valid check (type in ('image', 'video', 'document', 'link', 'before-after')),
  constraint portfolio_media_url_length check (char_length(url) between 1 and 2000),
  constraint portfolio_media_file_size_valid check (file_size is null or file_size between 1 and 10485760)
);

create index if not exists idx_portfolio_media_portfolio
  on public.portfolio_media (portfolio_id);

create or replace function public.engiconnect_prepare_write()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  if auth.uid() is null then
    raise exception 'Authentication is required';
  end if;
  if tg_op = 'INSERT' and new.user_id is distinct from auth.uid()
     and not public.is_current_user_administrator() then
    raise exception 'Records must belong to the authenticated user';
  end if;
  if tg_op = 'UPDATE' then
    new.user_id := old.user_id;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

revoke all on function public.engiconnect_prepare_write() from public;

alter table public.professional_profiles enable row level security;
alter table public.professional_credentials enable row level security;
alter table public.credential_evidence enable row level security;
alter table public.credential_reviews enable row level security;
alter table public.professional_experience enable row level security;
alter table public.professional_education enable row level security;
alter table public.professional_portfolios enable row level security;
alter table public.portfolio_media enable row level security;

create policy "professional_profiles_select_owner_admin" on public.professional_profiles
  for select to authenticated using (user_id = auth.uid() or public.is_current_user_administrator());
create policy "professional_profiles_insert_self" on public.professional_profiles
  for insert to authenticated with check (user_id = auth.uid());
create policy "professional_profiles_update_owner_admin" on public.professional_profiles
  for update to authenticated using (user_id = auth.uid() or public.is_current_user_administrator())
  with check (user_id = auth.uid() or public.is_current_user_administrator());

create policy "professional_credentials_owner_admin" on public.professional_credentials
  for all to authenticated
  using (user_id = auth.uid() or public.is_current_user_administrator())
  with check (user_id = auth.uid() or public.is_current_user_administrator());

create policy "credential_evidence_owner_reviewer" on public.credential_evidence
  for all to authenticated
  using (
    exists (
      select 1 from public.professional_credentials c
      where c.id = credential_evidence.credential_id
        and (c.user_id = auth.uid() or public.is_current_user_administrator())
    )
  )
  with check (
    exists (
      select 1 from public.professional_credentials c
      where c.id = credential_evidence.credential_id
        and (c.user_id = auth.uid() or public.is_current_user_administrator())
    )
  );

create policy "credential_reviews_admin" on public.credential_reviews
  for all to authenticated
  using (public.is_current_user_administrator())
  with check (public.is_current_user_administrator());

create policy "professional_experience_owner_admin" on public.professional_experience
  for all to authenticated using (user_id = auth.uid() or public.is_current_user_administrator())
  with check (user_id = auth.uid() or public.is_current_user_administrator());

create policy "professional_education_owner_admin" on public.professional_education
  for all to authenticated using (user_id = auth.uid() or public.is_current_user_administrator())
  with check (user_id = auth.uid() or public.is_current_user_administrator());

create policy "professional_portfolios_owner_admin" on public.professional_portfolios
  for all to authenticated
  using (
    user_id = auth.uid()
    or public.is_current_user_administrator()
    or visibility = 'public'
  )
  with check (
    user_id = auth.uid()
    or public.is_current_user_administrator()
  );

create policy "portfolio_media_owner_admin_public" on public.portfolio_media
  for all to authenticated
  using (
    exists (
      select 1 from public.professional_portfolios p
      where p.id = portfolio_media.portfolio_id
        and (p.user_id = auth.uid() or public.is_current_user_administrator() or p.visibility = 'public')
    )
  )
  with check (
    exists (
      select 1 from public.professional_portfolios p
      where p.id = portfolio_media.portfolio_id
        and (p.user_id = auth.uid() or public.is_current_user_administrator())
    )
  );

-- Public discovery view: public identity and professional content only.
create or replace view public.public_engiconnect_profiles
with (security_invoker = false, security_barrier = true)
as
select
  p.user_id as id,
  p.display_name,
  p.headline,
  p.category,
  p.specialisations,
  p.biography,
  p.skills,
  p.years_of_experience,
  p.primary_location,
  p.service_areas,
  p.availability,
  p.affiliations,
  p.verification_status,
  p.avatar_url,
  p.cover_image_url,
  p.created_at,
  p.updated_at
from public.professional_profiles as p
where p.visibility = 'public'
  and exists (
    select 1
    from public.user_roles as ur
    where ur.user_id = p.user_id
      and ur.role = 'professional'
  );

revoke all privileges on table public.public_engiconnect_profiles
  from public, anon, authenticated;
grant select on table public.public_engiconnect_profiles to anon, authenticated;

-- Public can read verified credential summaries and public portfolio entries.
create policy "professional_credentials_public_verified" on public.professional_credentials
  for select to anon
  using (verification_status in ('verified', 'expired'));

create policy "professional_portfolios_public_read" on public.professional_portfolios
  for select to anon
  using (visibility = 'public');

create policy "portfolio_media_public_read" on public.portfolio_media
  for select to anon
  using (
    is_public
    and exists (
      select 1 from public.professional_portfolios p
      where p.id = portfolio_media.portfolio_id
        and p.visibility = 'public'
    )
  );

create policy "professional_profiles_public_read" on public.professional_profiles
  for select to anon
  using (visibility = 'public');

revoke all on table public.professional_profiles, public.professional_credentials,
  public.credential_evidence, public.credential_reviews,
  public.professional_experience, public.professional_education,
  public.professional_portfolios, public.portfolio_media
  from public, anon;

grant select on table
  public.professional_profiles,
  public.professional_credentials,
  public.professional_portfolios,
  public.portfolio_media
  to anon;

grant select on table
  public.professional_profiles,
  public.professional_credentials,
  public.professional_experience,
  public.professional_education,
  public.professional_portfolios,
  public.portfolio_media
  to authenticated;

grant insert, update, delete on table
  public.professional_profiles,
  public.professional_credentials,
  public.credential_evidence,
  public.credential_reviews,
  public.professional_experience,
  public.professional_education,
  public.professional_portfolios,
  public.portfolio_media
  to authenticated;

create or replace function public.engiconnect_profile_protect_verification()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  if tg_op = 'INSERT' then
    new.verification_status := 'unverified';
  elsif not public.is_current_user_administrator() then
    new.verification_status := old.verification_status;
  end if;
  return new;
end;
$$;

revoke all on function public.engiconnect_profile_protect_verification() from public;

drop trigger if exists professional_profiles_set_updated_at on public.professional_profiles;
create trigger professional_profiles_set_updated_at before update on public.professional_profiles
  for each row execute function public.set_updated_at();

drop trigger if exists professional_profiles_protect_verification on public.professional_profiles;
create trigger professional_profiles_protect_verification before insert or update on public.professional_profiles
  for each row execute function public.engiconnect_profile_protect_verification();

create or replace function public.engiconnect_credential_protect_review()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  if tg_op = 'INSERT' then
    new.verification_status := 'submitted';
    new.verified_at := null;
    new.verified_by := null;
  elsif not public.is_current_user_administrator() then
    new.verification_status := old.verification_status;
    new.verified_at := old.verified_at;
    new.verified_by := old.verified_by;
  elsif new.verification_status = 'verified' then
    new.verified_by := auth.uid();
    new.verified_at := coalesce(new.verified_at, now());
  end if;
  return new;
end;
$$;

revoke all on function public.engiconnect_credential_protect_review() from public;

drop trigger if exists professional_credentials_protect_review on public.professional_credentials;
create trigger professional_credentials_protect_review before insert or update on public.professional_credentials
  for each row execute function public.engiconnect_credential_protect_review();

create or replace function public.engiconnect_portfolio_protect_verification()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  if tg_op = 'INSERT' then
    new.verification_status := 'self-reported';
    new.verified_at := null;
    new.verified_by := null;
  elsif not public.is_current_user_administrator() then
    new.verification_status := old.verification_status;
    new.verified_at := old.verified_at;
    new.verified_by := old.verified_by;
  end if;
  return new;
end;
$$;

revoke all on function public.engiconnect_portfolio_protect_verification() from public;

drop trigger if exists professional_portfolios_protect_verification on public.professional_portfolios;
create trigger professional_portfolios_protect_verification before insert or update on public.professional_portfolios
  for each row execute function public.engiconnect_portfolio_protect_verification();
