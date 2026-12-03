-- Service enquiries are private conversations between the submitting
-- customer and the professional who owns the referenced published offering.
--
-- The offering table is created by a later migration in this clean chain.
-- offering_id is retained from the application contract here; that later
-- migration adds the foreign key and installs the final insert trigger once
-- the referenced table and its publication fields exist.

create table if not exists public.service_enquiries (
  id uuid primary key default gen_random_uuid(),
  offering_id uuid not null,
  customer_user_id uuid not null
    references auth.users(id) on delete cascade,
  professional_user_id uuid not null
    references auth.users(id) on delete cascade,
  subject text not null,
  description text not null,
  project_location jsonb,
  preferred_contact text,
  project_details text,
  status text not null default 'new',
  opened_at timestamptz,
  responded_at timestamptz,
  closed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint service_enquiries_subject_length
    check (char_length(subject) between 3 and 200),
  constraint service_enquiries_description_length
    check (char_length(description) between 20 and 5000),
  constraint service_enquiries_project_details_length
    check (project_details is null or char_length(project_details) <= 3000),
  constraint service_enquiries_preferred_contact_valid
    check (
      preferred_contact is null
      or preferred_contact in ('in-app', 'email', 'phone')
    ),
  constraint service_enquiries_status_valid
    check (status in ('new', 'open', 'responded', 'converted', 'closed', 'cancelled')),
  constraint service_enquiries_project_location_valid
    check (
      project_location is null
      or (
        jsonb_typeof(project_location) = 'object'
        and jsonb_typeof(project_location -> 'country') = 'string'
        and project_location ->> 'country' ~ '^[A-Z]{2}$'
        and (
          not (project_location ? 'regions')
          or jsonb_typeof(project_location -> 'regions') = 'array'
        )
      )
    ),
  constraint service_enquiries_participants_differ
    check (customer_user_id <> professional_user_id)
);

create index if not exists idx_service_enquiries_customer_created
  on public.service_enquiries (customer_user_id, created_at desc);

create index if not exists idx_service_enquiries_professional_created
  on public.service_enquiries (professional_user_id, created_at desc);

create index if not exists idx_service_enquiries_offering
  on public.service_enquiries (offering_id);

create index if not exists idx_service_enquiries_status
  on public.service_enquiries (status, created_at desc);

-- Add the offering foreign key only when the referenced table and UUID key
-- are present. This keeps this migration safe to apply before the offering
-- migration in the ordered clean-install chain.
do $$
begin
  if to_regclass('public.professional_service_offerings') is not null
     and exists (
       select 1
       from information_schema.columns
       where table_schema = 'public'
         and table_name = 'professional_service_offerings'
         and column_name = 'id'
         and data_type = 'uuid'
     )
     and exists (
       select 1
       from information_schema.columns
       where table_schema = 'public'
         and table_name = 'professional_service_offerings'
         and column_name = 'user_id'
         and data_type = 'uuid'
     )
     and exists (
       select 1
       from information_schema.columns
       where table_schema = 'public'
         and table_name = 'professional_service_offerings'
         and column_name = 'publication_status'
         and data_type in ('text', 'character varying')
     )
     and exists (
       select 1
       from pg_constraint as constraint_row
       join pg_attribute as attribute_row
         on attribute_row.attrelid = constraint_row.conrelid
        and attribute_row.attnum = constraint_row.conkey[1]
       where constraint_row.conrelid =
             to_regclass('public.professional_service_offerings')
         and constraint_row.contype in ('p', 'u')
         and cardinality(constraint_row.conkey) = 1
         and attribute_row.attname = 'id'
     )
     and not exists (
       select 1
       from pg_constraint
       where conname = 'service_enquiries_offering_id_fkey'
         and conrelid = 'public.service_enquiries'::regclass
     )
  then
    alter table public.service_enquiries
      add constraint service_enquiries_offering_id_fkey
      foreign key (offering_id)
      references public.professional_service_offerings(id)
      on delete restrict;
  end if;
end
$$;

-- Derive the recipient from the published offering. Clients cannot choose or
-- change either participant, status, or lifecycle timestamps directly.
create or replace function public.service_enquiries_prepare_insert()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_professional_user_id uuid;
  v_publication_status text;
begin
  if auth.uid() is null then
    raise exception 'Authentication is required to create a service enquiry';
  end if;

  if to_regclass('public.professional_service_offerings') is null then
    raise exception 'Service offerings are not configured';
  end if;

  execute
    'select user_id, publication_status
       from public.professional_service_offerings
      where id = $1'
    into v_professional_user_id, v_publication_status
    using new.offering_id;

  if not found or v_publication_status is distinct from 'published' then
    raise exception 'The service offering is unavailable';
  end if;

  if v_professional_user_id is null or v_professional_user_id = auth.uid() then
    raise exception 'The service offering cannot receive this enquiry';
  end if;

  new.customer_user_id := auth.uid();
  new.professional_user_id := v_professional_user_id;
  new.status := 'new';
  new.opened_at := null;
  new.responded_at := null;
  new.closed_at := null;
  new.created_at := now();
  new.updated_at := new.created_at;
  return new;
exception
  when undefined_table or undefined_column then
    raise exception 'Service offering schema is not configured';
end;
$$;

revoke all on function public.service_enquiries_prepare_insert() from public;

create trigger service_enquiries_prepare_insert
  before insert on public.service_enquiries
  for each row execute function public.service_enquiries_prepare_insert();

-- Restrict updates to participant-specific fields and legal state transitions.
create or replace function public.service_enquiries_enforce_update()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if new.id is distinct from old.id
     or new.offering_id is distinct from old.offering_id
     or new.customer_user_id is distinct from old.customer_user_id
     or new.professional_user_id is distinct from old.professional_user_id
     or new.created_at is distinct from old.created_at then
    raise exception 'Enquiry identity and ownership fields are immutable';
  end if;

  if v_user_id = old.customer_user_id then
    if new.opened_at is distinct from old.opened_at
       or new.responded_at is distinct from old.responded_at then
      raise exception 'Customers cannot change professional lifecycle timestamps';
    end if;

    if new.status is distinct from old.status then
      if not (
        (old.status in ('new', 'open') and new.status in ('cancelled', 'closed'))
        or (old.status = 'responded' and new.status = 'closed')
      ) then
        raise exception 'Invalid customer enquiry status transition';
      end if;
      new.closed_at := coalesce(old.closed_at, now());
    elsif new.closed_at is distinct from old.closed_at then
      raise exception 'Customers may set closed_at only when closing an enquiry';
    end if;

    if (
      new.subject is distinct from old.subject
      or new.description is distinct from old.description
      or new.project_location is distinct from old.project_location
      or new.preferred_contact is distinct from old.preferred_contact
      or new.project_details is distinct from old.project_details
    ) and old.status not in ('new', 'open') then
      raise exception 'This enquiry can no longer be edited';
    end if;

    if new.status is distinct from old.status
       and (
         new.subject is distinct from old.subject
         or new.description is distinct from old.description
         or new.project_location is distinct from old.project_location
         or new.preferred_contact is distinct from old.preferred_contact
         or new.project_details is distinct from old.project_details
       ) then
      raise exception 'Enquiry content cannot be changed during a status transition';
    end if;

  elsif v_user_id = old.professional_user_id then
    if new.subject is distinct from old.subject
       or new.description is distinct from old.description
       or new.project_location is distinct from old.project_location
       or new.preferred_contact is distinct from old.preferred_contact
       or new.project_details is distinct from old.project_details then
      raise exception 'Professionals cannot change customer-submitted enquiry content';
    end if;

    if new.status is not distinct from old.status then
      if new.opened_at is distinct from old.opened_at
         or new.responded_at is distinct from old.responded_at
         or new.closed_at is distinct from old.closed_at then
        raise exception 'Lifecycle timestamps require a valid status transition';
      end if;
    else
      case
        when old.status = 'new' and new.status = 'open' then
          if new.responded_at is distinct from old.responded_at
             or new.closed_at is distinct from old.closed_at then
            raise exception 'Invalid timestamp change for opening an enquiry';
          end if;
          new.opened_at := coalesce(old.opened_at, now());
        when old.status in ('new', 'open') and new.status = 'responded' then
          if new.opened_at is distinct from old.opened_at
             or new.closed_at is distinct from old.closed_at then
            raise exception 'Invalid timestamp change for responding to an enquiry';
          end if;
          new.responded_at := coalesce(old.responded_at, now());
        when old.status = 'responded' and new.status = 'converted' then
          if new.opened_at is distinct from old.opened_at
             or new.responded_at is distinct from old.responded_at then
            raise exception 'Invalid timestamp change for converting an enquiry';
          end if;
          new.closed_at := coalesce(old.closed_at, now());
        when old.status in ('new', 'open', 'responded') and new.status = 'closed' then
          if new.opened_at is distinct from old.opened_at
             or new.responded_at is distinct from old.responded_at then
            raise exception 'Invalid timestamp change for closing an enquiry';
          end if;
          new.closed_at := coalesce(old.closed_at, now());
        else
          raise exception 'Invalid professional enquiry status transition';
      end case;
    end if;
  else
    raise exception 'Only an enquiry participant may update this record';
  end if;

  return new;
end;
$$;

revoke all on function public.service_enquiries_enforce_update() from public;

create trigger service_enquiries_enforce_update
  before update on public.service_enquiries
  for each row execute function public.service_enquiries_enforce_update();

create trigger service_enquiries_set_updated_at
  before update on public.service_enquiries
  for each row execute function public.set_updated_at();

alter table public.service_enquiries enable row level security;

create policy "service_enquiries_select_participants_or_admin"
  on public.service_enquiries
  for select
  to authenticated
  using (
    customer_user_id = auth.uid()
    or professional_user_id = auth.uid()
    or exists (
      select 1
      from public.user_roles as ur
      where ur.user_id = auth.uid()
        and ur.role = 'administrator'
    )
  );

create policy "service_enquiries_insert_self_for_published_offering"
  on public.service_enquiries
  for insert
  to authenticated
  with check (
    customer_user_id = auth.uid()
    and professional_user_id <> auth.uid()
    and status = 'new'
    and opened_at is null
    and responded_at is null
    and closed_at is null
  );

create policy "service_enquiries_update_customer"
  on public.service_enquiries
  for update
  to authenticated
  using (customer_user_id = auth.uid())
  with check (customer_user_id = auth.uid());

create policy "service_enquiries_update_assigned_professional"
  on public.service_enquiries
  for update
  to authenticated
  using (professional_user_id = auth.uid())
  with check (professional_user_id = auth.uid());

revoke all on table public.service_enquiries from public, anon, authenticated;
grant select on table public.service_enquiries to authenticated;
grant insert (
  offering_id,
  customer_user_id,
  professional_user_id,
  subject,
  description,
  project_location,
  preferred_contact,
  project_details,
  status,
  opened_at,
  responded_at,
  closed_at,
  created_at,
  updated_at
) on public.service_enquiries to authenticated;
grant update (
  subject,
  description,
  project_location,
  preferred_contact,
  project_details,
  status,
  opened_at,
  responded_at,
  closed_at,
  updated_at
) on public.service_enquiries to authenticated;

comment on table public.service_enquiries is
  'Private customer-to-professional service enquiries. Offering referential integrity is deferred until professional_service_offerings is migrated.';
