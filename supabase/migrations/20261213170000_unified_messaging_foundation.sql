-- BuildCore Unified Messaging & Notifications foundation.
-- Additive migration only. It is not applied to a Supabase project.

alter table public.messages
  add column if not exists idempotency_key text;

create unique index if not exists idx_messages_sender_idempotency
  on public.messages(sender_id, conversation_id, idempotency_key)
  where idempotency_key is not null;

create table if not exists public.notification_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  in_app_enabled boolean not null default true,
  message_enabled boolean not null default true,
  enquiry_enabled boolean not null default true,
  project_enabled boolean not null default true,
  announcement_enabled boolean not null default true,
  document_enabled boolean not null default true,
  quotation_enabled boolean not null default true,
  admin_enabled boolean not null default true,
  updated_at timestamptz not null default now()
);

alter table public.notification_preferences enable row level security;

drop policy if exists "notification_preferences_select_own" on public.notification_preferences;
create policy "notification_preferences_select_own"
  on public.notification_preferences for select to authenticated
  using (user_id = auth.uid());

drop policy if exists "notification_preferences_insert_own" on public.notification_preferences;
create policy "notification_preferences_insert_own"
  on public.notification_preferences for insert to authenticated
  with check (user_id = auth.uid());

drop policy if exists "notification_preferences_update_own" on public.notification_preferences;
create policy "notification_preferences_update_own"
  on public.notification_preferences for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

revoke all on table public.notification_preferences from public, anon;
grant select, insert, update on table public.notification_preferences to authenticated;

create or replace function public.messaging_mark_conversation_read(p_conversation_id uuid)
returns timestamptz
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_now timestamptz := now();
begin
  if auth.uid() is null then
    raise exception 'Authentication is required';
  end if;
  update public.conversation_members
  set last_read_at = v_now
  where conversation_id = p_conversation_id
    and user_id = auth.uid()
    and status = 'active';
  if not found then
    raise exception 'Conversation membership is required';
  end if;
  return v_now;
end;
$$;

revoke all on function public.messaging_mark_conversation_read(uuid) from public, anon;
grant execute on function public.messaging_mark_conversation_read(uuid) to authenticated;

create or replace function public.messaging_unread_count(p_conversation_id uuid)
returns bigint
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select count(*)
  from public.messages m
  join public.conversation_members cm
    on cm.conversation_id = m.conversation_id
   and cm.user_id = auth.uid()
   and cm.status = 'active'
  where m.conversation_id = p_conversation_id
    and m.deleted_at is null
    and m.sender_id is distinct from auth.uid()
    and m.created_at > cm.last_read_at;
$$;

revoke all on function public.messaging_unread_count(uuid) from public, anon;
grant execute on function public.messaging_unread_count(uuid) to authenticated;

create or replace function public.messaging_prepare_message()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  if auth.uid() is null then
    raise exception 'Authentication is required';
  end if;
  if tg_op = 'INSERT' then
    if new.sender_id is distinct from auth.uid() then
      raise exception 'Sender must be authenticated';
    end if;
    if not public.is_conversation_member(new.conversation_id, auth.uid()) then
      raise exception 'Conversation membership is required';
    end if;
    if new.parent_message_id is not null then
      if not exists (
        select 1
        from public.messages parent
        where parent.id = new.parent_message_id
          and parent.conversation_id = new.conversation_id
          and parent.deleted_at is null
      ) then
        raise exception 'Reply target must belong to this conversation';
      end if;
    end if;
  elsif tg_op = 'UPDATE' then
    if new.sender_id is distinct from old.sender_id
      or new.conversation_id is distinct from old.conversation_id
      or new.created_at is distinct from old.created_at then
      raise exception 'Message identity fields are immutable';
    end if;
    if new.sender_id is distinct from auth.uid() then
      raise exception 'Only the message author may edit or remove a message';
    end if;
  end if;
  return new;
end;
$$;

revoke all on function public.messaging_prepare_message() from public;

drop trigger if exists messages_prepare_messaging_write on public.messages;
create trigger messages_prepare_messaging_write
  before insert or update on public.messages
  for each row execute function public.messaging_prepare_message();

create or replace function public.messaging_can_read_attachment(p_object_name text)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public, storage
as $$
  select public.is_conversation_member(
    nullif((storage.foldername(p_object_name))[1], '')::uuid,
    auth.uid()
  );
$$;

revoke all on function public.messaging_can_read_attachment(text) from public, anon;
grant execute on function public.messaging_can_read_attachment(text) to authenticated;

create or replace function public.messaging_notify(
  p_recipient_id uuid,
  p_conversation_id uuid,
  p_message_id uuid,
  p_title text,
  p_description text
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_id uuid;
  v_enabled boolean := true;
begin
  if auth.uid() is null then
    raise exception 'Authentication is required';
  end if;
  if not public.is_conversation_member(p_conversation_id, p_recipient_id) then
    raise exception 'Notification recipient is not a conversation member';
  end if;
  select coalesce(np.in_app_enabled, true) and coalesce(np.message_enabled, true)
    into v_enabled
    from public.notification_preferences np
    where np.user_id = p_recipient_id;
  if v_enabled is false then
    return null;
  end if;
  insert into public.notifications (
    user_id, category, event_type, title, description, href, related_entity_id
  ) values (
    p_recipient_id,
    'message',
    'messaging.message.created',
    left(p_title, 200),
    left(p_description, 1000),
    '/messages?conversation=' || p_conversation_id::text,
    p_message_id
  )
  on conflict (user_id, related_entity_id, event_type)
    where related_entity_id is not null and event_type is not null
    do nothing
  returning id into v_id;
  return v_id;
end;
$$;

revoke all on function public.messaging_notify(uuid, uuid, uuid, text, text) from public, anon;
grant execute on function public.messaging_notify(uuid, uuid, uuid, text, text) to authenticated;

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
      'messaging.message.created'
    )
  );

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'message-attachments',
  'message-attachments',
  false,
  20971520,
  array[
    'image/jpeg','image/png','image/webp',
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'text/plain','text/csv','application/zip'
  ]
)
on conflict (id) do update set
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "message_attachments_storage_insert" on storage.objects;
create policy "message_attachments_storage_insert"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'message-attachments'
    and public.is_conversation_member(
      nullif((storage.foldername(name))[1], '')::uuid,
      auth.uid()
    )
  );

drop policy if exists "message_attachments_storage_select" on storage.objects;
create policy "message_attachments_storage_select"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'message-attachments'
    and public.messaging_can_read_attachment(name)
  );

drop policy if exists "message_attachments_storage_delete" on storage.objects;
create policy "message_attachments_storage_delete"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'message-attachments'
    and public.messaging_can_read_attachment(name)
  );
