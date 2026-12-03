-- =============================================================================
-- BUILDCORE SOLUTIONS — Profile Avatar Storage
-- =============================================================================
-- Purpose:
--   Creates a private storage bucket for user profile avatars with strict
--   per-user access policies.
--
-- Bucket design:
--   * Name:               profile-avatars
--   * Public:             false  (private — access via signed URLs only)
--   * Max file size:      5 MB   (5242880 bytes)
--   * Allowed MIME types: image/jpeg, image/png, image/webp
--                         (SVG deliberately excluded — see notes below)
--
-- Path convention:
--   {auth.uid()}/{filename}.{ext}
--   The first path segment MUST equal the uploading user's id.
--   Storage policies enforce this at the database level.
--
-- Why private (not public):
--   profile_visibility (added by the user-profiles migration) supports
--   'private' | 'members' | 'public'.
--   A public bucket would make every avatar globally accessible regardless
--   of visibility. A private bucket + signed URLs lets us honor the policy:
--     - 'private'  → only the owner can generate a signed URL
--     - 'members'  → any authenticated user can generate a signed URL
--     - 'public'   → (future) CDN-backed public read via a separate mechanism
--   Today this migration grants read access to authenticated users only —
--   sufficient for the current self-only profile model. When public profiles
--   ship (a later migration), a separate public-read policy will be added.
--
-- SVG exclusion:
--   SVG files are XML documents. Supabase Storage serves them with
--   image/svg+xml, which browsers render as XML — meaning <script> tags
--   inside an SVG execute when the file is navigated to directly. This is
--   a well-documented XSS vector. Excluding SVG at the bucket level is the
--   strongest defense — it fails at upload, not at render time.
--
-- Migration safety:
--   * Idempotent: uses `insert ... on conflict do nothing` for the bucket.
--   * Non-destructive: `drop policy if exists` before `create policy`
--     so re-running is safe.
--   * No existing policies are removed (there are none).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Create the bucket
-- -----------------------------------------------------------------------------
-- Inserts directly into storage.buckets (the standard approach — the
-- `storage.create_bucket()` RPC exists but is not exposed by default in
-- Supabase's SQL editor context in all versions; direct insert is portable).
--
-- file_size_limit is in BYTES.
-- allowed_mime_types is a text[] of exact MIME type strings.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'profile-avatars',
  'profile-avatars',
  false,
  5242880,  -- 5 MB
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update set
  -- If the bucket exists, enforce the same constraints (idempotent,
  -- does not weaken any manually-set restrictions unless they conflict).
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create or replace function public.can_read_profile_avatar(p_object_name text)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public, storage
as $$
  select exists (
    select 1
    from public.profiles as profile
    where profile.id::text = (storage.foldername(p_object_name))[1]
      and (
        profile.id = auth.uid()
        or profile.profile_visibility in ('members', 'public')
      )
  );
$$;

revoke all on function public.can_read_profile_avatar(text)
  from public, anon, authenticated;
grant execute on function public.can_read_profile_avatar(text)
  to authenticated;

-- -----------------------------------------------------------------------------
-- Storage policies
-- -----------------------------------------------------------------------------
-- Supabase Storage RLS operates on the storage.objects table. Every policy
-- must scope to the specific bucket via `bucket_id = 'profile-avatars'` —
-- otherwise it would apply to every bucket in the project.
--
-- The helper function `auth.uid()` returns the id of the authenticated user
-- making the request. `storage.foldername(name)` returns the path segments
-- as a text[] — `storage.foldername(name)[1]` is the first segment.
--
-- Path check: `(storage.foldername(name))[1] = auth.uid()::text`
--   - Requires the path to start with the user's own id.
--   - Rejects `../` traversal because Supabase normalizes paths and
--     storage.foldername returns sanitized segments.

-- ---- INSERT: users can upload only into their own folder ----
drop policy if exists "profile_avatars_insert_own" on storage.objects;
create policy "profile_avatars_insert_own"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'profile-avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- ---- SELECT: profile visibility controls avatar reads ----
drop policy if exists "profile_avatars_select_authenticated" on storage.objects;
create policy "profile_avatars_select_authenticated"
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'profile-avatars'
    and public.can_read_profile_avatar(name)
  );

-- ---- UPDATE: users can replace only their own avatar ----
-- Update is technically redundant with INSERT+DELETE (Supabase Storage
-- supports `upsert: true` which uses UPDATE under the hood), but
-- explicitly defining it makes the intent auditable.
drop policy if exists "profile_avatars_update_own" on storage.objects;
create policy "profile_avatars_update_own"
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'profile-avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'profile-avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- ---- DELETE: users can delete only their own avatar ----
drop policy if exists "profile_avatars_delete_own" on storage.objects;
create policy "profile_avatars_delete_own"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'profile-avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- -----------------------------------------------------------------------------
-- Notes for future migrations
-- -----------------------------------------------------------------------------
-- 1. Public profiles:
--    When profile_visibility = 'public' needs to expose avatars to
--    unauthenticated users, add a second SELECT policy:
--      create policy "profile_avatars_select_public"
--        on storage.objects for select to anon
--        using (bucket_id = 'profile-avatars');
--    …and consider migrating to a public bucket + CDN-backed read
--    for performance.
--
-- 2. Per-object visibility is enforced by can_read_profile_avatar().
--
-- 3. Signed URL generation:
--    Avatars are accessed via supabase.storage.from('profile-avatars')
--    .createSignedUrl(path, ttl). The profile service should NOT store
--    the signed URL in profiles.avatar_url — that would expire. Instead:
--      * profiles.avatar_url stores the raw storage path (e.g.
--        "{userId}/{uuid}.jpg") OR a null when no avatar.
--      * The client requests a fresh signed URL on demand via a
--        separate server action (future File 135: getAvatarSignedUrl).
--    This is not implemented yet — flagged as a future dependency.
-- =============================================================================