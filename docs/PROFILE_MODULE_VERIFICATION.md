# BUILDCORE SOLUTIONS — PROFILE MODULE VERIFICATION

**Document:** `docs/PROFILE_MODULE_VERIFICATION.md`  
**Version:** 1.0  
**Date:** November 2026  
**Audit Type:** Source-code inspection only. No live requests. No database execution. No browser rendering.  
**Verification Standard:** `VERIFIED` requires runtime evidence. Code presence alone is `IMPLEMENTED`.

> Historical audit snapshot. The current clean-install migration sequence and
> database validation are documented in [the Supabase initialization guide](../supabase/README.md)
> and the [development log](DEVELOPMENT_LOG.md). Migration files cited here
> were subsequently renamed to the timestamped CLI convention.

---

## Section 1 — Files Inspected

Every file below was inspected during this audit. None were modified.

| # | File | Purpose | Status |
| :--- | :--- | :--- | :--- |
| 1 | `supabase/migrations/20261201115200_identity_and_roles.sql` | Base `profiles` table + `user_roles` | Exists (delivered File 116) |
| 2 | `supabase/migrations/20261201115400_user_profiles.sql` | Extended `profiles` columns | Exists (delivered File 127) |
| 3 | `supabase/migrations/20261201115500_profile_avatar_storage.sql` | Avatar bucket + policies | Exists (delivered File 133) |
| 4 | `lib/profiles/profile-types.ts` | Canonical `UserProfile`, `PublicUserProfile`, `ProfileVisibility`, `ProfileServiceResult`, `ProfileCompleteness` | Exists (File 130) |
| 5 | `lib/profiles/profile-validation.ts` | Zod schemas for create/update | Exists (File 129) |
| 6 | `lib/profiles/profile-service.ts` | `getOwnProfile`, `getProfileById`, `updateOwnProfile`, `profileExists` | Exists (File 128) |
| 7 | `lib/auth/get-user-context.ts` | Server-side auth context loader | Exists (File 117) |
| 8 | `lib/auth/guards.ts` | Server-side auth guards | Exists (File 118) |
| 9 | `app/api/profile/route.ts` | `GET` + `PATCH` `/api/profile` | Exists (File 131) |
| 10 | `app/api/profile/avatar/route.ts` | `POST` + `DELETE` `/api/profile/avatar` | Exists (File 134) |
| 11 | `components/profiles/AvatarUploader.tsx` | Reusable avatar upload | Exists (File 135) |
| 12 | `components/profiles/ProfileCompletionCard.tsx` | Completion progress card | Exists (File 137) |
| 13 | `components/profiles/ProfilePreview.tsx` | Public profile preview | Exists (File 139) |
| 14 | `components/profiles/ProfileVisibilitySettings.tsx` | Visibility control | Exists (File 141) |
| 15 | `components/profiles/ProfileForm.tsx` | Reusable profile form | Exists (File 143) |
| 16 | `app/(dashboard)/settings/profile/page.tsx` | Settings page (currently inline form) | Exists (File 142) |

### Files that do NOT exist

- `app/(dashboard)/layout.tsx` — dashboard auth shell never created.
- `app/(dashboard)/page.tsx` — dashboard home page never created.
- `app/profiles/[userId]/page.tsx` — public profile route never created.
- A direct public-profile RLS policy migration was not created; public profile
  reads are exposed through `20261201115600_public_professional_discovery.sql`.
- `app/api/auth/context/route.ts` — endpoint to fetch `{ profile, roles }` never created.
- Any test suite (`__tests__/`, `*.test.ts`, `*.spec.ts`) — none exist anywhere.

---

## Section 2 — Functional Verification

### 2.1 Profile Creation

| Attribute | Value |
| :--- | :--- |
| **Status** | `IMPLEMENTED but not verified` |
| **Files** | `supabase/migrations/20261201115200_identity_and_roles.sql` (trigger `handle_new_user`), `app/(auth)/register/page.tsx` (File 122) |
| **How it works** | On `auth.users` INSERT, `handle_new_user` trigger creates a `profiles` row with `id = new.id` and `display_name` from user metadata. |
| **Evidence** | Code inspection only. No user has been registered against a live Supabase project. |
| **Remaining work** | Apply migrations 0002–0004. Register a test user. Verify `profiles` row exists. |

### 2.2 Profile Retrieval

| Attribute | Value |
| :--- | :--- |
| **Status** | `IMPLEMENTED but not verified` |
| **Files** | `lib/profiles/profile-service.ts` (`getOwnProfile`, `getProfileById`), `app/api/profile/route.ts` (`GET`) |
| **How it works** | `getOwnProfile()` calls `supabase.auth.getUser()`, then `SELECT * FROM profiles WHERE id = auth.uid()`. RLS `profiles_select_self` enforces self-only access. |
| **Evidence** | Code inspection. No live request made. |
| **Remaining work** | Apply migrations. Sign in. Call `GET /api/profile`. Verify response. |

### 2.3 Profile Editing and Validation

| Attribute | Value |
| :--- | :--- |
| **Status** | `IMPLEMENTED but not verified` |
| **Files** | `lib/profiles/profile-validation.ts` (`ProfileUpdateSchema`), `lib/profiles/profile-service.ts` (`updateOwnProfile`), `app/api/profile/route.ts` (`PATCH`), `components/profiles/ProfileForm.tsx` (File 143, not integrated), `app/(dashboard)/settings/profile/page.tsx` (File 142, inline form) |
| **How it works** | Form submits `PATCH` → Zod validates → `updateOwnProfile()` updates via RLS-enforced client → returns updated profile → form displays success/errors. |
| **Evidence** | Code inspection. |
| **Remaining work** | Runtime test: edit `displayName`, save, reload, confirm persistence. Send invalid `username` → confirm field error. Send `role: "admin"` → confirm Zod rejection. |

### 2.4 Avatar Upload

| Attribute | Value |
| :--- | :--- |
| **Status** | `IMPLEMENTED but not verified` |
| **Files** | `supabase/migrations/20261201115500_profile_avatar_storage.sql`, `app/api/profile/avatar/route.ts` (`POST`) |
| **How it works** | Multipart POST → magic-byte + size + MIME validation → upload to private bucket at `{userId}/{uuid}.{ext}` → generate signed URL → save URL to `profiles.avatar_url` → rollback on failure. |
| **Evidence** | Code inspection. No upload attempted. |
| **Remaining work** | Apply migration 0004. Verify bucket exists. Test upload via API. |

### 2.5 Avatar Replacement

| Attribute | Value |
| :--- | :--- |
| **Status** | `IMPLEMENTED but not verified` |
| **Files** | Same as 2.4 |
| **How it works** | Each upload generates a new UUID → new file → signed URL → `avatar_url` updated. **Old file is NOT automatically deleted** — documented orphan risk (File 134 report, BC-STORAGE-04). |
| **Evidence** | Code inspection. |
| **Remaining work** | Runtime test. Also implement old-avatar cleanup on replace. |

### 2.6 Avatar Removal

| Attribute | Value |
| :--- | :--- |
| **Status** | `IMPLEMENTED but not verified` |
| **Files** | `app/api/profile/avatar/route.ts` (`DELETE`) |
| **How it works** | Lists all files in `{userId}/` folder → deletes all → sets `avatar_url = null` via `updateOwnProfile`. |
| **Evidence** | Code inspection. |
| **Remaining work** | Runtime test. |

### 2.7 Profile Completion Calculation

| Attribute | Value |
| :--- | :--- |
| **Status** | `IMPLEMENTED but not verified` |
| **Files** | `components/profiles/ProfileCompletionCard.tsx` (File 137) |
| **How it works** | `calculateProfileCompleteness(profile, roles?)` — pure function. Counts 6 base fields + 4 role-specific fields. Returns `{ percent, missingFields, isComplete }`. |
| **Evidence** | Code inspection. Pure function is trivially testable, but no tests exist. |
| **Remaining work** | Runtime render test. Unit test the calculation function. |

### 2.8 Profile Preview

| Attribute | Value |
| :--- | :--- |
| **Status** | `IMPLEMENTED but not verified` |
| **Files** | `components/profiles/ProfilePreview.tsx` (File 139) |
| **How it works** | Renders `PublicUserProfile` (narrow type). Shows avatar, name, username, location, roles (if passed), bio, member-since. Never reads private fields. |
| **Evidence** | Code inspection. Not rendered. |
| **Remaining work** | Runtime render test in File 142's preview section. |

### 2.9 Profile Visibility Configuration

| Attribute | Value |
| :--- | :--- |
| **Status** | `IMPLEMENTED but not verified` (config) + `BLOCKED` (enforcement) |
| **Files** | `components/profiles/ProfileVisibilitySettings.tsx` (File 141), `lib/profiles/profile-validation.ts` (`profileVisibilitySchema`), `supabase/migrations/20261201115400_user_profiles.sql` (CHECK constraint) |
| **How it works** | User picks `private` / `members` / `public`. Value saved to `profiles.profile_visibility`. Zod validates. RLS `profiles_update_self` restricts writes. |
| **Enforcement gap** | `profiles_select_self` RLS blocks **all** cross-user reads. `getProfileById()` has visibility logic but it is unreachable — the query returns 0 rows before the visibility check runs. |
| **Evidence** | Code inspection. |
| **Remaining work** | Add `profiles_select_public` RLS policy (BC-PROFILE-04). |

### 2.10 Role-Specific Profile Requirements

| Attribute | Value |
| :--- | :--- |
| **Status** | `IMPLEMENTED but not verified` |
| **Files** | `components/profiles/ProfileCompletionCard.tsx` (File 137, supports `roles` prop) |
| **How it works** | Completion card weights role-specific fields (firstName, lastName, phoneNumber, username) **only if** the caller passes `roles`. Otherwise, all fields count for all users. |
| **Evidence** | Code inspection. **`roles` is currently NOT passed by File 142** — all fields count for all users. |
| **Remaining work** | Provide `roles` data via `/api/auth/context` (does not exist). File 142 must be updated to fetch and pass roles. |

### 2.11 Profile Data Synchronization

| Attribute | Value |
| :--- | :--- |
| **Status** | `IMPLEMENTED but not verified` |
| **Files** | `app/(dashboard)/settings/profile/page.tsx` (File 142) |
| **How it works** | After save → `setLoad({ kind: "loaded", profile: json.data })` → `ProfileCompletionCard`, `ProfilePreview`, and inline form all re-render from the new profile. |
| **Evidence** | Code inspection. |
| **Remaining work** | Runtime test: edit → save → confirm all three sections update. |

### 2.12 Authentication and Ownership Enforcement

| Attribute | Value |
| :--- | :--- |
| **Status** | `IMPLEMENTED but not verified` |
| **Files** | `lib/profiles/profile-service.ts`, `app/api/profile/route.ts`, `app/api/profile/avatar/route.ts`, `supabase/migrations/20261201115200_identity_and_roles.sql` (RLS), `supabase/migrations/20261201115500_profile_avatar_storage.sql` (storage RLS) |
| **How it works** | All API routes call `auth.getUser()` server-side. User id from `authData.user.id` — never from request. RLS enforces at DB layer. Storage policies enforce at bucket layer. |
| **Evidence** | Code inspection. |
| **Remaining work** | Runtime test: attempt cross-user reads/writes. Confirm 401/403/RLS rejection. |

### 2.13 Database and Storage Security

| Attribute | Value |
| :--- | :--- |
| **Status** | `IMPLEMENTED but not verified` |
| **Files** | All migrations |
| **How it works** | RLS enabled on 3 tables (`profiles`, `user_roles`, `storage.objects` for `profile-avatars` bucket). Policies restrict to self-only access. Storage policies require path `{auth.uid()}/...`. |
| **Evidence** | Code inspection. **Policies defined in SQL but not proven applied** — `supabase db push` status unverified. |
| **Remaining work** | Run `select * from pg_policies where schemaname = 'public' and tablename = 'profiles'` to confirm policies exist. Test cross-user isolation. |

---

## Section 3 — Security Audit

### 3.1 Authentication Enforcement

**Status:** `IMPLEMENTED but not verified`

- Every API route (`/api/profile`, `/api/profile/avatar`) calls `supabase.auth.getUser()` at the top.
- Unauthenticated requests return `401 unauthenticated`.
- **Verified by inspection only.** No live request made to confirm.

### 3.2 User Ownership Checks

**Status:** `IMPLEMENTED but not verified`

- `getOwnProfile()` uses `auth.getUser().id` as the query target — no caller-supplied id.
- `updateOwnProfile()` uses `auth.getUser().id` as the update target.
- `POST /api/profile/avatar` constructs `storagePath = \`${userId}/${uuid}.${ext}\`` server-side — no caller-supplied path.
- `DELETE /api/profile/avatar` lists `{userId}/` folder — no caller-supplied path.
- RLS `profiles_select_self` and `profiles_update_self` provide DB-level enforcement.

**Verified by inspection only.** No test of cross-user attempt.

### 3.3 Server-Side Validation

**Status:** `IMPLEMENTED but not verified`

- `ProfileUpdateSchema` (Zod) validates every field server-side in `updateOwnProfile`.
- `.strict()` rejects unexpected fields (blocks `role`, `is_admin`, `id`, `created_at`, etc.).
- Avatar upload validates magic bytes, MIME, and size in the API route.
- Database CHECK constraints (migrations 0002, 0003) provide a final defense layer.

**Verified by inspection only.**

### 3.4 Supabase RLS Policies

**Status:** `BLOCKED`

- Policies **defined** in migrations 0002 (profiles), 0002 (user_roles), 0004 (storage.objects).
- Migration application status **unverified** — no evidence `supabase db push` was run.
- **Critical gap:** `profiles_select_public` policy for cross-user reads does **not exist**. This makes the `profileVisibility` setting functionally inert for `members` / `public` levels.

### 3.5 Storage Ownership Policies

**Status:** `IMPLEMENTED but not verified`

- Bucket `profile-avatars` created with `public: false`, `file_size_limit: 5242880`, `allowed_mime_types: [jpeg, png, webp]`.
- Four policies: INSERT (own folder), SELECT (any authenticated), UPDATE (own folder), DELETE (own folder).
- Path check: `(storage.foldername(name))[1] = auth.uid()::text`.

**Enforcement unverified at runtime.**

### 3.6 Private Profile Data Exposure

**Status:** `IMPLEMENTED but not verified`

- `PublicUserProfile` omits `phoneNumber`, `preferredLanguage`, `timezone`, `profileVisibility`, `onboardingCompleted`, `updatedAt`.
- `ProfilePreview` (File 139) accepts `PublicUserProfile` and does not read the omitted fields.
- File 142's `toPublicProfile()` explicitly constructs the narrower object — no `as` cast.

**Verified by inspection.** No leakage path found.

### 3.7 Avatar URL Security

**Status:** `IMPLEMENTED but not verified`

- `avatarUrl` field validated by Zod with `z.string().url()` — rejects `javascript:`, `data:`, `file:`.
- Migration 0004 recommends storing raw storage path — **but current implementation stores signed URLs**.
- **Documented technical debt:** signed URLs expire after 365 days (BC-STORAGE-02).

**Verified by inspection only.**

### 3.8 Unauthorized Profile Modifications

**Status:** `IMPLEMENTED but not verified`

- RLS `profiles_update_self`: user can only update own row.
- Zod `.strict()`: rejects `id`, `created_at`, `updated_at`, and any privileged fields.
- `handle_new_user` trigger only fires on `auth.users` INSERT — cannot be triggered by API calls.

**Verified by inspection only.** No attack tested.

### 3.9 Sensitive Information Handling

**Status:** `IMPLEMENTED but not verified`

- No `console.log` of passwords, tokens, or user input in any profile file.
- Error responses use generic messages — never leak DB internals.
- No service-role keys in client-side code.

**Verified by inspection.**

---

## Section 4 — Integration Readiness

### 4.1 Component Compatibility Matrix

| Component | Input | Output | Depends On |
| :--- | :--- | :--- | :--- |
| `ProfileForm` | `profile: UserProfile`, `onSaved` | `PATCH /api/profile` | File 130 types, File 131 API |
| `ProfileCompletionCard` | `profile: UserProfile`, `roles?` | (display only) | File 130 types |
| `ProfilePreview` | `profile: PublicUserProfile`, `roles?`, `mode` | (display only) | File 130 types |
| `ProfileVisibilitySettings` | `currentValue`, `onSave` | (delegated to parent) | File 130 `ProfileVisibility` |
| `AvatarUploader` | `currentUrl`, `name`, `onAvatarChange` | `POST`/`DELETE /api/profile/avatar` | File 134 API |

**All five components use `UserProfile` or `PublicUserProfile` from File 130 — consistent.**

**API contracts:**

- `GET /api/profile` → `{ ok: true, data: UserProfile }`
- `PATCH /api/profile` → `{ ok: true, data: UserProfile }` | `{ ok: false, error: { code, message, fieldErrors? } }`
- `POST /api/profile/avatar` → `{ ok: true, data: { avatarUrl, profile } }`
- `DELETE /api/profile/avatar` → `{ ok: true, data: { profile } }`

**All consistent.**

### 4.2 State Synchronization

**File 142 currently:**

- Owns `load` state (`{ kind: 'loaded', profile }`).
- Owns `form` state (inline).
- Owns `save` state (inline).
- Passes `profile` to `ProfileCompletionCard`, `ProfilePreview`.
- Passes `currentValue` / `onSave` to `ProfileVisibilitySettings`.

**After File 144 integration:**

- `load` state remains in File 142.
- `form` / `save` / `dirty` states move **into `ProfileForm`**.
- File 142 becomes:
  ```tsx
  <ProfileCompletionCard profile={profile} />
  <ProfileForm profile={profile} onSaved={(updated) => setLoad({ kind: "loaded", profile: updated })} />
  <ProfileVisibilitySettings currentValue={profile.profileVisibility} onSave={handleSaveVisibility} />
  <PreviewSection profile={profile} />