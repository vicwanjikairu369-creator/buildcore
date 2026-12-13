-- BuildCore ProjectOS Phase C: collaboration and document management.
-- Additive migration only. Not applied to any Supabase project.

create table if not exists public.project_announcements (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  body text not null,
  pinned boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint project_announcements_title_length check (char_length(title) between 1 and 200),
  constraint project_announcements_body_length check (char_length(body) between 1 and 10000)
);

create index if not exists idx_project_announcements_project_created
  on public.project_announcements(project_id, created_at desc)
  where deleted_at is null;

create table if not exists public.project_documents (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  uploaded_by uuid not null references auth.users(id) on delete restrict,
  title text not null,
  description text,
  category text not null default 'other',
  folder text,
  original_filename text not null,
  storage_path text not null,
  mime_type text not null,
  size_bytes bigint not null,
  current_version integer not null default 1,
  status text not null default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint project_documents_title_length check (char_length(title) between 1 and 200),
  constraint project_documents_description_length check (description is null or char_length(description) <= 3000),
  constraint project_documents_category_valid check (category in ('plan', 'drawing', 'contract', 'report', 'permit', 'photo', 'other')),
  constraint project_documents_folder_length check (folder is null or char_length(folder) <= 200),
  constraint project_documents_filename_length check (char_length(original_filename) between 1 and 255),
  constraint project_documents_size_valid check (size_bytes between 0 and 20971520),
  constraint project_documents_version_valid check (current_version >= 1),
  constraint project_documents_status_valid check (status in ('active', 'archived'))
);

create index if not exists idx_project_documents_project_created
  on public.project_documents(project_id, created_at desc)
  where deleted_at is null;
create index if not exists idx_project_documents_project_category
  on public.project_documents(project_id, category)
  where deleted_at is null;
create index if not exists idx_project_documents_project_folder
  on public.project_documents(project_id, folder)
  where deleted_at is null;

create table if not exists public.project_document_versions (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references public.project_documents(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  uploaded_by uuid not null references auth.users(id) on delete restrict,
  version integer not null,
  original_filename text not null,
  storage_path text not null,
  mime_type text not null,
  size_bytes bigint not null,
  description text,
  created_at timestamptz not null default now(),
  constraint project_document_versions_positive check (version >= 1),
  constraint project_document_versions_size_valid check (size_bytes between 0 and 20971520),
  constraint project_document_versions_unique unique(document_id, version)
);

create index if not exists idx_project_document_versions_document
  on public.project_document_versions(document_id, version desc);

create or replace function public.projectos_participant(p_project_id uuid)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select
    public.is_current_user_administrator()
    or exists (
      select 1
      from public.projects p
      where p.id = p_project_id
        and (
          p.owner_id = auth.uid()
          or exists (
            select 1
            from public.project_members m
            where m.project_id = p.id
              and m.user_id = auth.uid()
              and m.status = 'active'
          )
        )
    );
$$;

revoke all on function public.projectos_participant(uuid) from public, anon;
grant execute on function public.projectos_participant(uuid) to authenticated;

create or replace function public.projectos_manage_documents(p_project_id uuid)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select
    public.is_current_user_administrator()
    or exists (
      select 1
      from public.projects p
      where p.id = p_project_id
        and (
          p.owner_id = auth.uid()
          or exists (
            select 1
            from public.project_members m
            where m.project_id = p.id
              and m.user_id = auth.uid()
              and m.status = 'active'
          )
        )
    );
$$;

revoke all on function public.projectos_manage_documents(uuid) from public, anon;
grant execute on function public.projectos_manage_documents(uuid) to authenticated;

create or replace function public.projectos_prepare_conversation()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  if auth.uid() is null then
    raise exception 'Authentication is required';
  end if;
  if new.created_by is distinct from auth.uid() then
    raise exception 'Conversation creator must be authenticated';
  end if;
  if new.context_type = 'project' then
    if new.context_id is null or not public.projectos_participant(new.context_id) then
      raise exception 'Project membership is required';
    end if;
  elsif new.context_type = 'project-task' then
    if new.context_id is null or not exists (
      select 1
      from public.project_tasks t
      where t.id = new.context_id
        and public.projectos_participant(t.project_id)
    ) then
      raise exception 'Task project membership is required';
    end if;
  end if;
  return new;
end;
$$;

revoke all on function public.projectos_prepare_conversation() from public;

drop trigger if exists conversations_prepare_project_context on public.conversations;
create trigger conversations_prepare_project_context
  before insert or update on public.conversations
  for each row execute function public.projectos_prepare_conversation();

create or replace function public.projectos_prepare_announcement()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  if auth.uid() is null then
    raise exception 'Authentication is required';
  end if;
  if tg_op = 'INSERT' and new.author_id is distinct from auth.uid() then
    raise exception 'Announcement author must be authenticated';
  end if;
  if tg_op = 'UPDATE' and new.author_id is distinct from old.author_id then
    raise exception 'Announcement author is immutable';
  end if;
  if not public.projectos_participant(new.project_id) then
    raise exception 'Project membership is required';
  end if;
  new.updated_at := now();
  return new;
end;
$$;

revoke all on function public.projectos_prepare_announcement() from public;

drop trigger if exists project_announcements_prepare_write on public.project_announcements;
create trigger project_announcements_prepare_write
  before insert or update on public.project_announcements
  for each row execute function public.projectos_prepare_announcement();

create or replace function public.projectos_prepare_document()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  if auth.uid() is null then
    raise exception 'Authentication is required';
  end if;
  if tg_op = 'INSERT' and new.uploaded_by is distinct from auth.uid() then
    raise exception 'Document owner must be authenticated';
  end if;
  if tg_op = 'UPDATE'
    and (new.project_id is distinct from old.project_id
      or new.uploaded_by is distinct from old.uploaded_by
      or new.storage_path is distinct from old.storage_path) then
    raise exception 'Document identity fields are immutable';
  end if;
  if not public.projectos_manage_documents(new.project_id) then
    raise exception 'Only active project participants may manage documents';
  end if;
  new.updated_at := now();
  return new;
end;
$$;

revoke all on function public.projectos_prepare_document() from public;

drop trigger if exists project_documents_prepare_write on public.project_documents;
create trigger project_documents_prepare_write
  before insert or update on public.project_documents
  for each row execute function public.projectos_prepare_document();

alter table public.project_announcements enable row level security;
alter table public.project_documents enable row level security;
alter table public.project_document_versions enable row level security;

create policy "project_announcements_select_participant" on public.project_announcements
  for select to authenticated
  using (deleted_at is null and public.projectos_participant(project_id));

create policy "project_announcements_insert_participant" on public.project_announcements
  for insert to authenticated
  with check (
    author_id = auth.uid()
    and public.projectos_participant(project_id)
  );

create policy "project_announcements_update_author_or_admin" on public.project_announcements
  for update to authenticated
  using (
    public.is_current_user_administrator()
    or (author_id = auth.uid() and public.projectos_participant(project_id))
  )
  with check (
    public.is_current_user_administrator()
    or (author_id = auth.uid() and public.projectos_participant(project_id))
  );

create policy "project_documents_select_participant" on public.project_documents
  for select to authenticated
  using (deleted_at is null and public.projectos_participant(project_id));

create policy "project_documents_write_participant" on public.project_documents
  for all to authenticated
  using (public.projectos_manage_documents(project_id))
  with check (public.projectos_manage_documents(project_id));

create policy "project_document_versions_select_participant" on public.project_document_versions
  for select to authenticated
  using (public.projectos_participant(project_id));

create policy "project_document_versions_write_participant" on public.project_document_versions
  for insert to authenticated
  with check (
    uploaded_by = auth.uid()
    and public.projectos_manage_documents(project_id)
  );

-- Reuse the existing notifications table. This security-definer RPC lets
-- trusted application routes insert only validated in-app notifications.
create or replace function public.projectos_notify(
  p_recipient_id uuid,
  p_project_id uuid,
  p_category text,
  p_title text,
  p_description text,
  p_href text,
  p_related_entity_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Authentication is required';
  end if;
  if not public.projectos_participant(p_project_id) then
    raise exception 'Project membership is required';
  end if;
  if not (
    exists (
      select 1
      from public.projects p
      where p.id = p_project_id
        and p.owner_id = p_recipient_id
    )
    or exists (
      select 1
      from public.project_members m
      where m.project_id = p_project_id
        and m.user_id = p_recipient_id
        and m.status = 'active'
    )
  ) then
    raise exception 'Notification recipient is not a project participant';
  end if;
  if p_category not in ('project','message','announcement','account','system') then
    raise exception 'Invalid notification category';
  end if;

  insert into public.notifications (
    user_id, category, title, description, href, related_entity_id
  ) values (
    p_recipient_id,
    p_category,
    left(p_title, 200),
    left(p_description, 1000),
    p_href,
    p_related_entity_id
  )
  returning id into v_id;
  return v_id;
end;
$$;

revoke all on function public.projectos_notify(uuid, uuid, text, text, text, text, uuid)
  from public, anon;
grant execute on function public.projectos_notify(uuid, uuid, text, text, text, text, uuid)
  to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'project-documents',
  'project-documents',
  false,
  20971520,
  array[
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'image/jpeg',
    'image/png',
    'image/webp',
    'text/plain',
    'text/csv',
    'application/zip'
  ]
)
on conflict (id) do update set
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create or replace function public.projectos_can_read_document_object(p_object_name text)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public, storage
as $$
  select public.projectos_participant(
    nullif((storage.foldername(p_object_name))[1], '')::uuid
  );
$$;

revoke all on function public.projectos_can_read_document_object(text)
  from public, anon;
grant execute on function public.projectos_can_read_document_object(text)
  to authenticated;

drop policy if exists "project_documents_storage_insert" on storage.objects;
create policy "project_documents_storage_insert"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'project-documents'
    and public.projectos_manage_documents(
      nullif((storage.foldername(name))[1], '')::uuid
    )
  );

drop policy if exists "project_documents_storage_select" on storage.objects;
create policy "project_documents_storage_select"
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'project-documents'
    and public.projectos_can_read_document_object(name)
  );

drop policy if exists "project_documents_storage_update" on storage.objects;
create policy "project_documents_storage_update"
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'project-documents'
    and public.projectos_manage_documents(
      nullif((storage.foldername(name))[1], '')::uuid
    )
  )
  with check (
    bucket_id = 'project-documents'
    and public.projectos_manage_documents(
      nullif((storage.foldername(name))[1], '')::uuid
    )
  );

drop policy if exists "project_documents_storage_delete" on storage.objects;
create policy "project_documents_storage_delete"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'project-documents'
    and public.projectos_manage_documents(
      nullif((storage.foldername(name))[1], '')::uuid
    )
  );

revoke all on table public.project_announcements,
  public.project_documents,
  public.project_document_versions
  from public, anon;

grant select, insert, update on table public.project_announcements to authenticated;
grant select, insert, update, delete on table public.project_documents to authenticated;
grant select, insert on table public.project_document_versions to authenticated;
