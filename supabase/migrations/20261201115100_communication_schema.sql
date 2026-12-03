-- =============================================================================
-- BUILDCORE SOLUTIONS — Communication Schema
-- =============================================================================
-- Purpose:
--   Initial database foundation for BuildCore communication:
--   conversations, memberships, messages, attachments, notifications.
--
-- Assumptions (verified against session context):
--   * Supabase is the database platform.
--   * Supabase Auth is the identity source of truth (auth.users).
--   * No prior communication tables exist.
--   * No custom "profiles" table exists yet; if it is added later, add
--     a one-line FK alter in a future migration rather than modifying
--     this file after it has been applied.
--
-- Security model:
--   * RLS enabled on every table.
--   * Membership checks enforced via RLS, not client.
--   * SECURITY DEFINER used ONLY for the is_conversation_member helper,
--     with a pinned search_path to prevent search_path injection.
--   * No service-role references. Service role is assumed to exist in
--     Supabase platform; this migration does not require or grant it.
--
-- Conventions:
--   * UUID primary keys using gen_random_uuid() (pgcrypto, enabled by default
--     in Supabase).
--   * TIMESTAMPTZ everywhere for timezone safety.
--   * created_at defaults to now(); updated_at maintained by trigger.
--   * Soft-delete for messages via deleted_at (retains audit trail).
--   * User references point at auth.users(id) with ON DELETE CASCADE so
--     that when a user is deleted from auth, their communication rows
--     are cleaned up. This is a deliberate choice; if regulatory
--     retention requires preservation, change to SET NULL and relax
--     the NOT NULL constraint on sender_id.
--
-- Non-goals (future migrations):
--   * Reactions, replies threading (parent_id column reserved), typing
--     presence, online presence, message search (tsvector), conversation
--     archiving, notification preferences, voice/video.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Extensions
-- -----------------------------------------------------------------------------
-- pgcrypto provides gen_random_uuid(). Enabled by default in Supabase but
-- included defensively for portability to a self-hosted Postgres instance.
create extension if not exists "pgcrypto";

-- -----------------------------------------------------------------------------
-- ENUMS
-- -----------------------------------------------------------------------------
-- Using enums rather than CHECK constraints for conversation_type and
-- message_type so the allowed values are versioned as a schema object
-- (easier to evolve and introspect). For notification.category we use
-- text with a CHECK constraint because categories are business-defined
-- and will expand across the eight BuildCore divisions; enums would
-- require a migration for every new category.

do $$
begin
  if not exists (select 1 from pg_type where typname = 'conversation_type') then
    create type conversation_type as enum ('direct', 'group');
  end if;
  if not exists (select 1 from pg_type where typname = 'member_role') then
    create type member_role as enum ('owner', 'admin', 'member');
  end if;
  if not exists (select 1 from pg_type where typname = 'member_status') then
    create type member_status as enum ('active', 'left', 'removed');
  end if;
  if not exists (select 1 from pg_type where typname = 'message_type') then
    create type message_type as enum ('text', 'attachment', 'system');
  end if;
  if not exists (select 1 from pg_type where typname = 'attachment_status') then
    create type attachment_status as enum ('pending', 'ready', 'failed', 'restricted');
  end if;
end
$$;

-- -----------------------------------------------------------------------------
-- Helper: updated_at trigger function
-- -----------------------------------------------------------------------------
-- Reusable across tables. Kept generic. Not SECURITY DEFINER — it only
-- mutates the row being updated and inherits the caller's permissions,
-- which is correct for a trigger.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- TABLE: conversations
-- -----------------------------------------------------------------------------
create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  type conversation_type not null default 'direct',
  title text,
  -- created_by is nullable so that system-generated conversations can
  -- exist without a human owner. When set, cascades on user deletion.
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Reserved for future linkage to a BuildCore project, property, or
  -- enquiry. Not foreign-keyed yet because those tables do not exist.
  context_type text,
  context_id uuid,
  -- Soft-archive. Conversation still readable, but hidden from default
  -- lists. Reserved for the "archiving" feature in the roadmap.
  archived_at timestamptz,
  constraint conversations_title_required_for_group
    check (type <> 'group' or title is not null)
);

create trigger conversations_set_updated_at
  before update on public.conversations
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- TABLE: conversation_members
-- -----------------------------------------------------------------------------
create table if not exists public.conversation_members (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role member_role not null default 'member',
  status member_status not null default 'active',
  joined_at timestamptz not null default now(),
  -- Denormalized "last time this user opened this conversation" — used
  -- to compute unread counts without a separate read_receipts table.
  -- This is a common, well-tested pattern that scales better than
  -- per-message receipts for the use case BuildCore has.
  last_read_at timestamptz not null default now(),
  constraint conversation_members_unique unique (conversation_id, user_id)
);

create index if not exists idx_conversation_members_user
  on public.conversation_members (user_id)
  where status = 'active';

create index if not exists idx_conversation_members_conversation
  on public.conversation_members (conversation_id)
  where status = 'active';

-- -----------------------------------------------------------------------------
-- TABLE: messages
-- -----------------------------------------------------------------------------
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade,
  content text not null default '',
  message_type message_type not null default 'text',
  -- Reserved for future replies. Self-referencing; null when not a reply.
  parent_message_id uuid references public.messages(id) on delete set null,
  created_at timestamptz not null default now(),
  edited_at timestamptz,
  -- Soft-delete. When set, message content should be replaced with a
  -- "This message was deleted" placeholder at the presentation layer.
  deleted_at timestamptz,
  -- Messages must have either text content or be of a non-text type.
  -- Enforced at application layer for now; a CHECK for attachment-only
  -- messages would require a join to message_attachments.
  constraint messages_content_length check (char_length(content) <= 10000)
);

create index if not exists idx_messages_conversation_created
  on public.messages (conversation_id, created_at desc)
  where deleted_at is null;

create index if not exists idx_messages_sender
  on public.messages (sender_id);

-- -----------------------------------------------------------------------------
-- TABLE: message_attachments
-- -----------------------------------------------------------------------------
create table if not exists public.message_attachments (
  id uuid primary key default gen_random_uuid(),
  message_id uuid not null references public.messages(id) on delete cascade,
  original_filename text not null,
  -- Path within the private Supabase Storage bucket, e.g.
  --   "message-attachments/{conversation_id}/{message_id}/{uuid}.pdf"
  -- Never store a public URL here. Access is via signed URLs generated
  -- server-side after RLS checks.
  storage_path text not null,
  mime_type text not null,
  size_bytes bigint not null check (size_bytes >= 0),
  status attachment_status not null default 'pending',
  created_at timestamptz not null default now()
);

create index if not exists idx_message_attachments_message
  on public.message_attachments (message_id);

-- -----------------------------------------------------------------------------
-- TABLE: notifications
-- -----------------------------------------------------------------------------
-- Canonical notification shape. Reconciled with the three models found
-- during audit by absorbing the superset of their fields:
--   * category (text, not enum — expands across 8 divisions)
--   * title, description (message)
--   * href / related_entity_id (from NotificationPanel model)
--   * read_at (superset of "read: boolean")
-- The dashboard-only fields (grouping, pagination) are presentation
-- concerns and do not belong in the schema.
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  category text not null,
  title text not null,
  description text,
  href text,
  related_entity_id uuid,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_notifications_user_unread
  on public.notifications (user_id, created_at desc)
  where read_at is null;

create index if not exists idx_notifications_user_history
  on public.notifications (user_id, created_at desc);

-- -----------------------------------------------------------------------------
-- HELPER: is_conversation_member
-- -----------------------------------------------------------------------------
-- Central authorization predicate. Every RLS policy on messages and
-- attachments calls this. Marked STABLE (not IMMUTABLE) because it
-- queries the DB. Marked SECURITY DEFINER so RLS policies can call it
-- without recursive RLS on conversation_members. search_path is pinned
-- to prevent injection — this is a hard security requirement.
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
  select exists (
    select 1
    from public.conversation_members
    where conversation_id = p_conversation_id
      and user_id = auth.uid()
      and p_user_id = auth.uid()
      and status = 'active'
  );
$$;

revoke all on function public.is_conversation_member(uuid, uuid) from public;
grant execute on function public.is_conversation_member(uuid, uuid) to authenticated;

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
  select p_user_id = auth.uid() and exists (
    select 1
    from public.conversation_members
    where conversation_id = p_conversation_id
      and user_id = auth.uid()
      and status = 'active'
      and role in ('owner', 'admin')
  );
$$;

revoke all on function public.is_conversation_admin(uuid, uuid) from public;
grant execute on function public.is_conversation_admin(uuid, uuid) to authenticated;

create or replace function public.can_manage_conversation_member(
  p_conversation_id uuid,
  p_target_user_id uuid,
  p_target_role public.member_role
)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select exists (
    select 1
    from public.conversation_members as actor
    where actor.conversation_id = p_conversation_id
      and actor.user_id = auth.uid()
      and actor.status = 'active'
      and actor.role in ('owner', 'admin')
      and (
        p_target_user_id <> auth.uid()
        or p_target_role = actor.role
      )
  );
$$;

revoke all on function public.can_manage_conversation_member(
  uuid, uuid, public.member_role
) from public;
grant execute on function public.can_manage_conversation_member(
  uuid, uuid, public.member_role
) to authenticated;

create or replace function public.enforce_conversation_member_identity()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $$
begin
  if new.id is distinct from old.id
     or new.conversation_id is distinct from old.conversation_id
     or new.user_id is distinct from old.user_id
     or new.joined_at is distinct from old.joined_at then
    raise exception 'Conversation membership identity fields are immutable';
  end if;
  return new;
end;
$$;

revoke all on function public.enforce_conversation_member_identity() from public;

create trigger conversation_members_enforce_identity
  before update on public.conversation_members
  for each row execute function public.enforce_conversation_member_identity();

-- -----------------------------------------------------------------------------
-- ROW LEVEL SECURITY
-- -----------------------------------------------------------------------------

alter table public.conversations enable row level security;
alter table public.conversation_members enable row level security;
alter table public.messages enable row level security;
alter table public.message_attachments enable row level security;
alter table public.notifications enable row level security;

-- ---- conversations ----
-- Readable by members only.
create policy "conversations_select_members"
  on public.conversations
  for select
  to authenticated
  using (
    created_by = auth.uid()
    or public.is_conversation_member(id, auth.uid())
  );

-- Created by any authenticated user; creator is recorded by the app.
-- The creator must also insert themselves as a member (enforced by a
-- separate policy on conversation_members, not by this one).
create policy "conversations_insert_authenticated"
  on public.conversations
  for insert
  to authenticated
  with check (created_by = auth.uid());

-- Only owners/admins can update conversation-level fields.
create policy "conversations_update_owner_admin"
  on public.conversations
  for update
  to authenticated
  using (public.is_conversation_admin(id, auth.uid()))
  with check (public.is_conversation_admin(id, auth.uid()));

-- ---- conversation_members ----
-- A user can always see their own membership. Owners/admins can see all
-- memberships in their conversation.
create policy "members_select_self_or_admin"
  on public.conversation_members
  for select
  to authenticated
  using (
    user_id = auth.uid()
    or public.is_conversation_admin(conversation_id, auth.uid())
  );

-- The creator adds themselves as owner and may add other participants as
-- ordinary members. Clients cannot self-join an existing conversation or
-- grant owner/admin membership to another user.
create policy "members_insert_self_as_creator_or_direct"
  on public.conversation_members
  for insert
  to authenticated
  with check (
    -- Case A: user is adding themselves as the creator of a new group
    (
      user_id = auth.uid()
      and role = 'owner'
      and status = 'active'
      and exists (
        select 1 from public.conversations c
        where c.id = conversation_id
          and c.created_by = auth.uid()
      )
    )
    -- Case B: user is the creator adding other members to their group
    or (
      user_id <> auth.uid()
      and role = 'member'
      and status = 'active'
      and exists (
        select 1 from public.conversations c
        where c.id = conversation_id
          and c.created_by = auth.uid()
      )
    )
  );

-- Only owners/admins can change role/status of other members, and no one
-- can elevate themselves.
create policy "members_update_owner_admin"
  on public.conversation_members
  for update
  to authenticated
  using (public.is_conversation_admin(conversation_id, auth.uid()))
  with check (
    public.can_manage_conversation_member(conversation_id, user_id, role)
  );

-- A user can leave their own membership.
create policy "members_delete_self"
  on public.conversation_members
  for delete
  to authenticated
  using (user_id = auth.uid());

-- ---- messages ----
create policy "messages_select_members"
  on public.messages
  for select
  to authenticated
  using (public.is_conversation_member(conversation_id, auth.uid()));

create policy "messages_insert_members_as_self"
  on public.messages
  for insert
  to authenticated
  with check (
    sender_id = auth.uid()
    and public.is_conversation_member(conversation_id, auth.uid())
  );

-- Only the sender can edit their own message, and only content/edited_at.
-- A trigger enforces that sender_id, conversation_id, and created_at are
-- immutable after insertion (see below).
create policy "messages_update_own"
  on public.messages
  for update
  to authenticated
  using (sender_id = auth.uid())
  with check (sender_id = auth.uid());

-- Soft-delete only. Hard delete is reserved for admin/server-role ops.
create policy "messages_soft_delete_own"
  on public.messages
  for update
  to authenticated
  using (sender_id = auth.uid())
  with check (deleted_at is not null);

-- ---- message_attachments ----
create policy "attachments_select_members"
  on public.message_attachments
  for select
  to authenticated
  using (
    exists (
      select 1 from public.messages m
      where m.id = message_attachments.message_id
        and public.is_conversation_member(m.conversation_id, auth.uid())
    )
  );

create policy "attachments_insert_own_message"
  on public.message_attachments
  for insert
  to authenticated
  with check (
    exists (
      select 1 from public.messages m
      where m.id = message_attachments.message_id
        and m.sender_id = auth.uid()
        and public.is_conversation_member(m.conversation_id, auth.uid())
    )
  );

create policy "attachments_delete_own_message"
  on public.message_attachments
  for delete
  to authenticated
  using (
    exists (
      select 1 from public.messages m
      where m.id = message_attachments.message_id
        and m.sender_id = auth.uid()
    )
  );

-- ---- notifications ----
-- Users can only see their own notifications. No exception.
create policy "notifications_select_own"
  on public.notifications
  for select
  to authenticated
  using (user_id = auth.uid());

-- Users can mark their own notifications read. Cannot set for others.
create policy "notifications_update_own"
  on public.notifications
  for update
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- Notifications are created by server-side privileged operations only
-- (payment webhooks, message sends, admin actions). No client INSERT.
-- The absence of an insert policy means no client can insert.

-- -----------------------------------------------------------------------------
-- IMMUTABILITY TRIGGER: messages
-- -----------------------------------------------------------------------------
-- Prevents a sender from rewriting conversation_id, sender_id, or
-- created_at after insertion. Only content, edited_at, and deleted_at
-- are mutable.
create or replace function public.enforce_message_immutable_fields()
returns trigger
language plpgsql
as $$
begin
  if new.conversation_id is distinct from old.conversation_id then
    raise exception 'conversation_id is immutable';
  end if;
  if new.sender_id is distinct from old.sender_id then
    raise exception 'sender_id is immutable';
  end if;
  if new.created_at is distinct from old.created_at then
    raise exception 'created_at is immutable';
  end if;
  -- When content changes, set edited_at automatically.
  if new.content is distinct from old.content and new.edited_at is null then
    new.edited_at := now();
  end if;
  return new;
end;
$$;

create trigger messages_enforce_immutable
  before update on public.messages
  for each row execute function public.enforce_message_immutable_fields();