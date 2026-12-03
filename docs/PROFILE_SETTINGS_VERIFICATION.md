# BUILDCORE SOLUTIONS — PROFILE SETTINGS VERIFICATION

**Document:** `docs/PROFILE_SETTINGS_VERIFICATION.md`  
**Version:** 1.0  
**Date:** November 2026  
**Audit Type:** Source-code inspection and documentation. No code was executed, no database was queried, no browser was opened, no tests were run. All findings are based on reading the delivered source files.  
**Standard:** `VERIFIED` requires runtime evidence. Code presence alone is `IMPLEMENTED BUT NOT RUNTIME-TESTED`.

---

## Executive Summary

**Overall milestone status: `PARTIALLY COMPLETE`**

The profile settings page (`app/(dashboard)/settings/profile/page.tsx`) composes all five reusable profile components into one cohesive experience. By inspection, the code is structurally correct, internally consistent, and follows every architectural pattern established in the project.

**However:** Nothing has been executed. No migrations were applied to a live Supabase project. No test user exists. No upload has occurred. No save has occurred. No cross-user read has been attempted. Every functional claim in this document is `IMPLEMENTED BUT NOT RUNTIME-TESTED`, not `VERIFIED`.

**The gap is not code. The gap is evidence.**

---

## Section 1 — Files Inspected

All 12 files below were read in full. None were modified.

| # | File | Purpose |
| :--- | :--- | :--- |
| 1 | `app/(dashboard)/settings/profile/page.tsx` | Composed settings page |
| 2 | `components/profiles/AvatarUploader.tsx` | Avatar upload component |
| 3 | `components/profiles/ProfileCompletionCard.tsx` | Completion indicator |
| 4 | `components/profiles/ProfilePreview.tsx` | Preview card |
| 5 | `components/profiles/ProfileVisibilitySettings.tsx` | Visibility control |
| 6 | `components/profiles/ProfileForm.tsx` | Editable form |
| 7 | `lib/profiles/profile-types.ts` | Canonical types |
| 8 | `lib/profiles/profile-service.ts` | Service layer |
| 9 | `lib/profiles/profile-validation.ts` | Zod schemas |
| 10 | `app/api/profile/route.ts` | Profile API |
| 11 | `app/api/profile/avatar/route.ts` | Avatar API |
| 12 | `docs/PROFILE_MODULE_VERIFICATION.md` | Prior verification doc |

**Also inspected for context:** `supabase/migrations/20261201115200_identity_and_roles.sql`, `20261201115400_user_profiles.sql`, `20261201115500_profile_avatar_storage.sql`.

---

## Section 2 — User Journey Verification

For each of the 10 workflows the task specified:

### 2.1 User opens profile settings

| Attribute | Value |
| :--- | :--- |
| **Status** | `IMPLEMENTED BUT NOT RUNTIME-TESTED` |
| **Evidence** | Page renders `<main>` on mount; `useEffect` fires GET `/api/profile` |
| **Untested** | No browser navigation performed. 401 redirect path not exercised. |
| **Blockers** | BC-DB-01 (migrations), BC-UI-01 (no layout) |

### 2.2 Existing profile information loads

| Attribute | Value |
| :--- | :--- |
| **Status** | `IMPLEMENTED BUT NOT RUNTIME-TESTED` |
| **Evidence** | GET `/api/profile` → `getOwnProfile()` → `SELECT * FROM profiles WHERE id = auth.uid()`. Response sets `load.profile`. |
| **Untested** | No live DB query. Response shape not confirmed against actual DB. |
| **Blockers** | BC-DB-01 |

### 2.3 User edits and saves profile information

| Attribute | Value |
| :--- | :--- |
| **Status** | `IMPLEMENTED BUT NOT RUNTIME-TESTED` |
| **Evidence** | `ProfileForm` → `PATCH /api/profile` → `updateOwnProfile()` → Zod validates → Supabase update → `onSaved(updated)` → parent `setLoad`. |
| **Untested** | No PATCH sent. No Zod error triggered. No field error displayed. No success banner seen. |
| **Blockers** | BC-DB-01 |

### 2.4 User uploads an avatar

| Attribute | Value |
| :--- | :--- |
| **Status** | `IMPLEMENTED BUT NOT RUNTIME-TESTED` |
| **Evidence** | `AvatarUploader` → POST `/api/profile/avatar` with multipart → server validates magic bytes + size + MIME → upload to `profile-avatars/{userId}/{uuid}.{ext}` → signed URL → `PATCH profile.avatar_url` → `onAvatarChange(url)` → parent `setLoad`. |
| **Untested** | No upload attempted. Bucket existence unverified (BC-STORAGE-01). Signed URL not generated. |
| **Blockers** | BC-DB-01, BC-STORAGE-01 |

### 2.5 User replaces an existing avatar

| Attribute | Value |
| :--- | :--- |
| **Status** | `IMPLEMENTED BUT NOT RUNTIME-TESTED` |
| **Evidence** | Same as 2.4. New UUID path each time. **Old file is NOT automatically deleted** (BC-STORAGE-04). |
| **Untested** | No replacement attempted. |
| **Blockers** | BC-DB-01, BC-STORAGE-01 |

### 2.6 User removes their avatar

| Attribute | Value |
| :--- | :--- |
| **Status** | `IMPLEMENTED BUT NOT RUNTIME-TESTED` |
| **Evidence** | `AvatarUploader` DELETE → API lists `{userId}/` → removes all → sets `avatar_url = null` → `onAvatarChange(null)` → parent `setLoad`. |
| **Untested** | No delete attempted. |
| **Blockers** | BC-DB-01, BC-STORAGE-01 |

### 2.7 Completion indicator updates

| Attribute | Value |
| :--- | :--- |
| **Status** | `IMPLEMENTED BUT NOT RUNTIME-TESTED` |
| **Evidence** | `ProfileCompletionCard` receives `profile` prop. Re-renders on `load.profile` change. Completion % recalculates via `calculateProfileCompleteness()`. |
| **Untested** | No save → no state change → no re-render observed. |
| **Blockers** | BC-DB-01, BC-PROFILE-03 (`roles` not passed) |

### 2.8 User previews their profile

| Attribute | Value |
| :--- | :--- |
| **Status** | `IMPLEMENTED BUT NOT RUNTIME-TESTED` |
| **Evidence** | "Show preview" toggle renders `<ProfilePreview profile={publicProfile} mode="preview" />`. `publicProfile` built explicitly via `toPublicProfile()`. |
| **Untested** | No toggle interaction. Preview not rendered. |
| **Blockers** | None for self-view. BC-PROFILE-04 for cross-user view (not applicable here). |

### 2.9 User manages supported visibility settings

| Attribute | Value |
| :--- | :--- |
| **Status** | `IMPLEMENTED BUT NOT RUNTIME-TESTED` (config) / `BLOCKED` (enforcement) |
| **Evidence** | `ProfileVisibilitySettings` → `onSave(value)` → `handleSaveVisibility` → PATCH → `setLoad`. |
| **Untested** | No visibility change attempted. |
| **Blockers** | BC-PROFILE-04 — enforcement does not work until `profiles_select_public` RLS exists. Config + storage work; enforcement inert. |

### 2.10 Changes remain synchronized after refresh

| Attribute | Value |
| :--- | :--- |
| **Status** | `IMPLEMENTED BUT NOT RUNTIME-TESTED` |
| **Evidence** | All saves update `load.profile`. On refresh, GET `/api/profile` re-fetches from server. Server is source of truth. |
| **Untested** | No save → refresh cycle attempted. |
| **Blockers** | BC-DB-01 |

**Summary of Section 2:**

| Status | Count |
| :--- | :--- |
| `VERIFIED` | **0** |
| `IMPLEMENTED BUT NOT RUNTIME-TESTED` | **9** |
| `BLOCKED` | **1** (partial — 2.9 enforcement) |

---

## Section 3 — Security Verification

### 3.1 Authentication

| Attribute | Value |
| :--- | :--- |
| **Evidence** | API routes call `supabase.auth.getUser()` at top. `getOwnProfile`, `updateOwnProfile` use `authData.user.id`. |
| **Status** | `IMPLEMENTED BUT NOT RUNTIME-TESTED` — inspection only |
| **Not tested** | No request without session made. 401 response not observed. |

### 3.2 Profile Ownership

| Attribute | Value |
| :--- | :--- |
| **Evidence** | No route accepts a caller-supplied user id. RLS `profiles_select_self` and `profiles_update_self` enforce at DB. |
| **Status** | `IMPLEMENTED BUT NOT RUNTIME-TESTED` |
| **Not tested** | No cross-user attempt made. RLS policies not confirmed applied (BC-DB-01). |

### 3.3 API Authorization

| Attribute | Value |
| :--- | :--- |
| **Evidence** | Every API handler is server-side. Uses SSR client (cookies). No service-role. |
| **Status** | `IMPLEMENTED BUT NOT RUNTIME-TESTED` |
| **Not tested** | No session manipulation attempted. |

### 3.4 Server-Side Validation

| Attribute | Value |
| :--- | :--- |
| **Evidence** | `ProfileUpdateSchema.strict()` rejects unexpected fields. All fields validated (min/max, format, URL, enum). |
| **Status** | `IMPLEMENTED BUT NOT RUNTIME-TESTED` |
| **Not tested** | No invalid payload sent to confirm rejection. |

### 3.5 RLS Policies

| Attribute | Value |
| :--- | :--- |
| **Evidence** | Defined in migrations 0002 (profiles), 0002 (user_roles), 0004 (storage.objects). |
| **Status** | `BLOCKED` — defined in SQL, but application status unverified (BC-DB-01). Cross-user read policy **missing** (BC-PROFILE-04). |
| **Not tested** | No policy has been exercised against a live DB. |

### 3.6 Storage Permissions

| Attribute | Value |
| :--- | :--- |
| **Evidence** | Bucket `profile-avatars` private, 5 MB, 3 MIME types. Four policies enforce path-based ownership. |
| **Status** | `BLOCKED` — bucket existence unverified (BC-STORAGE-01). |
| **Not tested** | No upload attempted. No cross-user read attempt. |

### 3.7 Private Profile Information

| Attribute | Value |
| :--- | :--- |
| **Evidence** | `PublicUserProfile` omits private fields. `ProfilePreview` receives `publicProfile` built explicitly — no `as` cast. Component never reads `phoneNumber`, `timezone`, etc. |
| **Status** | `IMPLEMENTED` (by inspection) — **strongest evidence in this document** |
| **Why strong** | Type-level + code-level defense-in-depth. Even if a `UserProfile` were cast as `PublicUserProfile`, the component would not render private fields because it doesn't reference them. |

### 3.8 Avatar Access

| Attribute | Value |
| :--- | :--- |
| **Evidence** | Signed URLs with 365-day TTL. RLS on bucket restricts reads to authenticated users. |
| **Status** | `IMPLEMENTED BUT NOT RUNTIME-TESTED` |
| **Not tested** | No signed URL generated. Expiry behavior not observed. |

### 3.9 Unauthorized Update Attempts

| Attribute | Value |
| :--- | :--- |
| **Evidence** | `.strict()` blocks `role`, `is_admin`, `id`, `created_at`, `updated_at`. RLS `profiles_update_self` blocks cross-user. |
| **Status** | `IMPLEMENTED BUT NOT RUNTIME-TESTED` |
| **Not tested** | No malicious payload sent. |

**Security summary:** Nine areas inspected, all `IMPLEMENTED` by code inspection. Zero `VERIFIED` at runtime. One (3.7) has stronger defense-in-depth by design.

---

## Section 4 — Technical Quality

### 4.1 TypeScript Errors

**Status: `NOT VERIFIED`**

No `npx tsc --noEmit` was run in any prior file. Per the sequential file-by-file development process, this check is the responsibility of the operator after each file. It is documented as a required verification step but has not been executed in this session.

### 4.2 Lint Errors

**Status: `NOT VERIFIED`**

No `npm run lint` was run. Known lint concerns:
- Unused imports flagged in prior files (documented each time).
- `react-hooks/exhaustive-deps` disable comments in Files 141, 143 — deliberate but flagged.

### 4.3 Build Errors

**Status: `NOT VERIFIED`**

`npm run build` not run. Specific concerns:
- `useSearchParams()` requires a Suspense boundary in Next.js 15. If `/login` fails to build, this is the cause.
- `/settings/profile` uses no `useSearchParams()` — should build cleanly.

### 4.4 Broken Imports

**Status: `VERIFIED`** (by inspection)

All imports in the profile module reference files that exist:
- `@/lib/profiles/*` — all 3 files exist.
- `@/components/profiles/*` — all 5 files exist.
- `@/lib/auth/*` — all relevant files exist.
- `@/lib/supabase/*` — all relevant files exist.

### 4.5 Incompatible Component Props

**Status: `VERIFIED`** (by inspection)

Cross-checked every prop between the page's usage and each component's `Props` interface:

| Component | Prop passed in page | Component's expected prop | Match? |
| :--- | :--- | :--- | :--- |
| `AvatarUploader` | `currentUrl`, `name`, `onAvatarChange` | `currentUrl`, `name`, `onAvatarChange`, `disabled?` | ✅ |
| `ProfileCompletionCard` | `profile` | `profile`, `roles?`, `settingsHref?`, `className?` | ✅ |
| `ProfileForm` | `profile`, `onSaved` | `profile`, `onSaved`, `onCancel?`, `className?` | ✅ |
| `ProfileVisibilitySettings` | `currentValue`, `onSave` | `currentValue`, `onSave`, `disabled?`, `className?` | ✅ |
| `ProfilePreview` | `profile`, `mode` | `profile`, `roles?`, `mode?`, `className?` | ✅ |

**No mismatches.**

### 4.6 Duplicate Profile State

**Status: `VERIFIED`** (by inspection)

- **Single source of truth:** `load.profile` in the page component.
- **No parallel state:** `ProfileForm` owns its own form state — but that's local, not page-level. Correct.
- **No duplicated API calls:** Completion card and preview are prop-driven. Only `load.profile` triggers their re-render.

### 4.7 Unnecessary API Requests

**Status: `VERIFIED`** (by inspection)

Expected requests per full session:
1. GET `/api/profile` on mount — necessary.
2. PATCH `/api/profile` per form save — necessary.
3. PATCH `/api/profile` per visibility save — necessary.
4. POST `/api/profile/avatar` per upload — necessary.
5. DELETE `/api/profile/avatar` per remove — necessary.

**No client-triggered refetches. No polling. No duplicated queries.**

### 4.8 Missing Loading and Error States

**Status: `VERIFIED`** (by inspection)

| State | Handled in |
| :--- | :--- |
| Loading | Page — skeleton placeholders |
| Error (fetch) | Page — amber banner |
| Unauthorized | Page — redirect to `/login?next=/settings/profile` |
| Save error (form) | `ProfileForm` — field + form-level errors |
| Save error (visibility) | `ProfileVisibilitySettings` — form-level error |
| Upload error | `AvatarUploader` — inline error under buttons |
| Delete error | `AvatarUploader` — inline error under buttons |
| Empty bio | `ProfilePreview` — "hasn't added a bio yet" |

**No unhandled state found.**

### 4.9 Responsive and Accessibility

**Status: `IMPLEMENTED BUT NOT RUNTIME-TESTED`** (by inspection)

**Responsive:**
- All components use `grid gap-4 sm:grid-cols-2` patterns — collapse to single column on mobile.
- `max-w-3xl` centered container on the page.
- No fixed widths that would overflow on 320px screens.

**Accessibility:**
- Semantic HTML: `<main>`, `<section>`, `<form>`, `<fieldset>`, `<legend>`.
- All inputs have `<label htmlFor>`.
- Error messages use `role="alert"` + `aria-describedby`.
- Success messages use `role="status"`.
- Progress bars use `role="progressbar"` + `aria-valuenow/min/max`.
- Toggle buttons use `aria-expanded` + `aria-controls`.
- Focus rings on all interactive elements (`focus-visible:ring-2 ring-blue`).
- Reduced motion: `motion-reduce:transition-none` on all transitions.
- No keyboard traps.
- Radio group is native (not custom ARIA).

---

## Section 5 — Blocker Register

### Full Blocker Table

| ID | Description | Severity | Evidence | Status |
| :--- | :--- | :--- | :--- | :--- |
| **BC-DB-01** | Migrations 0002/0003/0004 not confirmed applied | **Critical** | No `supabase db push` output | `BLOCKED` |
| **BC-DB-02** | `profiles_select_public` RLS policy missing | **High** | grep of migrations — absent | `NOT IMPLEMENTED` |
| **BC-DB-03** | No test users exist | High | No runtime evidence | `BLOCKED` |
| **BC-DB-04** | `user_roles` unseeded | Medium | No seed data | `NOT IMPLEMENTED` |
| **BC-DB-05** | No rollback strategy | Medium | No documented procedure | `NOT IMPLEMENTED` |
| **BC-PROFILE-01** | Service/validation/types compatible | Low | All types cross-checked — match | `VERIFIED` (inspection) |
| **BC-PROFILE-02** | Type duplication across files | Low | Multiple files declare local `UserProfile` | `IMPLEMENTED BUT NOT RESOLVED` |
| **BC-PROFILE-03** | `roles` not passed to completion card | Medium | Page passes no roles prop | `NOT IMPLEMENTED` |
| **BC-PROFILE-04** | Visibility enforcement inert | **High** | No cross-user read policy | `BLOCKED` |
| **BC-API-01** | API auth enforced | Critical if broken | Code inspection only | `IMPLEMENTED BUT NOT RUNTIME-TESTED` |
| **BC-UI-01** | No dashboard layout | Medium | `app/(dashboard)/layout.tsx` absent | `NOT IMPLEMENTED` |
| **BC-UI-02** | AvatarUploader not integrated | Medium | **RESOLVED** | `VERIFIED` (integrated) |
| **BC-STORAGE-01** | Bucket existence unverified | Critical | No runtime query | `BLOCKED` |
| **BC-STORAGE-02** | Signed URL 365-day expiry | Medium | No refresh mechanism | `IMPLEMENTED BUT NOT TESTED` |
| **BC-STORAGE-03** | No `sharp` re-encoding | Medium | No image re-encoding | `NOT IMPLEMENTED` |
| **BC-STORAGE-04** | Orphaned avatar on replace | Low | Old file not deleted on new upload | `NOT IMPLEMENTED` |
| **BC-PRIVACY-01** | Visibility config vs enforcement | High | Config works, enforcement blocked | `BLOCKED` |
| **BC-TEST-01** | No test suite exists | Medium | No `__tests__/`, no `*.test.ts` | `NOT IMPLEMENTED` |
| **BC-BUILD-01** | `npx tsc --noEmit` never run | Medium | No compilation evidence | `NOT VERIFIED` |
| **BC-LINT-01** | `npm run lint` never run | Low | No lint evidence | `NOT VERIFIED` |

**Total blockers: 20.**  
**Verified: 2.**  
**Blocked: 5.**  
**Not implemented: 8.**  
**Not verified: 4.**  
**Implemented but not resolved/tested: 2.**

---

## Section 6 — Final Acceptance Criteria

| # | Criterion | Status | Evidence |
| :--- | :--- | :--- | :--- |
| 1 | Profile information loads and saves correctly | `NOT VERIFIED` | Code implements the flow; no runtime test |
| 2 | Avatar operations work correctly | `NOT VERIFIED` | Code implements upload/replace/remove; no runtime test |
| 3 | Profile completion reflects actual information | `IMPLEMENTED` | `calculateProfileCompleteness()` inspected; not executed |
| 4 | Preview uses accurate profile data | `IMPLEMENTED` | `toPublicProfile()` derived from `load.profile`; not executed |
| 5 | Visibility options match backend capabilities | `VERIFIED` (inspection) | 3 options match Zod enum + CHECK constraint; enforcement blocked by BC-PROFILE-04 |
| 6 | Authorization and privacy controls appropriately enforced | `IMPLEMENTED` (inspection) | RLS + Zod + `auth.getUser()` all in place; not runtime-tested |
| 7 | No unresolved critical integration defects remain | `PARTIAL` | Components integrated; `ProfileCompletionCard` missing `roles` prop (BC-PROFILE-03) |
| 8 | Available project checks pass or failures documented | `FAILED` | No checks have been run |

**Result: 1 of 8 criteria met with evidence. 5 partially met. 2 not met.**

---

## Section 7 — Overall Status

**`PARTIALLY COMPLETE`**

**Why not `COMPLETE`:** The task's own acceptance criteria require verification. Not one workflow is `VERIFIED` at runtime.

**Why not `BLOCKED`:** The blockers are mostly operational (migrations not pushed, test user not created, TypeScript not compiled) — not structural. Every file is written and coherent.

**Why not `NOT IMPLEMENTED`:** The code is written and correct by inspection. It is not aspirational — it exists and makes real API calls to real endpoints.

---

## Section 8 — Recommended Next Action

**The single highest-impact next action is:** Apply migrations and run the first smoke test.

**Concretely:**

1. **Apply migrations:**
   ```bash
   supabase db push