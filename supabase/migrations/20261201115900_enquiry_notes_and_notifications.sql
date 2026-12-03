-- Append-only private notes and transactional service-enquiry notifications.

alter table public.notifications
  add column if not exists event_type text;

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
      'service_enquiry.cancelled'
    )
  );

create unique index if not exists idx_notifications_event_once
  on public.notifications (user_id, related_entity_id, event_type)
  where related_entity_id is not null and event_type is not null;

create table if not exists public.service_enquiry_notes (
  id uuid primary key default gen_random_uuid(),
  enquiry_id uuid not null
    references public.service_enquiries(id) on delete cascade,
  note_type text not null,
  author_user_id uuid not null
    references auth.users(id) on delete restrict,
  content text not null,
  created_at timestamptz not null default now(),
  constraint service_enquiry_notes_type_valid
    check (note_type in ('professional', 'internal')),
  constraint service_enquiry_notes_content_length
    check (char_length(content) between 1 and 2000)
);

create index if not exists idx_service_enquiry_notes_enquiry_created
  on public.service_enquiry_notes (enquiry_id, created_at desc);

alter table public.service_enquiry_notes enable row level security;

create policy "service_enquiry_notes_select_authorized"
  on public.service_enquiry_notes
  for select
  to authenticated
  using (
    (
      note_type = 'professional'
      and (
        public.is_current_user_administrator()
        or exists (
          select 1
          from public.service_enquiries as enquiry
          where enquiry.id = service_enquiry_notes.enquiry_id
            and enquiry.professional_user_id = auth.uid()
        )
      )
    )
    or (
      note_type = 'internal'
      and public.is_current_user_administrator()
    )
  );

create policy "service_enquiry_notes_insert_authorized"
  on public.service_enquiry_notes
  for insert
  to authenticated
  with check (
    author_user_id = auth.uid()
    and (
      (
        note_type = 'professional'
        and (
          public.is_current_user_administrator()
          or exists (
            select 1
            from public.service_enquiries as enquiry
            where enquiry.id = service_enquiry_notes.enquiry_id
              and enquiry.professional_user_id = auth.uid()
          )
        )
      )
      or (
        note_type = 'internal'
        and public.is_current_user_administrator()
      )
    )
  );

revoke all on table public.service_enquiry_notes
  from public, anon, authenticated;
grant select on table public.service_enquiry_notes to authenticated;
grant insert (enquiry_id, note_type, author_user_id, content)
  on table public.service_enquiry_notes to authenticated;

create or replace function public.service_enquiries_create_notifications()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_event_type text;
  v_recipient uuid;
  v_title text;
  v_description text;
  v_href text;
begin
  if tg_op = 'INSERT' then
    insert into public.notifications (
      user_id, category, event_type, title, description, href, related_entity_id
    )
    values
      (
        new.professional_user_id,
        'enquiry',
        'service_enquiry.created',
        'New service enquiry',
        'A customer has sent you a service enquiry.',
        '/dashboard?enquiryId=' || new.id::text || '&enquiryRole=professional#enquiries',
        new.id
      ),
      (
        new.customer_user_id,
        'enquiry',
        'service_enquiry.created',
        'Enquiry submitted',
        'Your service enquiry was sent successfully.',
        '/dashboard?enquiryId=' || new.id::text || '&enquiryRole=customer#customer-enquiries',
        new.id
      )
    on conflict (user_id, related_entity_id, event_type)
      where related_entity_id is not null and event_type is not null
      do nothing;

    return new;
  end if;

  if new.status is not distinct from old.status then
    return new;
  end if;

  case new.status
    when 'open' then
      v_event_type := 'service_enquiry.opened';
      v_recipient := new.customer_user_id;
      v_title := 'Your enquiry has been opened';
      v_description := 'The professional has opened your service enquiry.';
      v_href := '/dashboard?enquiryId=' || new.id::text || '&enquiryRole=customer#customer-enquiries';
    when 'responded' then
      v_event_type := 'service_enquiry.responded';
      v_recipient := new.customer_user_id;
      v_title := 'You have a response';
      v_description := 'The professional has responded to your service enquiry.';
      v_href := '/dashboard?enquiryId=' || new.id::text || '&enquiryRole=customer#customer-enquiries';
    when 'converted' then
      v_event_type := 'service_enquiry.converted';
      v_recipient := new.customer_user_id;
      v_title := 'Enquiry moved to quotation';
      v_description := 'Your service enquiry has moved to the quotation stage.';
      v_href := '/dashboard?enquiryId=' || new.id::text || '&enquiryRole=customer#customer-enquiries';
    when 'closed' then
      v_event_type := 'service_enquiry.closed';
      v_recipient := new.customer_user_id;
      v_title := 'Enquiry closed';
      v_description := 'Your service enquiry has been closed.';
      v_href := '/dashboard?enquiryId=' || new.id::text || '&enquiryRole=customer#customer-enquiries';
    when 'cancelled' then
      v_event_type := 'service_enquiry.cancelled';
      v_recipient := new.professional_user_id;
      v_title := 'Enquiry cancelled';
      v_description := 'The customer cancelled their service enquiry.';
      v_href := '/dashboard?enquiryId=' || new.id::text || '&enquiryRole=professional#enquiries';
    else
      return new;
  end case;

  insert into public.notifications (
    user_id, category, event_type, title, description, href, related_entity_id
  )
  values (
    v_recipient, 'enquiry', v_event_type, v_title, v_description, v_href, new.id
  )
  on conflict (user_id, related_entity_id, event_type)
    where related_entity_id is not null and event_type is not null
    do nothing;

  return new;
end;
$$;

revoke all on function public.service_enquiries_create_notifications()
  from public, anon, authenticated;

drop trigger if exists service_enquiries_notify_insert
  on public.service_enquiries;
create trigger service_enquiries_notify_insert
  after insert on public.service_enquiries
  for each row execute function public.service_enquiries_create_notifications();

drop trigger if exists service_enquiries_notify_status
  on public.service_enquiries;
create trigger service_enquiries_notify_status
  after update of status on public.service_enquiries
  for each row execute function public.service_enquiries_create_notifications();
