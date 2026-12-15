create or replace function public.is_conversation_member(
  p_conversation_id uuid,
  p_user_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select p_user_id = auth.uid() and exists (
    select 1
    from public.conversation_members as member
    join public.conversations as conversation
      on conversation.id = member.conversation_id
    where member.conversation_id = p_conversation_id
      and member.user_id = auth.uid()
      and member.status = 'active'
      and (
        conversation.context_type is null
        or (
          conversation.context_type = 'project'
          and (
            exists (
              select 1
              from public.projects as project
              where project.id = conversation.context_id
                and project.owner_id = auth.uid()
            )
            or exists (
              select 1
              from public.project_members as project_member
              where project_member.project_id = conversation.context_id
                and project_member.user_id = auth.uid()
                and project_member.status = 'active'
            )
          )
        )
        or (
          conversation.context_type = 'enquiry'
          and exists (
            select 1
            from public.service_enquiries as enquiry
            where enquiry.id = conversation.context_id
              and auth.uid() in (
                enquiry.customer_user_id,
                enquiry.professional_user_id,
                enquiry.assigned_provider_user_id,
                enquiry.assigned_team_member_user_id
              )
          )
        )
      )
  );
$$;

create or replace function public.is_conversation_admin(
  p_conversation_id uuid,
  p_user_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select public.is_conversation_member(p_conversation_id, p_user_id)
    and exists (
      select 1
      from public.conversation_members as member
      where member.conversation_id = p_conversation_id
        and member.user_id = auth.uid()
        and member.status = 'active'
        and member.role in ('owner', 'admin')
    );
$$;

create or replace function public.enforce_context_conversation_membership()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_context_type text;
  v_context_id uuid;
begin
  select context_type, context_id
    into v_context_type, v_context_id
    from public.conversations
    where id = new.conversation_id;

  if not found then
    raise exception 'Conversation not found';
  end if;

  if v_context_type is null then
    return new;
  end if;

  if v_context_type = 'project' then
    if exists (
      select 1
      from public.projects as project
      where project.id = v_context_id
        and project.owner_id = new.user_id
    ) or exists (
      select 1
      from public.project_members as project_member
      where project_member.project_id = v_context_id
        and project_member.user_id = new.user_id
        and project_member.status = 'active'
    ) then
      return new;
    end if;
  elsif v_context_type = 'enquiry' then
    if exists (
      select 1
      from public.service_enquiries as enquiry
      where enquiry.id = v_context_id
        and new.user_id in (
          enquiry.customer_user_id,
          enquiry.professional_user_id,
          enquiry.assigned_provider_user_id,
          enquiry.assigned_team_member_user_id
        )
    ) then
      return new;
    end if;
  end if;

  raise exception 'Conversation member must be a participant in its linked context';
end;
$$;

revoke all on function public.enforce_context_conversation_membership()
  from public, anon, authenticated;

drop trigger if exists conversation_members_enforce_context
  on public.conversation_members;
create trigger conversation_members_enforce_context
  before insert on public.conversation_members
  for each row execute function public.enforce_context_conversation_membership();

create or replace function public.is_conversation_setup_creator(
  p_conversation_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select exists (
    select 1
    from public.conversations as conversation
    where conversation.id = p_conversation_id
      and conversation.created_by = auth.uid()
  )
  and not exists (
    select 1
    from public.conversation_members as member
    where member.conversation_id = p_conversation_id
  );
$$;

revoke all on function public.is_conversation_setup_creator(uuid)
  from public, anon;
grant execute on function public.is_conversation_setup_creator(uuid)
  to authenticated;

drop policy if exists "conversations_select_members" on public.conversations;
create policy "conversations_select_members"
  on public.conversations
  for select
  to authenticated
  using (
    public.is_conversation_member(id, auth.uid())
    or public.is_conversation_setup_creator(id)
  );

create or replace function public.messaging_mark_conversation_read(
  p_conversation_id uuid
)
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
  if not public.is_conversation_member(p_conversation_id, auth.uid()) then
    raise exception 'Conversation membership is required';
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

create or replace function public.messaging_unread_count(
  p_conversation_id uuid
)
returns bigint
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select count(*)
  from public.messages as message
  join public.conversation_members as member
    on member.conversation_id = message.conversation_id
   and member.user_id = auth.uid()
   and member.status = 'active'
  where message.conversation_id = p_conversation_id
    and message.deleted_at is null
    and message.sender_id is distinct from auth.uid()
    and message.created_at > member.last_read_at
    and public.is_conversation_member(p_conversation_id, auth.uid());
$$;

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
  if not public.is_conversation_member(p_conversation_id, auth.uid()) then
    raise exception 'Conversation membership is required';
  end if;
  if not exists (
    select 1
    from public.conversation_members as member
    join public.conversations as conversation
      on conversation.id = member.conversation_id
    where member.conversation_id = p_conversation_id
      and member.user_id = p_recipient_id
      and member.status = 'active'
      and (
        conversation.context_type is null
        or (
          conversation.context_type = 'project'
          and (
            exists (
              select 1 from public.projects as project
              where project.id = conversation.context_id
                and project.owner_id = p_recipient_id
            )
            or exists (
              select 1 from public.project_members as project_member
              where project_member.project_id = conversation.context_id
                and project_member.user_id = p_recipient_id
                and project_member.status = 'active'
            )
          )
        )
        or (
          conversation.context_type = 'enquiry'
          and exists (
            select 1 from public.service_enquiries as enquiry
            where enquiry.id = conversation.context_id
              and p_recipient_id in (
                enquiry.customer_user_id,
                enquiry.professional_user_id,
                enquiry.assigned_provider_user_id,
                enquiry.assigned_team_member_user_id
              )
          )
        )
      )
  ) then
    raise exception 'Notification recipient is not an active conversation participant';
  end if;
  if not exists (
    select 1 from public.messages as message
    where message.id = p_message_id
      and message.conversation_id = p_conversation_id
      and message.sender_id = auth.uid()
      and message.deleted_at is null
  ) then
    raise exception 'Notification must refer to the caller''s message';
  end if;

  select coalesce(np.in_app_enabled, true) and coalesce(np.message_enabled, true)
    into v_enabled
    from public.notification_preferences as np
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

create or replace function public.messaging_notify_conversation(
  p_conversation_id uuid,
  p_message_id uuid,
  p_title text,
  p_description text
)
returns integer
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_recipient_id uuid;
  v_notification_id uuid;
  v_notification_count integer := 0;
  v_enabled boolean;
begin
  if auth.uid() is null then
    raise exception 'Authentication is required';
  end if;
  if not public.is_conversation_member(p_conversation_id, auth.uid()) then
    raise exception 'Conversation membership is required';
  end if;
  if not exists (
    select 1 from public.messages as message
    where message.id = p_message_id
      and message.conversation_id = p_conversation_id
      and message.sender_id = auth.uid()
      and message.deleted_at is null
  ) then
    raise exception 'Notification must refer to the caller''s message';
  end if;

  for v_recipient_id in
    select member.user_id
    from public.conversation_members as member
    join public.conversations as conversation
      on conversation.id = member.conversation_id
    where member.conversation_id = p_conversation_id
      and member.user_id <> auth.uid()
      and member.status = 'active'
      and (
        conversation.context_type is null
        or (
          conversation.context_type = 'project'
          and (
            exists (
              select 1 from public.projects as project
              where project.id = conversation.context_id
                and project.owner_id = member.user_id
            )
            or exists (
              select 1 from public.project_members as project_member
              where project_member.project_id = conversation.context_id
                and project_member.user_id = member.user_id
                and project_member.status = 'active'
            )
          )
        )
        or (
          conversation.context_type = 'enquiry'
          and exists (
            select 1 from public.service_enquiries as enquiry
            where enquiry.id = conversation.context_id
              and member.user_id in (
                enquiry.customer_user_id,
                enquiry.professional_user_id,
                enquiry.assigned_provider_user_id,
                enquiry.assigned_team_member_user_id
              )
          )
        )
      )
  loop
    select coalesce(np.in_app_enabled, true) and coalesce(np.message_enabled, true)
      into v_enabled
      from public.notification_preferences as np
      where np.user_id = v_recipient_id;
    if v_enabled is distinct from false then
      insert into public.notifications (
        user_id, category, event_type, title, description, href, related_entity_id
      ) values (
        v_recipient_id,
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
      returning id into v_notification_id;
      if v_notification_id is not null then
        v_notification_count := v_notification_count + 1;
      end if;
      v_notification_id := null;
    end if;
  end loop;
  return v_notification_count;
end;
$$;

revoke all on function public.messaging_notify_conversation(uuid, uuid, text, text)
  from public, anon;
grant execute on function public.messaging_notify_conversation(uuid, uuid, text, text)
  to authenticated;
