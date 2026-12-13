-- BuildCore Unified CRM & Enquiry Management foundation.
-- Additive migration only. It is not applied to a Supabase project.

alter table public.service_enquiries
  add column if not exists reference_number text,
  add column if not exists division text,
  add column if not exists priority text not null default 'medium',
  add column if not exists assigned_provider_user_id uuid references auth.users(id) on delete set null,
  add column if not exists assigned_team_member_user_id uuid references auth.users(id) on delete set null,
  add column if not exists follow_up_at timestamptz,
  add column if not exists source_type text,
  add column if not exists source_id uuid,
  add column if not exists duplicate_signature text,
  add column if not exists customer_contact jsonb;

update public.service_enquiries
set reference_number = 'ENQ-' || substr(replace(id::text, '-', ''), 1, 10)
where reference_number is null;

alter table public.service_enquiries
  alter column priority set not null;

create unique index if not exists idx_service_enquiries_reference
  on public.service_enquiries(reference_number);

create index if not exists idx_service_enquiries_assigned_provider
  on public.service_enquiries(assigned_provider_user_id, status, created_at desc);
create index if not exists idx_service_enquiries_assigned_team
  on public.service_enquiries(assigned_team_member_user_id, status, created_at desc);
create index if not exists idx_service_enquiries_priority_followup
  on public.service_enquiries(priority, follow_up_at)
  where status not in ('completed','rejected','cancelled','closed');

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'service_enquiries_reference_length'
      and conrelid = 'public.service_enquiries'::regclass
  ) then
    alter table public.service_enquiries
      add constraint service_enquiries_reference_length
      check (reference_number is null or char_length(reference_number) between 5 and 40);
  end if;
  if not exists (
    select 1
    from pg_constraint
    where conname = 'service_enquiries_division_valid'
      and conrelid = 'public.service_enquiries'::regclass
  ) then
    alter table public.service_enquiries
      add constraint service_enquiries_division_valid
      check (division is null or division in (
        'engineering','construction','supply','properties','legal',
        'digital','academy','engiconnect','marketplace','projectos'
      ));
  end if;
  if not exists (
    select 1
    from pg_constraint
    where conname = 'service_enquiries_priority_valid'
      and conrelid = 'public.service_enquiries'::regclass
  ) then
    alter table public.service_enquiries
      add constraint service_enquiries_priority_valid
      check (priority in ('low','medium','high','urgent'));
  end if;
  if not exists (
    select 1
    from pg_constraint
    where conname = 'service_enquiries_customer_contact_object'
      and conrelid = 'public.service_enquiries'::regclass
  ) then
    alter table public.service_enquiries
      add constraint service_enquiries_customer_contact_object
      check (customer_contact is null or jsonb_typeof(customer_contact) = 'object');
  end if;
end
$$;

create table if not exists public.crm_interaction_events (
  id uuid primary key default gen_random_uuid(),
  enquiry_id uuid not null references public.service_enquiries(id) on delete cascade,
  actor_user_id uuid references auth.users(id) on delete set null,
  event_type text not null,
  summary text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  constraint crm_interaction_event_type_length
    check (char_length(event_type) between 1 and 64),
  constraint crm_interaction_summary_length
    check (char_length(summary) between 1 and 1000),
  constraint crm_interaction_metadata_object
    check (jsonb_typeof(metadata) = 'object')
);

create index if not exists idx_crm_interactions_enquiry_created
  on public.crm_interaction_events(enquiry_id, created_at desc);

create table if not exists public.crm_quotations (
  id uuid primary key default gen_random_uuid(),
  enquiry_id uuid not null references public.service_enquiries(id) on delete restrict,
  reference_number text not null,
  customer_user_id uuid not null references auth.users(id) on delete restrict,
  provider_user_id uuid not null references auth.users(id) on delete restrict,
  currency char(3) not null,
  subtotal_minor bigint not null default 0,
  discount_minor bigint not null default 0,
  tax_minor bigint not null default 0,
  total_minor bigint not null default 0,
  validity_date date not null,
  terms text,
  status text not null default 'draft',
  revision integer not null default 1,
  sent_at timestamptz,
  accepted_at timestamptz,
  rejected_at timestamptz,
  expired_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint crm_quotations_reference_length
    check (char_length(reference_number) between 5 and 40),
  constraint crm_quotations_currency_valid
    check (currency ~ '^[A-Z]{3}$'),
  constraint crm_quotations_money_valid
    check (
      subtotal_minor >= 0
      and discount_minor >= 0
      and tax_minor >= 0
      and total_minor >= 0
    ),
  constraint crm_quotations_status_valid
    check (status in ('draft','sent','accepted','rejected','expired')),
  constraint crm_quotations_revision_valid
    check (revision >= 1),
  constraint crm_quotations_terms_length
    check (terms is null or char_length(terms) <= 10000)
);

create unique index if not exists idx_crm_quotations_reference
  on public.crm_quotations(reference_number);
create index if not exists idx_crm_quotations_enquiry_created
  on public.crm_quotations(enquiry_id, created_at desc);
create index if not exists idx_crm_quotations_customer
  on public.crm_quotations(customer_user_id, status, created_at desc);
create index if not exists idx_crm_quotations_provider
  on public.crm_quotations(provider_user_id, status, created_at desc);

create table if not exists public.crm_quotation_items (
  id uuid primary key default gen_random_uuid(),
  quotation_id uuid not null references public.crm_quotations(id) on delete cascade,
  description text not null,
  quantity numeric not null,
  unit text not null,
  unit_price_minor bigint not null,
  line_total_minor bigint not null,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  constraint crm_quotation_items_description_length
    check (char_length(description) between 1 and 1000),
  constraint crm_quotation_items_quantity_valid
    check (quantity > 0),
  constraint crm_quotation_items_unit_length
    check (char_length(unit) between 1 and 40),
  constraint crm_quotation_items_money_valid
    check (unit_price_minor >= 0 and line_total_minor >= 0),
  constraint crm_quotation_items_order_valid
    check (sort_order >= 0)
);

create index if not exists idx_crm_quotation_items_order
  on public.crm_quotation_items(quotation_id, sort_order);

create table if not exists public.crm_quotation_revisions (
  id uuid primary key default gen_random_uuid(),
  quotation_id uuid not null references public.crm_quotations(id) on delete cascade,
  revision integer not null,
  actor_user_id uuid references auth.users(id) on delete set null,
  snapshot jsonb not null,
  created_at timestamptz not null default now(),
  constraint crm_quotation_revisions_revision_valid
    check (revision >= 1),
  constraint crm_quotation_revisions_snapshot_object
    check (jsonb_typeof(snapshot) = 'object'),
  constraint crm_quotation_revisions_unique
    unique(quotation_id, revision)
);

create or replace function public.crm_prepare_enquiry_write()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_admin boolean := public.is_current_user_administrator();
begin
  if auth.uid() is null then
    raise exception 'Authentication is required';
  end if;

  if tg_op = 'INSERT' then
    if new.reference_number is null then
      new.reference_number := 'ENQ-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 10);
    end if;
    new.assigned_provider_user_id := coalesce(new.assigned_provider_user_id, new.professional_user_id);
    new.updated_at := now();
  else
    if new.id is distinct from old.id
      or new.offering_id is distinct from old.offering_id
      or new.customer_user_id is distinct from old.customer_user_id
      or new.professional_user_id is distinct from old.professional_user_id
      or new.created_at is distinct from old.created_at
      or new.reference_number is distinct from old.reference_number then
      raise exception 'CRM enquiry identity fields are immutable';
    end if;
    if not v_admin
      and auth.uid() is distinct from old.customer_user_id
      and auth.uid() is distinct from old.professional_user_id
      and auth.uid() is distinct from old.assigned_team_member_user_id
      and auth.uid() is distinct from old.assigned_provider_user_id then
      raise exception 'Only authorized enquiry participants may update this enquiry';
    end if;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

revoke all on function public.crm_prepare_enquiry_write() from public;

drop trigger if exists service_enquiries_prepare_crm_write on public.service_enquiries;
create trigger service_enquiries_prepare_crm_write
  before insert or update on public.service_enquiries
  for each row execute function public.crm_prepare_enquiry_write();

create or replace function public.crm_prepare_quotation_write()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_customer uuid;
  v_provider uuid;
begin
  if auth.uid() is null then
    raise exception 'Authentication is required';
  end if;
  select customer_user_id, coalesce(assigned_provider_user_id, professional_user_id)
    into v_customer, v_provider
    from public.service_enquiries
    where id = new.enquiry_id;
  if v_customer is null then
    raise exception 'Enquiry not found';
  end if;
  if tg_op = 'INSERT' then
    new.customer_user_id := v_customer;
    new.provider_user_id := v_provider;
  elsif new.enquiry_id is distinct from old.enquiry_id
    or new.customer_user_id is distinct from old.customer_user_id
    or new.provider_user_id is distinct from old.provider_user_id
    or new.reference_number is distinct from old.reference_number
    or new.created_at is distinct from old.created_at then
    raise exception 'Quotation identity fields are immutable';
  end if;
  if auth.uid() is distinct from v_provider
    and not public.is_current_user_administrator()
    and auth.uid() is distinct from new.customer_user_id then
    raise exception 'Only the provider, customer, or administrator may manage this quotation';
  end if;
  if auth.uid() = v_customer and not public.is_current_user_administrator() then
    if old.status <> 'sent'
      or new.status not in ('accepted','rejected')
      or new.status is not distinct from old.status
      or new.currency is distinct from old.currency
      or new.subtotal_minor is distinct from old.subtotal_minor
      or new.discount_minor is distinct from old.discount_minor
      or new.tax_minor is distinct from old.tax_minor
      or new.total_minor is distinct from old.total_minor
      or new.validity_date is distinct from old.validity_date
      or new.terms is distinct from old.terms
      or new.revision is distinct from old.revision then
      raise exception 'Customers may only accept or reject a sent quotation';
    end if;
  end if;
  if auth.uid() = v_provider
    and not public.is_current_user_administrator()
    and tg_op = 'UPDATE'
    and not (
      old.status in ('draft','sent','revised')
      and new.status in ('draft','sent','revised')
    ) then
    raise exception 'Providers cannot change a terminal quotation';
  end if;
  new.updated_at := now();
  return new;
end;
$$;

revoke all on function public.crm_prepare_quotation_write() from public;

drop trigger if exists crm_quotations_prepare_write on public.crm_quotations;
create trigger crm_quotations_prepare_write
  before insert or update on public.crm_quotations
  for each row execute function public.crm_prepare_quotation_write();

alter table public.crm_interaction_events enable row level security;
alter table public.crm_quotations enable row level security;
alter table public.crm_quotation_items enable row level security;
alter table public.crm_quotation_revisions enable row level security;

create policy "crm_interactions_select_participants"
  on public.crm_interaction_events for select to authenticated
  using (
    public.is_current_user_administrator()
    or exists (
      select 1
      from public.service_enquiries e
      where e.id = crm_interaction_events.enquiry_id
        and (
          e.customer_user_id = auth.uid()
          or e.professional_user_id = auth.uid()
          or e.assigned_provider_user_id = auth.uid()
          or e.assigned_team_member_user_id = auth.uid()
        )
    )
  );

create policy "crm_interactions_insert_authorized"
  on public.crm_interaction_events for insert to authenticated
  with check (
    actor_user_id = auth.uid()
    and exists (
      select 1
      from public.service_enquiries e
      where e.id = crm_interaction_events.enquiry_id
        and (
          e.customer_user_id = auth.uid()
          or e.professional_user_id = auth.uid()
          or e.assigned_provider_user_id = auth.uid()
          or e.assigned_team_member_user_id = auth.uid()
          or public.is_current_user_administrator()
        )
    )
  );

create policy "crm_quotations_select_participants"
  on public.crm_quotations for select to authenticated
  using (
    customer_user_id = auth.uid()
    or provider_user_id = auth.uid()
    or public.is_current_user_administrator()
  );

create policy "crm_quotations_insert_provider"
  on public.crm_quotations for insert to authenticated
  with check (
    provider_user_id = auth.uid()
    and status = 'draft'
  );

create policy "crm_quotations_update_provider_or_customer"
  on public.crm_quotations for update to authenticated
  using (
    provider_user_id = auth.uid()
    or customer_user_id = auth.uid()
    or public.is_current_user_administrator()
  )
  with check (
    provider_user_id = auth.uid()
    or customer_user_id = auth.uid()
    or public.is_current_user_administrator()
  );

create policy "crm_quotation_items_select_participants"
  on public.crm_quotation_items for select to authenticated
  using (
    exists (
      select 1
      from public.crm_quotations q
      where q.id = crm_quotation_items.quotation_id
        and (
          q.customer_user_id = auth.uid()
          or q.provider_user_id = auth.uid()
          or public.is_current_user_administrator()
        )
    )
  );

create policy "crm_quotation_items_write_provider"
  on public.crm_quotation_items for all to authenticated
  using (
    exists (
      select 1
      from public.crm_quotations q
      where q.id = crm_quotation_items.quotation_id
        and q.provider_user_id = auth.uid()
        and q.status = 'draft'
    )
  )
  with check (
    exists (
      select 1
      from public.crm_quotations q
      where q.id = crm_quotation_items.quotation_id
        and q.provider_user_id = auth.uid()
        and q.status = 'draft'
    )
  );

create policy "crm_quotation_revisions_select_participants"
  on public.crm_quotation_revisions for select to authenticated
  using (
    exists (
      select 1
      from public.crm_quotations q
      where q.id = crm_quotation_revisions.quotation_id
        and (
          q.customer_user_id = auth.uid()
          or q.provider_user_id = auth.uid()
          or public.is_current_user_administrator()
        )
    )
  );

create policy "crm_quotation_revisions_insert_provider"
  on public.crm_quotation_revisions for insert to authenticated
  with check (
    exists (
      select 1
      from public.crm_quotations q
      where q.id = crm_quotation_revisions.quotation_id
        and q.provider_user_id = auth.uid()
    )
  );

revoke all on table public.crm_interaction_events,
  public.crm_quotations,
  public.crm_quotation_items,
  public.crm_quotation_revisions
  from public, anon;

grant select, insert on table public.crm_interaction_events to authenticated;
grant select, insert, update on table public.crm_quotations to authenticated;
grant select, insert, update, delete on table public.crm_quotation_items to authenticated;
grant select, insert on table public.crm_quotation_revisions to authenticated;

alter table public.service_enquiries
  drop constraint if exists service_enquiries_status_valid;

alter table public.service_enquiries
  add constraint service_enquiries_status_valid
  check (status in (
    'new','contacted','qualified','quotation_requested','quotation_sent',
    'accepted','in_progress','completed','rejected','cancelled','closed',
    'open','responded','converted'
  ));

create or replace function public.service_enquiries_enforce_update()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $$
declare
  v_user_id uuid := auth.uid();
  v_is_admin boolean := public.is_current_user_administrator();
  v_allowed boolean := false;
begin
  if new.id is distinct from old.id
    or new.offering_id is distinct from old.offering_id
    or new.customer_user_id is distinct from old.customer_user_id
    or new.professional_user_id is distinct from old.professional_user_id
    or new.created_at is distinct from old.created_at
    or new.reference_number is distinct from old.reference_number then
    raise exception 'Enquiry identity and ownership fields are immutable';
  end if;

  if v_is_admin
    or v_user_id = old.customer_user_id
    or v_user_id = old.professional_user_id
    or v_user_id = old.assigned_provider_user_id
    or v_user_id = old.assigned_team_member_user_id then
    v_allowed := true;
  else
    v_allowed := false;
  end if;

  if not v_allowed then
    raise exception 'Only an enquiry participant or administrator may update this record';
  end if;

  if new.status is distinct from old.status then
    if v_user_id = old.customer_user_id and not v_is_admin then
      v_allowed := old.status in ('new','contacted','qualified','quotation_requested','quotation_sent','accepted','in_progress')
        and new.status in ('cancelled','rejected','closed');
    elsif v_user_id = old.professional_user_id
      or v_user_id = old.assigned_provider_user_id
      or v_user_id = old.assigned_team_member_user_id
      or v_is_admin then
      v_allowed := (
        (old.status = 'new' and new.status in ('contacted','qualified','rejected','cancelled'))
        or (old.status = 'contacted' and new.status in ('qualified','quotation_requested','rejected','cancelled'))
        or (old.status = 'qualified' and new.status in ('quotation_requested','rejected','cancelled'))
        or (old.status = 'quotation_requested' and new.status in ('quotation_sent','rejected','cancelled'))
        or (old.status = 'quotation_sent' and new.status in ('accepted','rejected','cancelled'))
        or (old.status = 'accepted' and new.status in ('in_progress','rejected','cancelled'))
        or (old.status = 'in_progress' and new.status in ('completed','rejected','cancelled'))
        or (old.status in ('open','responded','converted') and new.status in ('closed','cancelled','responded','converted'))
      );
    else
      v_allowed := false;
    end if;
    if not v_allowed then
      raise exception 'Invalid CRM enquiry status transition';
    end if;
  end if;

  new.updated_at := now();
  return new;
end;
$$;

alter table public.notifications
  drop constraint if exists notifications_event_type_valid;
alter table public.notifications
  add constraint notifications_event_type_valid
  check (
    event_type is null
    or event_type in (
      'service_enquiry.created',
      'service_enquiry.opened',
      'service_enquiry.responded',
      'service_enquiry.converted',
      'service_enquiry.closed',
      'service_enquiry.cancelled',
      'crm_quotation.sent',
      'crm_quotation.accepted',
      'crm_quotation.rejected'
    )
  );

create or replace function public.crm_quotation_notify()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_recipient uuid;
  v_title text;
  v_description text;
begin
  if tg_op = 'INSERT' then
    return new;
  end if;
  if new.status is not distinct from old.status then
    return new;
  end if;
  if new.status = 'sent' then
    v_recipient := new.customer_user_id;
    v_title := 'Quotation received';
    v_description := 'A provider has sent you a quotation.';
  elsif new.status = 'revised' then
    v_recipient := new.customer_user_id;
    v_title := 'Quotation revised';
    v_description := 'A provider sent a revised quotation.';
  elsif new.status = 'accepted' then
    v_recipient := new.provider_user_id;
    v_title := 'Quotation accepted';
    v_description := 'The customer accepted a quotation.';
  elsif new.status = 'rejected' then
    v_recipient := new.provider_user_id;
    v_title := 'Quotation rejected';
    v_description := 'The customer rejected a quotation.';
  else
    return new;
  end if;
  insert into public.notifications (
    user_id, category, event_type, title, description, href, related_entity_id
  ) values (
    v_recipient,
    'quotation',
    'crm_quotation.' || new.status,
    v_title,
    v_description,
    '/dashboard',
    new.id
  )
  on conflict (user_id, related_entity_id, event_type)
    where related_entity_id is not null and event_type is not null
    do nothing;
  return new;
end;
$$;

revoke all on function public.crm_quotation_notify() from public, anon;
drop trigger if exists crm_quotation_notify_status on public.crm_quotations;
create trigger crm_quotation_notify_status
  after update of status on public.crm_quotations
  for each row execute function public.crm_quotation_notify();

create or replace function public.service_enquiries_enforce_update()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $$
declare
  v_user_id uuid := auth.uid();
  v_is_admin boolean := public.is_current_user_administrator();
  v_allowed boolean := false;
begin
  if new.id is distinct from old.id
    or new.offering_id is distinct from old.offering_id
    or new.customer_user_id is distinct from old.customer_user_id
    or new.professional_user_id is distinct from old.professional_user_id
    or new.created_at is distinct from old.created_at
    or new.reference_number is distinct from old.reference_number then
    raise exception 'Enquiry identity and ownership fields are immutable';
  end if;

  if v_is_admin
    or v_user_id = old.customer_user_id
    or v_user_id = old.professional_user_id
    or v_user_id = old.assigned_provider_user_id
    or v_user_id = old.assigned_team_member_user_id then
    v_allowed := true;
  end if;

  if not v_allowed then
    raise exception 'Only an enquiry participant or administrator may update this record';
  end if;

  if new.status is distinct from old.status then
    if v_user_id = old.customer_user_id and not v_is_admin then
      v_allowed := (
        (old.status in ('new','contacted','qualified','quotation_requested','quotation_sent','accepted','in_progress')
          and new.status in ('cancelled','rejected','closed'))
      );
    elsif v_user_id = old.professional_user_id
      or v_user_id = old.assigned_provider_user_id
      or v_user_id = old.assigned_team_member_user_id
      or v_is_admin then
      v_allowed := (
        (old.status = 'new' and new.status in ('contacted','qualified','rejected','cancelled'))
        or (old.status = 'contacted' and new.status in ('qualified','quotation_requested','rejected','cancelled'))
        or (old.status = 'qualified' and new.status in ('quotation_requested','rejected','cancelled'))
        or (old.status = 'quotation_requested' and new.status in ('quotation_sent','rejected','cancelled'))
        or (old.status = 'quotation_sent' and new.status in ('accepted','rejected','cancelled'))
        or (old.status = 'accepted' and new.status in ('in_progress','rejected','cancelled'))
        or (old.status = 'in_progress' and new.status in ('completed','rejected','cancelled'))
        or (old.status in ('open','responded','converted') and new.status in ('closed','cancelled','responded','converted'))
      );
    else
      v_allowed := false;
    end if;

    if not v_allowed then
      raise exception 'Invalid CRM enquiry status transition';
    end if;

    if new.status in ('completed','rejected','cancelled','closed') then
      new.closed_at := coalesce(old.closed_at, now());
    end if;
  end if;

  if v_user_id = old.customer_user_id
    and not v_is_admin
    and new.status is distinct from old.status
    and (
      new.subject is distinct from old.subject
      or new.description is distinct from old.description
      or new.project_location is distinct from old.project_location
    ) then
    raise exception 'Enquiry content cannot be changed during a status transition';
  end if;

  new.updated_at := now();
  return new;
end;
$$;
