-- Professional-managed service offerings. Public reads go through a
-- restricted view so owner-only notes are never selectable by the public.

create table if not exists public.professional_service_offerings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  professional_display_name text not null,
  company_id uuid,
  title text not null,
  description text not null,
  category text not null,
  subcategories jsonb not null default '[]'::jsonb,
  delivery_method text not null,
  service_areas jsonb not null default '[]'::jsonb,
  pricing jsonb not null,
  availability text not null,
  accepts_enquiries boolean not null default true,
  publication_status text not null default 'draft',
  published_at timestamptz,
  status_changed_at timestamptz not null default now(),
  internal_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint professional_service_offerings_display_name_length
    check (char_length(professional_display_name) <= 120),
  constraint professional_service_offerings_title_length
    check (char_length(title) between 3 and 200),
  constraint professional_service_offerings_description_length
    check (char_length(description) between 10 and 5000),
  constraint professional_service_offerings_category_length
    check (char_length(category) between 1 and 64),
  constraint professional_service_offerings_subcategories_array
    check (jsonb_typeof(subcategories) = 'array' and jsonb_array_length(subcategories) <= 10),
  constraint professional_service_offerings_delivery_method_valid
    check (delivery_method in ('remote', 'on-site', 'hybrid')),
  constraint professional_service_offerings_service_areas_array
    check (jsonb_typeof(service_areas) = 'array' and jsonb_array_length(service_areas) <= 20),
  constraint professional_service_offerings_pricing_object
    check (
      jsonb_typeof(pricing) = 'object'
      and pricing ->> 'model' in (
        'fixed',
        'hourly',
        'consultation',
        'quotation-required',
        'free',
        'not-published'
      )
    ),
  constraint professional_service_offerings_availability_valid
    check (
      availability in (
        'accepting-work',
        'limited-availability',
        'paused',
        'not-accepting'
      )
    ),
  constraint professional_service_offerings_publication_status_valid
    check (publication_status in ('draft', 'published', 'archived')),
  constraint professional_service_offerings_internal_notes_length
    check (internal_notes is null or char_length(internal_notes) <= 2000),
  constraint professional_service_offerings_published_timestamp
    check (publication_status <> 'published' or published_at is not null)
);

create index if not exists idx_professional_service_offerings_owner_updated
  on public.professional_service_offerings (user_id, updated_at desc);

create index if not exists idx_professional_service_offerings_public_category
  on public.professional_service_offerings (category, published_at desc)
  where publication_status = 'published';

create index if not exists idx_professional_service_offerings_public_created
  on public.professional_service_offerings (created_at desc)
  where publication_status = 'published';

create index if not exists idx_professional_service_offerings_public_areas
  on public.professional_service_offerings using gin (service_areas)
  where publication_status = 'published';

-- This application contract includes company_id, but the repository has no
-- company table or verified company key, so no foreign key is guessed here.

alter table public.service_enquiries
  add column if not exists offering_title text not null default '';

alter table public.service_enquiries
  add column if not exists professional_display_name text not null default '';

alter table public.service_enquiries
  add constraint service_enquiries_offering_title_length
  check (char_length(offering_title) <= 200);

alter table public.service_enquiries
  add constraint service_enquiries_professional_display_name_length
  check (char_length(professional_display_name) <= 120);

create or replace function public.professional_service_offerings_prepare_write()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_display_name text;
  v_has_professional_role boolean;
  v_is_administrator boolean;
begin
  if auth.uid() is null then
    raise exception 'Authentication is required to manage offerings';
  end if;

  select exists (
    select 1
    from public.user_roles as ur
    where ur.user_id = auth.uid()
      and ur.role = 'administrator'
  )
  into v_is_administrator;

  if tg_op = 'INSERT'
     and new.user_id is distinct from auth.uid()
     and not v_is_administrator then
    raise exception 'Offerings must belong to the authenticated user';
  end if;

  select p.display_name
    into v_display_name
    from public.profiles as p
    where p.id = new.user_id;

  select exists (
    select 1
    from public.user_roles as ur
    where ur.user_id = new.user_id
      and ur.role = 'professional'
  )
  into v_has_professional_role;

  if not v_has_professional_role and not v_is_administrator then
    raise exception 'A professional role is required to manage offerings';
  end if;

  if tg_op = 'INSERT' then
    new.professional_display_name := coalesce(v_display_name, '');
    new.created_at := now();
    new.updated_at := new.created_at;
    new.status_changed_at := new.created_at;
    if new.publication_status = 'published' then
      new.published_at := new.created_at;
    else
      new.published_at := null;
    end if;
    return new;
  end if;

  if new.id is distinct from old.id
     or new.user_id is distinct from old.user_id
     or new.created_at is distinct from old.created_at then
    raise exception 'Offering identity and ownership fields are immutable';
  end if;

  new.professional_display_name := coalesce(v_display_name, '');
  if new.publication_status is distinct from old.publication_status then
    new.status_changed_at := now();
    if new.publication_status = 'published' then
      new.published_at := case
        when old.publication_status = 'archived' then now()
        else coalesce(old.published_at, now())
      end;
    else
      new.published_at := old.published_at;
    end if;
  else
    new.published_at := old.published_at;
    new.status_changed_at := old.status_changed_at;
  end if;

  return new;
end;
$$;

revoke all on function public.professional_service_offerings_prepare_write() from public;

create trigger professional_service_offerings_prepare_write
  before insert or update on public.professional_service_offerings
  for each row execute function public.professional_service_offerings_prepare_write();

create trigger professional_service_offerings_set_updated_at
  before update on public.professional_service_offerings
  for each row execute function public.set_updated_at();

alter table public.professional_service_offerings enable row level security;

create policy "professional_service_offerings_select_owner_or_admin"
  on public.professional_service_offerings
  for select
  to authenticated
  using (
    user_id = auth.uid()
    or exists (
      select 1
      from public.user_roles as ur
      where ur.user_id = auth.uid()
        and ur.role = 'administrator'
    )
  );

create policy "professional_service_offerings_insert_self"
  on public.professional_service_offerings
  for insert
  to authenticated
  with check (
    user_id = auth.uid()
    and exists (
      select 1
      from public.user_roles as ur
      where ur.user_id = auth.uid()
        and ur.role = 'professional'
    )
  );

create policy "professional_service_offerings_update_owner_or_admin"
  on public.professional_service_offerings
  for update
  to authenticated
  using (
    user_id = auth.uid()
    or exists (
      select 1
      from public.user_roles as ur
      where ur.user_id = auth.uid()
        and ur.role = 'administrator'
    )
  )
  with check (
    user_id = auth.uid()
    or exists (
      select 1
      from public.user_roles as ur
      where ur.user_id = auth.uid()
        and ur.role = 'administrator'
    )
  );

-- Keep public visibility separate from the owner/admin table policy. The
-- view deliberately omits internal_notes and all ownership-management fields.
create or replace view public.public_professional_service_offerings
with (security_invoker = false, security_barrier = true)
as
select
  offering.id,
  offering.user_id,
  profile.display_name as professional_display_name,
  offering.company_id,
  offering.title,
  offering.description,
  offering.category,
  offering.subcategories,
  offering.delivery_method,
  offering.service_areas,
  offering.pricing,
  offering.availability,
  offering.accepts_enquiries,
  offering.publication_status,
  offering.published_at,
  offering.created_at,
  offering.updated_at
from public.professional_service_offerings as offering
join public.public_professional_profiles as profile
  on profile.id = offering.user_id
where offering.publication_status = 'published';

revoke all privileges
  on table public.public_professional_service_offerings
  from public, anon, authenticated, service_role;

grant select
  on table public.public_professional_service_offerings
  to anon, authenticated;

-- The enquiry service needs a stable offering title even after the owner
-- archives an offering. Keep that public-at-submission snapshot on the
-- participant-protected enquiry row and derive it in the insert trigger.
create or replace function public.service_enquiries_prepare_insert()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_professional_user_id uuid;
  v_publication_status text;
  v_accepts_enquiries boolean;
  v_availability text;
  v_offering_title text;
  v_professional_display_name text;
begin
  if auth.uid() is null then
    raise exception 'Authentication is required to create a service enquiry';
  end if;

  select
    user_id,
    publication_status,
    accepts_enquiries,
    availability,
    title,
    professional_display_name
    into
      v_professional_user_id,
      v_publication_status,
      v_accepts_enquiries,
      v_availability,
      v_offering_title,
      v_professional_display_name
    from public.professional_service_offerings
    where id = new.offering_id;

  if not found
     or v_publication_status is distinct from 'published'
     or v_accepts_enquiries is not true
     or v_availability in ('paused', 'not-accepting') then
    raise exception 'The service offering is unavailable';
  end if;

  select profile.display_name
    into v_professional_display_name
    from public.public_professional_profiles as profile
    where profile.id = v_professional_user_id;

  if not found then
    raise exception 'The service professional is not publicly discoverable';
  end if;

  if v_professional_user_id is null or v_professional_user_id = auth.uid() then
    raise exception 'The service offering cannot receive this enquiry';
  end if;

  new.customer_user_id := auth.uid();
  new.professional_user_id := v_professional_user_id;
  new.offering_title := v_offering_title;
  new.professional_display_name := v_professional_display_name;
  new.status := 'new';
  new.opened_at := null;
  new.responded_at := null;
  new.closed_at := null;
  new.created_at := now();
  new.updated_at := new.created_at;
  return new;
end;
$$;

revoke all on function public.service_enquiries_prepare_insert() from public;

-- Professionals may see only minimal customer profile data attached to
-- enquiries addressed to the current authenticated user.
create or replace view public.service_enquiry_professional_customer_details
with (security_invoker = false, security_barrier = true)
as
select
  e.id as enquiry_id,
  p.display_name,
  p.country
from public.service_enquiries as e
join public.profiles as p on p.id = e.customer_user_id
where e.professional_user_id = auth.uid();

revoke all privileges
  on table public.service_enquiry_professional_customer_details
  from public, anon, authenticated, service_role;

grant select
  on table public.service_enquiry_professional_customer_details
  to authenticated;

create or replace function public.service_enquiries_enforce_snapshot_immutable()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $$
begin
  if new.offering_title is distinct from old.offering_title
     or new.professional_display_name is distinct from old.professional_display_name then
    raise exception 'Enquiry offering snapshots are immutable';
  end if;
  return new;
end;
$$;

revoke all on function public.service_enquiries_enforce_snapshot_immutable()
  from public;

create trigger service_enquiries_enforce_snapshot_immutable
  before update on public.service_enquiries
  for each row execute function public.service_enquiries_enforce_snapshot_immutable();

revoke all on table public.professional_service_offerings
  from public, anon, authenticated;

grant select, insert, update
  on table public.professional_service_offerings
  to authenticated;

-- The offering table and key now exist, so enquiries can enforce
-- referential integrity.
do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'service_enquiries_offering_id_fkey'
      and conrelid = 'public.service_enquiries'::regclass
  ) then
    alter table public.service_enquiries
      add constraint service_enquiries_offering_id_fkey
      foreign key (offering_id)
      references public.professional_service_offerings(id)
      on delete restrict;
  end if;
end
$$;
