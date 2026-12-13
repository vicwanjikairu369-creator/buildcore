-- BuildCore Milestone 6: quotations, bookings and service orders.
-- Additive migration only. Not applied to a Supabase project.

alter table public.crm_quotations
  drop constraint if exists crm_quotations_status_valid;

alter table public.crm_quotations
  add constraint crm_quotations_status_valid
  check (status in ('draft','sent','revised','accepted','rejected','expired'));

create table if not exists public.crm_booking_availability (
  id uuid primary key default gen_random_uuid(),
  provider_user_id uuid not null references auth.users(id) on delete cascade,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  timezone text not null default 'UTC',
  status text not null default 'available',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint crm_availability_dates_valid check (ends_at > starts_at),
  constraint crm_availability_timezone_length check (char_length(timezone) between 1 and 100),
  constraint crm_availability_status_valid check (status in ('available','paused'))
);

create index if not exists idx_crm_availability_provider_time
  on public.crm_booking_availability(provider_user_id, starts_at, ends_at);

create table if not exists public.crm_bookings (
  id uuid primary key default gen_random_uuid(),
  reference_number text not null,
  customer_user_id uuid not null references auth.users(id) on delete restrict,
  provider_user_id uuid not null references auth.users(id) on delete restrict,
  enquiry_id uuid references public.service_enquiries(id) on delete restrict,
  quotation_id uuid references public.crm_quotations(id) on delete restrict,
  booking_type text not null,
  title text not null,
  description text,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  timezone text not null default 'UTC',
  status text not null default 'requested',
  customer_notes text,
  provider_notes text,
  idempotency_key text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint crm_bookings_reference_length check (char_length(reference_number) between 5 and 40),
  constraint crm_bookings_dates_valid check (ends_at > starts_at),
  constraint crm_bookings_timezone_length check (char_length(timezone) between 1 and 100),
  constraint crm_bookings_type_valid check (booking_type in (
    'consultation','site_visit','property_viewing','training','other'
  )),
  constraint crm_bookings_title_length check (char_length(title) between 1 and 200),
  constraint crm_bookings_description_length check (description is null or char_length(description) <= 5000),
  constraint crm_bookings_status_valid check (status in (
    'requested','confirmed','rescheduled','completed','cancelled','rejected'
  )),
  constraint crm_bookings_notes_length check (
    (customer_notes is null or char_length(customer_notes) <= 3000)
    and (provider_notes is null or char_length(provider_notes) <= 3000)
  )
);

create unique index if not exists idx_crm_bookings_reference
  on public.crm_bookings(reference_number);
create unique index if not exists idx_crm_bookings_idempotency
  on public.crm_bookings(customer_user_id, idempotency_key)
  where idempotency_key is not null;
create index if not exists idx_crm_bookings_provider_time
  on public.crm_bookings(provider_user_id, starts_at, ends_at, status);
create index if not exists idx_crm_bookings_customer
  on public.crm_bookings(customer_user_id, created_at desc);

create table if not exists public.crm_service_orders (
  id uuid primary key default gen_random_uuid(),
  reference_number text not null,
  customer_user_id uuid not null references auth.users(id) on delete restrict,
  provider_user_id uuid not null references auth.users(id) on delete restrict,
  enquiry_id uuid references public.service_enquiries(id) on delete restrict,
  quotation_id uuid references public.crm_quotations(id) on delete restrict,
  service_category text not null,
  description text not null,
  currency char(3) not null,
  agreed_total_minor bigint not null,
  scheduled_starts_at timestamptz,
  scheduled_ends_at timestamptz,
  timezone text not null default 'UTC',
  assigned_user_id uuid references auth.users(id) on delete set null,
  status text not null default 'awaiting_confirmation',
  idempotency_key text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint crm_service_orders_reference_length check (char_length(reference_number) between 5 and 40),
  constraint crm_service_orders_category_length check (char_length(service_category) between 1 and 64),
  constraint crm_service_orders_description_length check (char_length(description) between 1 and 5000),
  constraint crm_service_orders_currency_valid check (currency ~ '^[A-Z]{3}$'),
  constraint crm_service_orders_total_valid check (agreed_total_minor >= 0),
  constraint crm_service_orders_dates_valid check (
    scheduled_ends_at is null
    or scheduled_starts_at is null
    or scheduled_ends_at > scheduled_starts_at
  ),
  constraint crm_service_orders_status_valid check (status in (
    'awaiting_confirmation','confirmed','scheduled','in_progress',
    'awaiting_customer_approval','completed','cancelled','disputed'
  ))
);

create unique index if not exists idx_crm_service_orders_reference
  on public.crm_service_orders(reference_number);
create unique index if not exists idx_crm_service_orders_idempotency
  on public.crm_service_orders(customer_user_id, provider_user_id, idempotency_key)
  where idempotency_key is not null;
create unique index if not exists idx_crm_service_orders_quotation
  on public.crm_service_orders(quotation_id)
  where quotation_id is not null;
create index if not exists idx_crm_service_orders_customer
  on public.crm_service_orders(customer_user_id, status, created_at desc);
create index if not exists idx_crm_service_orders_provider
  on public.crm_service_orders(provider_user_id, status, created_at desc);

create table if not exists public.crm_service_order_events (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.crm_service_orders(id) on delete cascade,
  actor_user_id uuid references auth.users(id) on delete set null,
  event_type text not null,
  summary text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  constraint crm_service_order_events_type_length check (char_length(event_type) between 1 and 64),
  constraint crm_service_order_events_summary_length check (char_length(summary) between 1 and 1000),
  constraint crm_service_order_events_metadata_object check (jsonb_typeof(metadata) = 'object')
);

create index if not exists idx_crm_service_order_events_order
  on public.crm_service_order_events(order_id, created_at desc);

create table if not exists public.crm_service_order_documents (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.crm_service_orders(id) on delete cascade,
  uploaded_by uuid not null references auth.users(id) on delete restrict,
  title text not null,
  description text,
  storage_path text not null,
  mime_type text not null,
  size_bytes bigint not null,
  created_at timestamptz not null default now(),
  constraint crm_order_documents_title_length check (char_length(title) between 1 and 200),
  constraint crm_order_documents_description_length check (description is null or char_length(description) <= 3000),
  constraint crm_order_documents_size_valid check (size_bytes between 1 and 20971520)
);

create index if not exists idx_crm_order_documents_order
  on public.crm_service_order_documents(order_id, created_at desc);

create or replace function public.crm_booking_prepare_write()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_conflict boolean;
begin
  if auth.uid() is null then
    raise exception 'Authentication is required';
  end if;
  if tg_op = 'INSERT' then
    if new.customer_user_id is distinct from auth.uid() then
      raise exception 'Customer must be authenticated';
    end if;
    if new.reference_number is null then
      new.reference_number := 'BK-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 10);
    end if;
    new.status := 'requested';
  elsif new.customer_user_id is distinct from old.customer_user_id
    or new.provider_user_id is distinct from old.provider_user_id
    or new.reference_number is distinct from old.reference_number
    or new.created_at is distinct from old.created_at
    or new.idempotency_key is distinct from old.idempotency_key then
    raise exception 'Booking identity fields are immutable';
  end if;

  if auth.uid() is distinct from new.customer_user_id
    and auth.uid() is distinct from new.provider_user_id
    and not public.is_current_user_administrator() then
    raise exception 'Only the booking customer, provider, or administrator may manage this booking';
  end if;

  if new.status = 'confirmed' then
    select exists (
      select 1
      from public.crm_bookings b
      where b.id is distinct from new.id
        and b.provider_user_id = new.provider_user_id
        and b.status = 'confirmed'
        and tstzrange(b.starts_at, b.ends_at, '[)')
          && tstzrange(new.starts_at, new.ends_at, '[)')
    ) into v_conflict;
    if v_conflict then
      raise exception 'The provider already has a confirmed booking in this time range';
    end if;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

revoke all on function public.crm_booking_prepare_write() from public;

drop trigger if exists crm_bookings_prepare_write on public.crm_bookings;
create trigger crm_bookings_prepare_write
  before insert or update on public.crm_bookings
  for each row execute function public.crm_booking_prepare_write();

create or replace function public.crm_service_order_prepare_write()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_allowed boolean;
begin
  if auth.uid() is null then
    raise exception 'Authentication is required';
  end if;
  if tg_op = 'INSERT' then
    if new.provider_user_id is distinct from auth.uid()
      and not public.is_current_user_administrator() then
      raise exception 'Only the provider or administrator may create a service order';
    end if;
    new.status := 'awaiting_confirmation';
  elsif new.customer_user_id is distinct from old.customer_user_id
    or new.provider_user_id is distinct from old.provider_user_id
    or new.enquiry_id is distinct from old.enquiry_id
    or new.quotation_id is distinct from old.quotation_id
    or new.reference_number is distinct from old.reference_number
    or new.agreed_total_minor is distinct from old.agreed_total_minor
    or new.currency is distinct from old.currency
    or new.created_at is distinct from old.created_at
    or new.idempotency_key is distinct from old.idempotency_key then
    raise exception 'Service order identity and agreed terms are immutable';
  end if;
  if auth.uid() is distinct from new.customer_user_id
    and auth.uid() is distinct from new.provider_user_id
    and auth.uid() is distinct from new.assigned_user_id
    and not public.is_current_user_administrator() then
    raise exception 'Only authorized service order participants may update this order';
  end if;
  if tg_op = 'UPDATE' and new.status is distinct from old.status then
    v_allowed := (
      (old.status = 'awaiting_confirmation' and new.status in ('confirmed','cancelled'))
      or (old.status = 'confirmed' and new.status in ('scheduled','cancelled'))
      or (old.status = 'scheduled' and new.status in ('in_progress','cancelled'))
      or (old.status = 'in_progress' and new.status in ('awaiting_customer_approval','cancelled','disputed'))
      or (old.status = 'awaiting_customer_approval' and new.status in ('completed','disputed'))
      or (old.status = 'disputed' and new.status in ('completed','cancelled'))
    );
    if not v_allowed then
      raise exception 'Invalid service order status transition';
    end if;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

revoke all on function public.crm_service_order_prepare_write() from public;

drop trigger if exists crm_service_orders_prepare_write on public.crm_service_orders;
create trigger crm_service_orders_prepare_write
  before insert or update on public.crm_service_orders
  for each row execute function public.crm_service_order_prepare_write();

alter table public.crm_booking_availability enable row level security;
alter table public.crm_bookings enable row level security;
alter table public.crm_service_orders enable row level security;
alter table public.crm_service_order_events enable row level security;
alter table public.crm_service_order_documents enable row level security;

create policy "crm_availability_select_public"
  on public.crm_booking_availability for select to authenticated
  using (status = 'available');

create policy "crm_availability_write_provider"
  on public.crm_booking_availability for all to authenticated
  using (provider_user_id = auth.uid() or public.is_current_user_administrator())
  with check (provider_user_id = auth.uid() or public.is_current_user_administrator());

create policy "crm_bookings_select_participants"
  on public.crm_bookings for select to authenticated
  using (
    customer_user_id = auth.uid()
    or provider_user_id = auth.uid()
    or public.is_current_user_administrator()
  );

create policy "crm_bookings_insert_customer"
  on public.crm_bookings for insert to authenticated
  with check (customer_user_id = auth.uid());

create policy "crm_bookings_update_participants"
  on public.crm_bookings for update to authenticated
  using (
    customer_user_id = auth.uid()
    or provider_user_id = auth.uid()
    or public.is_current_user_administrator()
  )
  with check (
    customer_user_id = auth.uid()
    or provider_user_id = auth.uid()
    or public.is_current_user_administrator()
  );

create policy "crm_service_orders_select_participants"
  on public.crm_service_orders for select to authenticated
  using (
    customer_user_id = auth.uid()
    or provider_user_id = auth.uid()
    or assigned_user_id = auth.uid()
    or public.is_current_user_administrator()
  );

create policy "crm_service_orders_insert_provider"
  on public.crm_service_orders for insert to authenticated
  with check (
    provider_user_id = auth.uid()
    or public.is_current_user_administrator()
  );

create policy "crm_service_orders_update_participants"
  on public.crm_service_orders for update to authenticated
  using (
    customer_user_id = auth.uid()
    or provider_user_id = auth.uid()
    or assigned_user_id = auth.uid()
    or public.is_current_user_administrator()
  )
  with check (
    customer_user_id = auth.uid()
    or provider_user_id = auth.uid()
    or assigned_user_id = auth.uid()
    or public.is_current_user_administrator()
  );

create policy "crm_service_order_events_select_participants"
  on public.crm_service_order_events for select to authenticated
  using (
    exists (
      select 1
      from public.crm_service_orders o
      where o.id = crm_service_order_events.order_id
        and (
          o.customer_user_id = auth.uid()
          or o.provider_user_id = auth.uid()
          or o.assigned_user_id = auth.uid()
          or public.is_current_user_administrator()
        )
    )
  );

create policy "crm_service_order_events_insert_authorized"
  on public.crm_service_order_events for insert to authenticated
  with check (
    actor_user_id = auth.uid()
    and exists (
      select 1
      from public.crm_service_orders o
      where o.id = crm_service_order_events.order_id
        and (
          o.customer_user_id = auth.uid()
          or o.provider_user_id = auth.uid()
          or o.assigned_user_id = auth.uid()
          or public.is_current_user_administrator()
        )
    )
  );

create policy "crm_service_order_documents_select_participants"
  on public.crm_service_order_documents for select to authenticated
  using (
    exists (
      select 1
      from public.crm_service_orders o
      where o.id = crm_service_order_documents.order_id
        and (
          o.customer_user_id = auth.uid()
          or o.provider_user_id = auth.uid()
          or o.assigned_user_id = auth.uid()
          or public.is_current_user_administrator()
        )
    )
  );

create policy "crm_service_order_documents_insert_provider"
  on public.crm_service_order_documents for insert to authenticated
  with check (
    uploaded_by = auth.uid()
    and exists (
      select 1
      from public.crm_service_orders o
      where o.id = crm_service_order_documents.order_id
        and (
          o.provider_user_id = auth.uid()
          or o.assigned_user_id = auth.uid()
          or public.is_current_user_administrator()
        )
    )
  );

revoke all on table public.crm_booking_availability,
  public.crm_bookings,
  public.crm_service_orders,
  public.crm_service_order_events,
  public.crm_service_order_documents
  from public, anon;

grant select, insert, update, delete on table public.crm_booking_availability,
  public.crm_bookings to authenticated;
grant select, insert, update on table public.crm_service_orders to authenticated;
grant select, insert on table public.crm_service_order_events,
  public.crm_service_order_documents to authenticated;

drop policy if exists "crm_quotation_items_write_provider" on public.crm_quotation_items;
create policy "crm_quotation_items_write_provider"
  on public.crm_quotation_items for all to authenticated
  using (
    exists (
      select 1
      from public.crm_quotations q
      where q.id = crm_quotation_items.quotation_id
        and q.provider_user_id = auth.uid()
        and q.status in ('draft','sent','revised')
    )
  )
  with check (
    exists (
      select 1
      from public.crm_quotations q
      where q.id = crm_quotation_items.quotation_id
        and q.provider_user_id = auth.uid()
        and q.status in ('draft','sent','revised')
    )
  );

alter table public.notifications
  drop constraint if exists notifications_event_type_valid;
alter table public.notifications
  add constraint notifications_event_type_valid
  check (
    event_type is null
    or event_type in (
      'service_enquiry.created','service_enquiry.opened','service_enquiry.responded',
      'service_enquiry.converted','service_enquiry.closed','service_enquiry.cancelled',
      'crm_quotation.sent','crm_quotation.accepted','crm_quotation.rejected',
      'crm_quotation.revised','crm_quotation.revision_requested',
      'messaging.message.created',
      'crm_booking.requested','crm_booking.confirmed','crm_booking.rescheduled',
      'crm_booking.cancelled','crm_booking.rejected','crm_booking.completed',
      'crm_service_order.created','crm_service_order.status_changed'
    )
  );

create or replace function public.crm_booking_notify()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_recipient uuid;
  v_event_type text;
  v_title text;
  v_description text;
begin
  if tg_op = 'INSERT' then
    v_recipient := new.provider_user_id;
    v_event_type := 'crm_booking.requested';
    v_title := 'New booking request';
    v_description := 'A customer requested a booking.';
  elsif new.status is distinct from old.status then
    if new.status = 'confirmed' then
      v_recipient := new.customer_user_id;
      v_event_type := 'crm_booking.confirmed';
      v_title := 'Booking confirmed';
      v_description := 'Your booking was confirmed.';
    elsif new.status = 'rescheduled' then
      v_recipient := new.customer_user_id;
      v_event_type := 'crm_booking.rescheduled';
      v_title := 'Booking rescheduled';
      v_description := 'A booking was rescheduled.';
    elsif new.status = 'cancelled' then
      v_recipient := case when auth.uid() = new.customer_user_id then new.provider_user_id else new.customer_user_id end;
      v_event_type := 'crm_booking.cancelled';
      v_title := 'Booking cancelled';
      v_description := 'A booking was cancelled.';
    elsif new.status = 'rejected' then
      v_recipient := new.customer_user_id;
      v_event_type := 'crm_booking.rejected';
      v_title := 'Booking rejected';
      v_description := 'A booking was rejected.';
    elsif new.status = 'completed' then
      v_recipient := new.customer_user_id;
      v_event_type := 'crm_booking.completed';
      v_title := 'Booking completed';
      v_description := 'A booking was completed.';
    else
      return new;
    end if;
  else
    return new;
  end if;
  insert into public.notifications (
    user_id, category, event_type, title, description, href, related_entity_id
  ) values (
    v_recipient, 'project', v_event_type, v_title, v_description,
    '/dashboard', new.id
  )
  on conflict (user_id, related_entity_id, event_type)
    where related_entity_id is not null and event_type is not null
    do nothing;
  return new;
end;
$$;

revoke all on function public.crm_booking_notify() from public, anon;
drop trigger if exists crm_booking_notify_changes on public.crm_bookings;
create trigger crm_booking_notify_changes
  after insert or update on public.crm_bookings
  for each row execute function public.crm_booking_notify();

create or replace function public.crm_service_order_notify()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_recipient uuid;
  v_title text;
begin
  if tg_op = 'INSERT' then
    v_recipient := new.customer_user_id;
    v_title := 'Service order created';
  elsif new.status is distinct from old.status then
    v_recipient := case when auth.uid() = new.customer_user_id then new.provider_user_id else new.customer_user_id end;
    v_title := 'Service order status changed';
  else
    return new;
  end if;
  insert into public.notifications (
    user_id, category, event_type, title, description, href, related_entity_id
  ) values (
    v_recipient, 'project', 'crm_service_order.' ||
      case when tg_op = 'INSERT' then 'created' else 'status_changed' end,
    v_title,
    'View the latest service order status.',
    '/dashboard',
    new.id
  )
  on conflict (user_id, related_entity_id, event_type)
    where related_entity_id is not null and event_type is not null
    do nothing;
  return new;
end;
$$;

revoke all on function public.crm_service_order_notify() from public, anon;
drop trigger if exists crm_service_order_notify_changes on public.crm_service_orders;
create trigger crm_service_order_notify_changes
  after insert or update on public.crm_service_orders
  for each row execute function public.crm_service_order_notify();

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'service-order-documents',
  'service-order-documents',
  false,
  20971520,
  array[
    'application/pdf','application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'image/jpeg','image/png','image/webp','text/plain','application/zip'
  ]
)
on conflict (id) do update set
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create or replace function public.crm_order_document_object_readable(p_object_name text)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public, storage
as $$
  select exists (
    select 1
    from public.crm_service_orders o
    where o.id::text = (storage.foldername(p_object_name))[1]
      and (
        o.customer_user_id = auth.uid()
        or o.provider_user_id = auth.uid()
        or o.assigned_user_id = auth.uid()
        or public.is_current_user_administrator()
      )
  );
$$;

revoke all on function public.crm_order_document_object_readable(text) from public, anon;
grant execute on function public.crm_order_document_object_readable(text) to authenticated;

drop policy if exists "crm_order_documents_storage_insert" on storage.objects;
create policy "crm_order_documents_storage_insert"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'service-order-documents'
    and exists (
      select 1
      from public.crm_service_orders o
      where o.id::text = (storage.foldername(name))[1]
        and (
          o.provider_user_id = auth.uid()
          or o.assigned_user_id = auth.uid()
          or public.is_current_user_administrator()
        )
    )
  );

drop policy if exists "crm_order_documents_storage_select" on storage.objects;
create policy "crm_order_documents_storage_select"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'service-order-documents'
    and public.crm_order_document_object_readable(name)
  );
