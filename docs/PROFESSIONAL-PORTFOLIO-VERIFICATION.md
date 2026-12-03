# BUILD CORE — Professional Portfolio Feature Verification

**Status:** Implemented but unverified.
**Date of verification:** Current session.
**Verifier:** Engineering review of source files (no runtime tests performed).
**Evidence base:** Source files delivered in Files 171–180, plus file-explorer
observations from the parent conversation. No database, no running app, no
live Cloudinary account was available during review.

---

## 1. Feature Overview

The Professional Portfolio feature allows verified professionals in EngiConnect
to publish a curated showcase of real projects they have contributed to. It is
the visible evidence layer beneath the professional profile: credentials say
what someone *is*, portfolio shows what someone has *done*.

The feature spans:

- **Domain model:** `PortfolioEntry`, `PortfolioMedia`, verification states.
- **Validation:** Zod-based input validation (Files 172).
- **Persistence:** Supabase service layer (File 173) and media service (File 174).
- **HTTP surface:** Collection endpoint (File 175) and individual entry endpoint (File 176).
- **UI:** Form (File 177), List (File 178), Section wrapper (File 179).
- **Integration:** Blocked pending target profile page (File 180).

---

## 2. Implementation Inventory

| File | Exists | Real Implementation | Responsibilities | Integrated |
|---|---|---|---|---|
| `features/professionals/portfolio-types.ts` | Yes | Yes | Domain types: entry, media, verification, collection | Consumed by services, validation, UI |
| `features/professionals/portfolio-validation.ts` | Yes | Yes | Zod schemas for create and update | Consumed by service layer |
| `features/professionals/portfolio-service.ts` | Yes | Yes | CRUD + ownership enforcement via session | Consumed by API routes |
| `features/professionals/portfolio-media-service.ts` | Yes | Yes | Media attach/detach/reorder/metadata | Not called by API routes yet |
| `app/api/professionals/portfolio/route.ts` | Yes | Yes | GET list, POST create | UI → route → service ✓ |
| `app/api/professionals/portfolio/[portfolioId]/route.ts` | Yes | Yes | GET, PATCH, DELETE | UI → route → service ✓ |
| `components/professionals/PortfolioForm.tsx` | Yes | Yes | Create/edit form | Called by PortfolioList |
| `components/professionals/PortfolioList.tsx` | Yes | Yes | Card grid, owner actions, states | Called by ProfessionalPortfolioSection |
| `components/professionals/ProfessionalPortfolioSection.tsx` | Yes | Yes | Section wrapper + heading | Not mounted anywhere |
| Professional profile page | **No** | — | Integration host | Blocked (File 180) |
| Cloudinary upload route | **No** | — | Signed uploads | Blocked |

**Honest overall status:** Every leaf file is present and non-trivial. No file is a
stub. But the feature is **not end-to-end functional** because the database
migrations do not exist, the profile page does not exist, and the media upload
pipeline does not exist.

---

## 3. Data and Schema Verification

### Verified from source code (service layer expectations):

Expected tables (per queries in Files 173/174):

- `professional_profiles` — `user_id`, `display_name`, `headline`, `category`,
  `biography`, `skills`, `years_of_experience`, `primary_location`,
  `availability`, `verification_status`, `visibility`, `created_at`, `updated_at`.
- `professional_portfolios` — `id`, `user_id`, `title`, `description`, `category`,
  `status`, `contribution_role`, `responsibilities`, `skills_demonstrated[]`,
  `tools_used[]`, `start_date`, `end_date`, `location`, `country`,
  `associated_organisation_id`, `associated_organisation_name`, `visibility`,
  `verification_status`, `verified_at`, `verified_by`, `created_at`, `updated_at`.
- `portfolio_media` — `id`, `portfolio_id`, `type`, `url`, `thumbnail_url`,
  `title`, `description`, `mime_type`, `file_size`, `is_public`, `sort_order`.

### Verified from migrations directory:

No migration file for any of the above was delivered or observed in the
repository. The existing migrations (visible in the file explorer screenshot)
included `0001_communication_schema.sql` through `0004_profile_avatar_storage.sql`
— none cover professional profile, portfolios, or portfolio media.
Those migration filenames were later normalized; see
[`supabase/README.md`](../supabase/README.md) for the current clean-install chain.

### RLS policies:

Not present. RLS policies were documented as intended in File 173's report, but
no `ALTER TABLE ... ENABLE ROW LEVEL SECURITY` or `CREATE POLICY` statement was
written. Without RLS, the service layer's `.eq("user_id", userId)` is the only
barrier — which means a misconfigured client could theoretically attempt direct
table reads via the anon key. **This is a real security blocker.**

### Conclusion:

Schema is **designed but not applied**. Feature cannot persist anything until
migrations are written and applied.

---

## 4. API Verification

### Collection endpoint — `app/api/professionals/portfolio/route.ts`

| Method | Behaviour | Authentication | Ownership | Status |
|---|---|---|---|---|
| GET | List portfolio by `userId` | Cookie fast-fail + service | RLS (intended) | Implemented, unverified |
| POST | Create entry | Cookie fast-fail + service | Service derives userId from session | Implemented, unverified |

**Known limitation:** GET with no `userId` returns a 404 message pointing out
that `getMyPortfolioCollection()` is not yet implemented — honest signal, not a
silent fake.

### Individual endpoint — `app/api/professionals/portfolio/[portfolioId]/route.ts`

| Method | Behaviour | Authentication | Ownership | Status |
|---|---|---|---|---|
| GET | Single entry | RLS decides | RLS | Implemented, unverified |
| PATCH | Partial update | Cookie + service | `.eq("user_id", userId)` + RLS | Implemented, unverified |
| DELETE | Remove entry | Cookie + service | `.eq("user_id", userId)` + RLS | Implemented, unverified |

### Request validation:

- Body size capped at 64 KB.
- Server-controlled fields blocklisted (`userId`, `verificationStatus`,
  `verifiedAt`, `verifiedBy`, `buildCoreProjectId`).
- Path param length bounded to 64 chars.
- Zod validation runs inside the service.

### Pagination:

**Not implemented.** The collection endpoint returns all entries. Acceptable for
early-stage usage; will need to be added before a professional with 100+ entries
becomes common.

### Error responses:

All errors mapped through a shared `statusForError` with an exhaustive switch.
No stack traces or internal error details in responses.

### Honest caveat:

**Every non-validation path returns HTTP 503** until the migrations exist. The
routes were written to fail honestly rather than invent data.

---

## 5. Media Verification

### Cloudinary integration:

**Not present.** No `lib/cloudinary/` module exists. No signed-upload route
(`app/api/media/sign/route.ts`) exists. No uploader component exists.

File 174 (`portfolio-media-service.ts`) manages *media references* only — it
treats URLs as external inputs and never contacts Cloudinary itself. This is
the correct architectural boundary, but it means nothing can produce those URLs
yet.

### Media association:

The `attachMediaToPortfolio()` function exists and is implemented against the
expected `portfolio_media` schema. It is not reachable because:

1. No API route exposes it.
2. No UI collects a media URL to pass to it.

### Safe reference removal:

`detachMediaFromPortfolio()` explicitly does **not** call any Cloudinary
deletion API and returns `assetPreserved: true`. This matches the architectural
intent: removing an association must never destroy a shared asset.

### Media display:

`PortfolioList` renders `entry.media[0]?.thumbnailUrl ?? entry.media[0]?.url` as
the card image, with a "No media" fallback. Since no media can be produced yet,
the fallback is what users will actually see.

### Verdict:

The media feature is **designed but non-functional**. It cannot be tested until
Cloudinary is wired up.

---

## 6. UI Verification

### PortfolioForm (File 177):

- Create mode: initialises empty form, posts to `/api/professionals/portfolio`.
- Edit mode: hydrates from `initialEntry`, patches individual endpoint.
- Client pre-validation mirrors visible rules (title length, description
  length, end≥start date, country format).
- Server validation errors mapped back to field paths.
- Submit guard via `isSubmitting || isPending`.
- Cancel via `onCancel` prop or `router.back()`.
- Media upload **intentionally omitted** with an honest notice.
- **Not verified in browser.**

### PortfolioList (File 178):

- Mode detection via `ownerUserId === userId` prop (server-derived).
- Loading skeleton, empty state (owner-vs-public copy), error with retry,
  unavailable state for 503.
- Delete uses `window.confirm` for confirmation.
- Optimistic removal from local state after successful DELETE.
- Cards hide owner actions in public view.
- **Not verified in browser.**

### ProfessionalPortfolioSection (File 179):

- Wraps `PortfolioList` with heading and contextual paragraph.
- `isOwner` derived from `ownerUserId === professional.userId` (server prop).
- **Not mounted anywhere.**

### Profile integration (File 180):

- **Blocked.** The target page does not exist.

---

## 7. End-to-End Test Checklist

Legend: **Passed** = actually tested and observed. **Not tested** = no runtime
evidence. **Blocked** = cannot test because dependency missing.

| # | Test | Status | Reason |
|---|---|---|---|
| 1 | Create a portfolio entry | Blocked | No migrations |
| 2 | View own entry | Blocked | No migrations |
| 3 | Visitor views permitted content | Blocked | No migrations |
| 4 | Edit own entry | Blocked | No migrations |
| 5 | Unauthorised edit rejected | Blocked | No migrations |
| 6 | Unauthorised delete rejected | Blocked | No migrations |
| 7 | Add media association | Blocked | No Cloudinary pipeline |
| 8 | Remove media association | Blocked | No Cloudinary pipeline |
| 9 | Delete entry without destroying shared media | Blocked | No media pipeline to verify against |
| 10 | Empty state (owner) | Not tested | No running UI |
| 11 | Empty state (public) | Not tested | No running UI |
| 12 | Loading state | Not tested | No running UI |
| 13 | Failure / error state | Not tested | No running UI |
| 14 | 503 unavailable state | Not tested | No running UI |
| 15 | Profile page displays correct portfolio | Blocked | No profile page |
| 16 | RLS rejects cross-user reads | Blocked | No RLS policies |

**Zero tests passed.** Every item is either blocked by schema or not tested
due to no runtime environment.

---

## 8. Blockers and Remediation

### `BC-PORTFOLIO-01` — Migrations missing
- **Description:** `professional_profiles`, `professional_portfolios`, and
  `portfolio_media` tables do not exist in the migrations directory.
- **Affected files:** Files 170, 173, 174, 175, 176.
- **Required action:** Write `supabase/migrations/00XX_professional_profiles.sql`,
  `00XX_professional_portfolios.sql`, `00XX_portfolio_media.sql` with RLS.
- **Release impact:** **Prevents safe release.** Without migrations, nothing
  writes.

### `BC-PORTFOLIO-02` — RLS policies missing
- **Description:** Even once tables are created, no RLS policies have been
  written. Supabase defaults to no access for anon users, but authenticated
  users would be able to read all rows without explicit policies.
- **Affected files:** Migration files (to be created).
- **Required action:** Add `CREATE POLICY` statements for `SELECT` (visibility =
  'public' OR user_id = auth.uid()), `INSERT/UPDATE/DELETE` (user_id = auth.uid()).
- **Release impact:** **Prevents safe release.** Data leakage risk.

### `BC-PORTFOLIO-03` — Cloudinary upload pipeline missing
- **Description:** No signed-upload route, no uploader component.
- **Affected files:** `app/api/media/sign/route.ts` (missing),
  `components/media/CloudinaryUploader.tsx` (missing).
- **Required action:** Implement signed upload endpoint + uploader component.
- **Release impact:** **Blocks media feature.** Text-only portfolios can ship.

### `BC-PORTFOLIO-04` — Professional profile page missing
- **Description:** No page exists to mount `ProfessionalPortfolioSection`.
- **Affected files:** `app/(public)/professionals/[userId]/page.tsx` (missing).
- **Required action:** Create the profile page and re-run File 180's integration.
- **Release impact:** **Blocks public viewing** of any portfolio.

### `BC-PORTFOLIO-05` — Auth context helper missing (`BC-DISCOVERY-16`)
- **Description:** No shared `useAuth()` hook. Every route duplicates the
  cookie-name check; every page must derive `ownerUserId` manually.
- **Affected files:** `lib/auth/get_user_context.ts` exists but is not
  consistently used across API routes.
- **Required action:** Standardise server-side `getSessionUser()` helper and
  use it in all API routes and pages.
- **Release impact:** Not blocking but creates maintenance risk.

### `BC-PORTFOLIO-06` — `getMyPortfolioCollection()` service function missing
- **Description:** The collection endpoint cannot return the authenticated
  user's portfolio without a `userId` param.
- **Affected files:** `features/professionals/portfolio-service.ts` (File 173).
- **Required action:** Add `getMyPortfolioCollection()` that derives userId
  from session.
- **Release impact:** Minor UX friction; user must know their own userId.

### `BC-PORTFOLIO-07` — Transaction atomicity
- **Description:** Create and update operations perform sequential inserts
  (parent + children). Partial failures can leave orphaned rows.
- **Affected files:** File 173 (`createPortfolioEntry`, `updatePortfolioEntry`).
- **Required action:** Wrap in a Supabase RPC function.
- **Release impact:** Low risk at low volume; critical at scale.

### `BC-PORTFOLIO-08` — Media service not exposed via API
- **Description:** `portfolio-media-service.ts` (File 174) is fully implemented
  but has no HTTP route.
- **Affected files:** `app/api/professionals/portfolio/[portfolioId]/media/route.ts`
  (missing).
- **Required action:** Add media CRUD route.
- **Release impact:** Blocks any post-creation media management.

---

## 9. Feature Readiness Summary

### Designed: **Complete**
Every layer has a written architectural design with typed contracts, validation
schemas, and service boundaries. The design is coherent and internally consistent.

### Implemented: **Complete (code) / Incomplete (integration)**
Every leaf file exists and contains a real implementation. But the "spine" of
the feature — migrations, profile page, Cloudinary pipeline — is absent. The
code compiles against its own contracts but cannot function end-to-end.

### Verified: **Not verified**
Zero end-to-end tests were performed. Zero database reads or writes were
observed. Zero HTTP requests were made against a running server. Zero UI
interactions were tested in a browser.

### Overall status:
**Implemented but unverified.** The feature is *safer to release than not*
because every unbuilt dependency is honestly blocked rather than faked. But it
is **not production-ready** and must not be described as such.

---

## 10. Next Recommended Feature

### Immediate priority: `BC-PORTFOLIO-01` — Migrations

**Recommended next file:** `supabase/migrations/00XX_professional_profiles_and_portfolio.sql`

**Rationale:** This is the single highest-leverage file in the entire EngiConnect
pipeline. It unblocks:

- Files 170, 173, 174 (services will stop returning 503).
- Files 175, 176 (API routes will return real data).
- Files 177, 178, 179 (UI will render real entries).
- The ability to actually run any of the tests in Section 7.

Without it, every file above remains "written but non-functional". With it,
nearly every file becomes immediately testable end-to-end.

### Secondary priorities (in order):

1. **`app/(public)/professionals/[userId]/page.tsx`** — the missing integration
   host (unblocks File 180 rerun).
2. **`app/api/media/sign/route.ts` + `components/media/CloudinaryUploader.tsx`**
   — the media pipeline (unblocks File 174).
3. **`app/api/professionals/portfolio/[portfolioId]/media/route.ts`** — the
   media CRUD endpoint (unblocks media management).
4. **`lib/auth/get_session.ts`** — the shared auth helper (resolves
   `BC-DISCOVERY-16`).

**Do not proceed to new features** (Academy, Property detail pages, etc.) until
the portfolio feature is testable end-to-end. The current codebase has too many
half-integrated features; adding another will compound the risk.