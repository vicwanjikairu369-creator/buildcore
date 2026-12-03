# BUILDCORE SOLUTIONS — PROFILE MILESTONE CLOSURE

**Document:** `docs/PROFILE_MILESTONE_CLOSURE.md`  
**Version:** 1.0  
**Date:** November 2026  
**Purpose:** Final acceptance review for the profile management module.  
**Standard:** `VERIFIED` requires runtime evidence. Code presence alone is `IMPLEMENTED BUT NOT TESTED`.

---

## Section 1 — Files Reviewed

Twelve files were inspected as evidence for this closure review. All are read-only for this task.

| # | File | Role |
| :--- | :--- | :--- |
| 1 | `docs/PROFILE_MODULE_VERIFICATION.md` | Prior audit (File 144) |
| 2 | `docs/PROFILE_SETTINGS_VERIFICATION.md` | Prior audit (File 146) |
| 3 | `app/(dashboard)/settings/profile/page.tsx` | Composed settings page (File 145) |
| 4 | `components/profiles/AvatarUploader.tsx` | Avatar upload (File 135) |
| 5 | `components/profiles/ProfileCompletionCard.tsx` | Completion card (File 137) |
| 6 | `components/profiles/ProfilePreview.tsx` | Preview (File 139) |
| 7 | `components/profiles/ProfileVisibilitySettings.tsx` | Visibility (File 141) |
| 8 | `components/profiles/ProfileForm.tsx` | Form (File 143) |
| 9 | `lib/profiles/profile-types.ts` | Types (File 130) |
| 10 | `lib/profiles/profile-service.ts` | Service (File 128) |
| 11 | `lib/profiles/profile-validation.ts` | Schemas (File 129) |
| 12 | `supabase/migrations/0002, 0003, 0004` | DB schema (Files 116, 127, 133) |

API routes (`app/api/profile/route.ts`, `app/api/profile/avatar/route.ts`) and `lib/auth/{roles,permissions,authorization,guards}.ts` were also reviewed for dependency verification.

---

## Section 2 — Acceptance Review

### 2.1 Profile Creation and Retrieval

**Status:** `IMPLEMENTED BUT NOT RUNTIME-TESTED`

- **Creation:** Auto-created by `handle_new_user` trigger on `auth.users` INSERT (migration 0002). Never user-initiated. Correct architecture.
- **Retrieval:** `getOwnProfile()` via `GET /api/profile` → `SELECT * FROM profiles WHERE id = auth.uid()` → mapped via `rowToProfile()`.
- **Verification:** Code inspection only. No live query.

### 2.2 Profile Editing and Saving

**Status:** `IMPLEMENTED BUT NOT RUNTIME-TESTED`

- **Editing:** `ProfileForm` (File 143) is fully self-contained — dirty tracking, cancel, save, error display.
- **Saving:** `PATCH /api/profile` → Zod validates → `updateOwnProfile()` → Supabase update → returns fresh profile.
- **Verification:** Code inspection only. No save executed.

### 2.3 Avatar Upload, Replace, Remove

**Status:** `IMPLEMENTED BUT NOT RUNTIME-TESTED`

- **Upload:** `POST /api/profile/avatar` with multipart → magic bytes + size + MIME validation → upload to `profile-avatars/{userId}/{uuid}.{ext}` → signed URL → save to `avatar_url`.
- **Replace:** Same flow. **Orphan risk** — old file not deleted (BC-STORAGE-04).
- **Remove:** `DELETE /api/profile/avatar` lists `{userId}/` → removes all → sets `avatar_url = null`.
- **Verification:** Code inspection only. **Bucket existence unverified** (BC-STORAGE-01).

### 2.4 Profile Completion Calculations

**Status:** `IMPLEMENTED BUT NOT RUNTIME-TESTED`

- **Calculation:** `calculateProfileCompleteness()` (File 137) — pure function. 6 base + 4 role-specific fields. Fail-open when `roles` not provided.
- **Verification:** Code inspection only. No unit test exists.

### 2.5 Profile Preview

**Status:** `IMPLEMENTED BUT NOT RUNTIME-TESTED`

- **Implementation:** `ProfilePreview` (File 139) receives `PublicUserProfile` — never reads private fields even if present.
- **Build path:** `toPublicProfile()` in File 145 — explicit, no cast.
- **Verification:** Code inspection only. Not rendered.

### 2.6 Profile Visibility Settings

**Status:** `PARTIALLY IMPLEMENTED` (config works, enforcement blocked)

- **Config:** `ProfileVisibilitySettings` (File 141) saves to `profiles.profile_visibility`. Works.
- **Enforcement:** Blocked by BC-PROFILE-04 — no `profiles_select_public` RLS policy. Cross-user reads return 0 rows regardless of setting.
- **UI honesty:** Component discloses enforcement gap per-option via caveats. Correct UX.
- **Verification:** Code inspection only.

### 2.7 Role-Aware Profile Information

**Status:** `PARTIALLY IMPLEMENTED`

- **Roles data:** Lives in `user_roles` table (migration 0002).
- **Profile-completion weighting:** `ProfileCompletionCard` supports optional `roles` prop — but File 145 does not pass it. All fields count for all users.
- **Missing dependency:** No `/api/auth/context` endpoint to fetch roles server-side for the page.
- **Verification:** Code inspection only.

### 2.8 Authentication and Ownership Enforcement

**Status:** `IMPLEMENTED BUT NOT RUNTIME-TESTED`

- **Auth:** Every API route calls `supabase.auth.getUser()`. No caller-supplied user id anywhere.
- **Ownership:** RLS `profiles_select_self` + `profiles_update_self` enforce at DB. Storage policies enforce path ownership.
- **Verification:** Code inspection only. RLS policies **defined** but **not confirmed applied** (BC-DB-01).

### 2.9 Data Validation and Synchronization

**Status:** `IMPLEMENTED BUT NOT RUNTIME-TESTED`

- **Validation:** Zod `ProfileUpdateSchema.strict()` server-side. DB CHECK constraints as second layer.
- **Sync:** Single source of truth — `load.profile` in File 145. All components re-render on change. No parallel state.
- **Verification:** Code inspection only.

### 2.10 Responsive and Accessible Settings Interface

**Status:** `IMPLEMENTED BUT NOT RUNTIME-TESTED`

- **Responsive:** All components use `grid sm:grid-cols-2` collapse patterns. `max-w-3xl` centered.
- **Accessibility:** Semantic HTML, `<label htmlFor>`, `aria-describedby`, `role="alert"`, `role="status"`, `role="progressbar"`, `aria-expanded`, `aria-controls`, `focus-visible:ring-2`, `motion-reduce:transition-none`.
- **Verification:** Code inspection only. Not screen-reader tested, not keyboard-flow tested.

**Summary of acceptance review:**

| Status | Count |
| :--- | :--- |
| `VERIFIED` (runtime) | **0** |
| `IMPLEMENTED BUT NOT RUNTIME-TESTED` | 7 |
| `PARTIALLY IMPLEMENTED` | 2 (visibility enforcement, role-aware fields) |
| `BLOCKED` | 1 (visibility enforcement as a whole) |

---

## Section 3 — Blocker Reconciliation

### 3.1 Resolved Blockers (with evidence)

| ID | Original Problem | Resolution | Evidence |
| :--- | :--- | :--- | :--- |
| **BC-UI-02** | `AvatarUploader` not integrated | File 145 composes `<AvatarUploader currentUrl={profile.avatarUrl} name={profile.displayName} onAvatarChange={handleAvatarChange} />` | Code inspection of File 145 |
| **BC-PROFILE-01** | Service/validation/type compatibility uncertain | All types cross-checked — match. `ProfileUpdateSchema` fields match `UserProfile` fields match DB columns. | Inspection of Files 128, 129, 130, 143 |

**Two blockers resolved. Both resolved by code inspection — neither runtime-verified.**

### 3.2 Unresolved Blockers Requiring Database/Infrastructure Work

| ID | Description | Required Action | Priority |
| :--- | :--- | :--- | :--- |
| **BC-DB-01** | Migrations 0002/0003/0004 unconfirmed applied | `supabase db push` | **Critical** |
| **BC-DB-02** | `profiles_select_public` RLS policy missing | New migration | **High** |
| **BC-STORAGE-01** | Bucket existence unverified | SQL query after migration | **Critical** |
| **BC-PROFILE-04** | Visibility enforcement inert | Same as BC-DB-02 | **High** |
| **BC-PRIVACY-01** | Visibility config vs enforcement gap | Same as BC-DB-02 | **High** |

### 3.3 Unresolved Blockers Requiring Live Supabase Testing

| ID | Description | Required Test |
| :--- | :--- | :--- |
| **BC-API-01** | API auth enforced | Call `GET /api/profile` without session → expect 401 |
| **BC-STORAGE-02** | Signed URL TTL | Upload → check `avatar_url` starts with `https://...supabase.co/storage/v1/object/sign/...` |
| **BC-STORAGE-03** | No `sharp` re-encoding | Upload polyglot file → observe (documented risk) |
| **BC-STORAGE-04** | Orphan on replace | Upload twice → check bucket contains 2 files (undesired, documented) |
| **BC-PROFILE-03** | `roles` not passed | No dependency test — requires `/api/auth/context` |

### 3.4 Unresolved Blockers Requiring Manual Browser Testing

| ID | Description | Required Test |
| :--- | :--- | :--- |
| **BC-DB-03** | No test users | Sign up via `/register`, confirm email, sign in |
| **BC-UI-01** | No dashboard layout | Navigate to `/settings/profile` unauth → confirm redirect |
| **BC-TEST-01** | No automated test suite | Smoke test 10 workflows manually |

### 3.5 Blockers Preventing Next Development Phase

| ID | Impact on next phase |
| :--- | :--- |
| **BC-DB-01** | Blocks any dashboard feature that queries DB |
| **BC-PROFILE-04** | Blocks public profiles, professional directories, EngiConnect discovery |
| **Role → permission mapping** | **Blocks every dashboard, admin panel, and division feature** |
| **BC-UI-01** | Dashboard shell missing — every future page will repeat the same client-side 401 workaround |

---

## Section 4 — Final Decision

### Milestone Status

**`PARTIALLY COMPLETE`**

### Reasoning

**Why not `COMPLETE`:**

- **Zero workflows are runtime-verified.** No test user exists. No migration is confirmed applied. No save, upload, or delete has occurred. No cross-user isolation has been tested.
- **Visibility enforcement is inert.** Config saves correctly, but `profileVisibility = 'members'` / `'public'` has no cross-user effect (BC-PROFILE-04).
- **No automated tests exist.** No `tsc --noEmit`, no `npm run lint`, no `npm run build`, no unit tests.
- **Role-aware fields not active.** `roles` never passed to completion card (BC-PROFILE-03).

**Why not `BLOCKED`:**

- **All code exists and is coherent.** No file is missing. No API is unwritten. No migration is unfinished.
- **All types are compatible.** All props match across components.
- **All state flows are correct** by inspection.
- **No structural rewrite required** before testing. Only operational steps (apply migrations, create user, run tests) remain.

**Why not `NOT IMPLEMENTED`:**

- The module is functional code, not aspiration. Every component, API, migration, and type exists and is internally consistent.

### Precise List of Outstanding Work

**Operational (required to advance to `COMPLETE`):**

1. **Apply migrations** (BC-DB-01):
   - `supabase db push`
   - Verify: `select table_name from information_schema.tables where table_schema = 'public'`
   - Expect: `profiles`, `user_roles`, `conversations`, `messages`, etc.

2. **Verify bucket** (BC-STORAGE-01):
   - `select id, public, file_size_limit, allowed_mime_types from storage.buckets where id = 'profile-avatars'`
   - Expect: 1 row, `public = false`, `file_size_limit = 5242880`, 3 MIME types.

3. **Verify RLS policies:**
   - `select policyname from pg_policies where schemaname = 'public' and tablename = 'profiles'`
   - Expect: `profiles_select_self`, `profiles_update_self`.
   - `select policyname from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname like 'profile_avatars_%'`
   - Expect: 4 policies.

4. **Create test user:**
   - Sign up via `/register` → confirm email → sign in via `/login`.

5. **Run TypeScript check:**
   - `npx tsc --noEmit` — record pass/fail.

6. **Run lint:**
   - `npm run lint` — record pass/fail.

7. **Run build:**
   - `npm run build` — record pass/fail. Address Suspense warning if present (BC-123-01).

8. **Smoke test the page:**
   - Load `/settings/profile`.
   - Verify: overview, completion card (0–40%), avatar uploader, form populated, 3 visibility options, preview toggle.
   - Edit `displayName` → Save → confirm success banner + completion updates.
   - Upload JPEG → confirm avatar appears + preview updates.
   - Change visibility to `private` → Save → confirm caption updates.
   - Refresh → confirm all persist.

9. **Test RLS isolation:**
   - Create a second user.
   - User A: set visibility to `public`.
   - User B: attempt `select * from profiles where id = '<user-a-id>'` → expect 0 rows (BC-PROFILE-04 currently blocks; policy needed).

10. **Test 401 handling:**
    - Sign out. Navigate to `/settings/profile` → confirm redirect to `/login?next=/settings/profile`.

**Architectural (deferred to next phase):**

11. **`profiles_select_public` RLS migration** (BC-DB-02) — unlocks visibility enforcement.
12. **`/api/auth/context` endpoint** (BC-PROFILE-03) — unlocks role-aware completion.
13. **Dashboard layout** (BC-UI-01) — replaces client-side 401 workaround with server-side `requireAuth()`.
14. **`sharp` re-encoding** (BC-STORAGE-03) — hardens avatar upload.
15. **Old avatar cleanup on replace** (BC-STORAGE-04) — eliminates orphaned files.
16. **Signed URL refresh mechanism** (BC-STORAGE-02) — 365-day TTL problem.
17. **Test suite** (BC-TEST-01) — Vitest + RTL + RLS tests.

---

## Section 5 — Security and Testing Limitations

### What is verified by inspection

- **Type-safe exclusion of private fields** — `PublicUserProfile` structurally narrower, `toPublicProfile()` explicit, `ProfilePreview` never reads private fields.
- **Server-side auth enforcement** — every API calls `auth.getUser()`; no caller-supplied user id.
- **Zod strict validation** — `.strict()` blocks privileged field injection (`role`, `is_admin`, `id`, etc.).
- **RLS policies defined** — `profiles_select_self`, `profiles_update_self`, storage ownership policies.

### What is not verified

- **RLS policies actually applied** — migration status unknown.
- **Storage bucket exists** — unverified.
- **Cross-user isolation** — not tested.
- **Signed URLs work** — not tested.
- **401 rejection** — not observed.
- **Zod rejection of malicious payload** — not observed.
- **Screen reader announcement** — not tested.
- **Keyboard navigation** — not tested.
- **Mobile rendering** — not tested.

### Security statement

**This milestone has zero runtime security evidence.** Every claim of "enforces auth" or "blocks private field exposure" is a claim of *code intent*, not *tested behavior*. Do not present this module to real users without first completing the operational checklist in Section 4.

---

## Section 6 — Readiness for Next Phase

### Is the profile module ready for the next development phase?

**Conditionally, yes.**

The profile module's **code is complete**. No further code needs to be written for the profile settings experience to function, assuming the operational checklist in Section 4 is completed.

**What "ready" means here:**

- ✅ The profile module will not block the next phase if you stop writing profile code.
- ✅ The next phase can build on the current profile interfaces (types, components, APIs) without rework.
- ❌ The next phase **will not benefit from the profile module's runtime correctness** — because that correctness has not been established.

**What "not ready" would mean:**

- ❌ If the profile module needs significant rework during next-phase testing, the next phase will be impacted.
- ❌ If cross-user visibility is required by the next phase (e.g. professional directories, EngiConnect), BC-PROFILE-04 **must** be resolved first.

### Recommended Next Development Milestone

**Two options, ranked:**

**Option A (recommended): Close the profile milestone operationally.**

Execute the 10-item operational checklist. Convert every `IMPLEMENTED BUT NOT RUNTIME-TESTED` claim to `VERIFIED` or identify what failed.

**Why first:** You cannot confidently build the dashboard on top of a module with no runtime evidence. One hour of testing eliminates 20+ unverified claims.

**Option B: Move to the role → permission mapping.**

The **single largest unresolved decision** in the project. Every future dashboard, admin panel, and division feature depends on it.

**The profile module can be closed without this** — because the profile settings page only checks identity (not permissions). But every subsequent module (dashboards, admin, EngiConnect, professional directories, supplier catalogues) **requires** permission checks to work.

**The role → permission mapping is now 25 files of deferral.** It is no longer the "next phase" — it is the **blocker for the next phase**.

### Recommended sequence

1. **Operator:** Run the 10-item operational checklist from Section 4. Document each result in the running `docs/DEVELOPMENT_LOG.md`.
2. **Operator:** Report the results of steps 5–7 (`tsc`, `lint`, `build`) in this session. If any fails, we fix in a single small patch file.
3. **Architect (you):** Decide the role → permission mapping (Option A / B / C).
4. **Architect (me):** Write `supabase/migrations/0005_profiles_select_public.sql` + `lib/auth/role-permissions.ts` (or the equivalent you chose) as the first two files of the next module.
5. **Then:** Build the dashboard layout (`app/(dashboard)/layout.tsx`) with `requireAuth()`.
6. **Then:** Build the first dashboard page (`app/(dashboard)/page.tsx`) with `ProfileCompletionCard` + role-aware widgets.
7. **Then:** Proceed to the 8 divisions (Engineering, Construction, Supply, Properties, Legal, Digital, Academy, EngiConnect).

---

## Section 7 — Completion Report

**1. Final milestone status:**

`PARTIALLY COMPLETE`

- **Code complete:** 12 files, all five components composed, all APIs written, all migrations defined, all types consistent.
- **Runtime evidence:** Zero.
- **Enforcement:** Partial — config works, cross-user enforcement blocked.

**2. Verified capabilities:**

**By code inspection:**

- Types are consistent across all files.
- Props match between File 145 and all five components.
- State flow is coherent (single source of truth: `load.profile`).
- Zod validation covers every field.
- RLS policies are defined for all tables.
- Storage policies enforce path ownership.
- `PublicUserProfile` excludes private fields, and `ProfilePreview` doesn't reference them.

**By runtime evidence:**

- **Nothing.**

**3. Outstanding blockers:**

- **20 total blockers** — 5 critical, 5 high, 6 medium, 4 low.
- **3 newly introduced by this closure review** — BC-TEST-01 (no test suite), BC-BUILD-01 (`tsc --noEmit` never run), BC-LINT-01 (`npm run lint` never run).
- **2 resolved** — BC-UI-02 (AvatarUploader integrated), BC-PROFILE-01 (types verified compatible).

**4. Security and testing limitations:**

**Security:**

- All claims are code-inspection based. Zero runtime security evidence.
- Cross-user isolation not tested.
- Auth rejection paths not tested.
- RLS policy effectiveness not tested.
- Signed URL security not tested.

**Testing:**

- No automated tests exist.
- No `tsc --noEmit`, `npm run lint`, or `npm run build` executed in any file's report.
- No browser smoke test performed.

**5. Whether profile settings are ready for the next phase:**

**The code is ready. The evidence is not.**

- **For continued development:** Yes — the interfaces are stable and internally consistent. The next phase can build on them.
- **For real user exposure:** No — without the operational checklist completed, the module has zero runtime guarantees.
- **For closing this milestone formally:** No — the acceptance criteria explicitly require verification, and none has occurred.

**6. Recommended next development milestone:**

**Two-track recommendation:**

**Track A (operational, needed now):** Execute the 10-item operational checklist to convert the profile module from `PARTIALLY COMPLETE` to `COMPLETE`. One hour of work. High leverage.

**Track B (architectural, needed next):** Resolve the role → permission mapping. This has been flagged 25 times across 25 files. It blocks every dashboard, admin panel, and division feature. It is now the **single largest deferral** in the project.

**My strong recommendation: do Track A first (1 hour), then Track B (30-second decision + ~15 minutes of file writing).**

Then the profile milestone can be **closed**, and the dashboard phase can begin.

---

**END OF DOCUMENT**