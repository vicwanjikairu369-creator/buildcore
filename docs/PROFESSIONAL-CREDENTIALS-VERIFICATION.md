# BUILDCORE — Professional Credential Verification Audit

**Status:** Implemented but unverified.
**Date of audit:** Current session.
**Auditor:** Engineering review of source files (no runtime tests performed).
**Evidence base:** Source files delivered in Files 182–190, plus file-explorer
observations from the parent conversation. No database, no running app, no
live storage account, no admin account was available during audit.

---

## Executive Summary

The credential system is **architecturally complete but operationally blocked.**
Every leaf file exists with a real implementation. The security boundaries
(ownership, reviewer authorization, evidence privacy, verification forgery
defence) are designed with multiple independent layers. However:

- **No database schema exists.** Every non-validation path returns 503.
- **No reviewer workflow exists.** `ReviewerGuard` has no implementation.
- **No storage bucket exists.** Evidence cannot be uploaded or retrieved.
- **No admin UI exists.** The review queue and review decision endpoints
  are unimplemented.
- **No integration host exists.** The credentials section cannot be mounted
  on a profile page because no profile page exists.
- **One self-reported bug is present in File 189** (`canEdit` gate omits
  `"submitted"`).

**Verdict:** Design complete. Implementation complete. **Verification zero.**
Not safe to release to any user — even a tester — because every write path
returns 503 and every read path returns either 503 or a config notice.

---

## 1. Credential Submission

| Aspect | Status | Evidence |
|---|---|---|
| Required field validation | Implemented, unverified | `credentialSubmissionSchema` (File 183) validates category, name, issuer, dates, evidenceIds |
| Initial credential status | Implemented, unverified | `submitCredential` hardcodes `verification_status: "unverified"` (File 184) |
| Owner assignment | Implemented, unverified | `submitCredential` derives `user_id` from `supabase.auth.getUser()` — never from client |
| Duplicate submission handling | Missing | No deduplication logic exists. A professional can submit the same credential twice. |
| Client cannot mark verified | Implemented, unverified | Triple-layer defence: route blocklist (File 186) + Zod preprocessor (File 183) + service hardcode (File 184) |
| Storage of submission | **Blocked** | No `professional_credentials` migration exists — every call returns 503 |

**Note:** The service forces `verification_status: "unverified"` on insert
regardless of what the client sends. Even if a client tried to submit
`verificationStatus: "verified"`, three independent layers reject it.

---

## 2. Credential Management

| Aspect | Status | Evidence |
|---|---|---|
| Owner can list their own credentials | Implemented, unverified | `listMyCredentials` (File 184) → `GET /api/professionals/credentials` (File 186) |
| Owner can retrieve a single credential | Implemented, unverified | `getCredential` (File 184) → `GET .../[credentialId]` (File 187) |
| Owner can update an editable credential | Implemented, unverified | `updateCredential` (File 184) → `PATCH .../[credentialId]` (File 187). State-gated: only `unverified`/`rejected`. |
| Owner can withdraw a credential | Implemented, unverified | `withdrawCredential` (File 184) → `DELETE .../[credentialId]` (File 187). Uses `rejected` as proxy; audit trail preserved. |
| Ownership enforcement | Implemented, unverified | Every mutation uses `.eq("user_id", userId)` where userId is session-derived |
| Editing blocked when under_review/verified | Implemented, unverified | `updateCredential` returns `illegal-transition` (File 184) |
| Editing resets verified status | Implemented, unverified | `updateCredential` hardcodes `verification_status: "unverified"` on success |
| Hard-delete (GDPR erasure) | Missing | Withdraw leaves the row; no mechanism for permanent deletion |
| Pagination | Missing | List returns all credentials; acceptable at small scale |

**UI bug flagged:** `CredentialList.tsx` (File 189) `canEdit` gate omits the
`"submitted"` status. Users cannot edit a credential immediately after
submission — only after a reviewer rejects it. This is a **UX bug, not a
security bug** (server-side state gating is correct). Fix: add `"submitted"`
to the `canEdit` union in File 189.

---

## 3. Evidence and Storage

| Aspect | Status | Evidence |
|---|---|---|
| Evidence type allowlist | Implemented, unverified | `ALLOWED_EVIDENCE_KINDS` (File 185): `certificate-scan`, `issuer-letter`, `supporting-document` |
| Evidence metadata model | Implemented, unverified | `CredentialEvidencePrivate` (File 182) |
| Attach evidence to credential | Implemented, unverified | `addEvidenceToCredential` (File 185) |
| Remove evidence association | Implemented, unverified | `removeEvidenceFromCredential` (File 185) — does not delete underlying storage |
| Signed URL retrieval | **Blocked** | No `EvidenceStorageProvider` implementation exists. `getEvidenceSignedUrl` returns `forbidden`. |
| Upload pipeline | **Missing** | No `/api/media/credential-evidence/upload/route.ts`, no `CredentialEvidenceUploader.tsx` |
| Storage bucket | **Missing** | No credential-evidence bucket migration; only `profile_avatar_storage` exists (per `20261201115500_profile_avatar_storage.sql`) |
| Cloudinary integration | **Missing** | No Cloudinary client, no folder configuration, no signed-upload route |
| `storageRef` forgery defence | Implemented, unverified | Optional `provider.verifyRefExists()` check in File 185. Without a provider, this is bypassed. |
| Post-review evidence freeze | Implemented, unverified | `addEvidenceToCredential` and `removeEvidenceFromCredential` both reject when status ∈ {`under_review`, `verified`} |

**Key gap:** Evidence can be *associated* by ID (once a row exists), but
nothing in the codebase produces a `storageRef`. The client cannot upload a
file, and the service cannot retrieve one. Evidence is metadata-only today.

---

## 4. Verification Workflow

| Aspect | Status | Evidence |
|---|---|---|
| Reviewer permission interface | Implemented, unverified | `ReviewerGuard` interface (File 184) |
| Reviewer permission implementation | **Missing** | No `lib/auth/roles.ts` implementing `ReviewerGuard` |
| List pending credentials for review | Implemented, unverified | `listCredentialsForReview(guard)` (File 184) — returns `forbidden` if no guard |
| Record review decision | Implemented, unverified | `reviewCredential(input, guard)` (File 184) |
| Reviewer cannot review own credential | Implemented, unverified | Check `current.user_id === reviewerId` → `forbidden` (File 184) |
| Illegal transition blocking | Implemented, unverified | `isLegalDecisionTransition` (File 183) — e.g., `submitted → expired` is rejected |
| Audit trail | Implemented, unverified | `credential_reviews` insert on every decision (File 184) |
| Admin review API endpoints | **Missing** | No `app/api/admin/credentials/*` routes exist |
| Admin review UI | **Missing** | No review queue component exists |
| Expiry automation | **Missing** | No scheduler/cron to auto-expire credentials past `expiry_date`. `expired` status exists but must be set manually. |
| Renewal flow | **Missing** | No mechanism for a professional to re-submit an expired credential |

**Key gap:** The reviewer workflow exists as a typed contract and a guarded
service function. Nothing invokes it. There is no path from "credential
awaiting review" to "credential verified" that a human reviewer can actually
take today.

---

## 5. Profile Integration

| Aspect | Status | Evidence |
|---|---|---|
| Credentials section component | Implemented, unverified | `ProfessionalCredentialsSection` (File 190) |
| Credential list component | Implemented, unverified | `CredentialList` (File 189) |
| Credential form component | Implemented, unverified | `CredentialForm` (File 188) |
| Professional profile page | **Missing** | No `app/(public)/professionals/[userId]/page.tsx` |
| Owner dashboard page | **Missing** | No `app/(dashboard)/credentials/page.tsx` |
| Section mounted anywhere | **Missing** | `ProfessionalCredentialsSection` is imported by zero pages |
| Public visibility filtering | Implemented, unverified | `listPublicCredentials` filters to `verified`/`expired` (File 184). `CredentialList` filters defensively again. |
| Status badge accessibility | Implemented, unverified | Text + colour + shape (dot ○◐●✕◌) per status (File 189) |
| Owner actions in public mode | Implemented, unverified | `isOwner = false` suppresses all management actions (File 189) |

**Key gap:** Even if the migration existed, no user could reach this UI. There
is nowhere to mount the section.

---

## 6. Security and Data Integrity

| Aspect | Status | Evidence |
|---|---|---|
| Authentication on all mutations | Implemented, unverified | `supabase.auth.getUser()` in every service function |
| Ownership check via session | Implemented, unverified | `userId` never accepted from client (Files 184/185/186/187) |
| RLS policies | **Missing** | No policies written for `professional_credentials`, `credential_evidence`, `credential_reviews` |
| Client-forged `verificationStatus` rejected | Implemented, unverified | Triple defence (route, Zod, service) |
| Client-forged `userId` rejected | Implemented, unverified | Route blocklists + service derivation |
| Client-forged `reviewerUserId` rejected | Implemented, unverified | Route blocklists (Files 186/187) |
| Public mode leaks evidence | Implemented, unverified | `publicToPrivateAdapter` fills `evidence: []` and `reviews: []` |
| Public mode leaks reviewer notes | Implemented, unverified | `StatusExplanation` returns `null` when `!isOwner` |
| Public mode leaks registration numbers | Implemented, unverified | `CredentialCard` gates on `isOwner` |
| Existence leakage of pending credentials | Implemented, unverified | `getCredential` returns `not-found` (not `forbidden`) for non-owner pending reads |
| SQL injection via `credentialId` | Implemented, unverified | Length bounded to 64 chars; Supabase client uses parameterised queries |
| Rate limiting | **Missing** | No rate limiting on submission, review, or evidence endpoints |
| CSRF protection | Implemented by framework | Next.js Server Actions and Next.js route handlers use same-origin cookie auth; no additional CSRF token needed for standard flows |
| Logging of sensitive data | Implemented, unverified | `console.error` calls include only error messages, never evidence URLs or PII |

**Critical gap:** RLS is absent. Even though the service layer enforces
`.eq("user_id", userId)`, a direct database client (e.g., a compromised
`NEXT_PUBLIC_SUPABASE_ANON_KEY` used against the REST API) would bypass the
service and read all rows. **This is a real data-leakage blocker.**

---

## 7. End-to-End Test Checklist

Legend: **Passed** = observed. **Not tested** = no runtime environment.
**Blocked** = dependency missing.

| # | Test | Status | Reason |
|---|---|---|---|
| 1 | Professional submits a credential | Blocked | No migration |
| 2 | Credential stored with correct owner | Blocked | No migration |
| 3 | Credential starts in correct initial status | Blocked | No migration |
| 4 | Professional can view their own credential | Blocked | No migration |
| 5 | Another professional cannot access/modify it | Blocked | No migration + no RLS |
| 6 | Invalid submission rejected | Not tested | No runtime; source analysis suggests correct |
| 7 | Client cannot assign verified status | Not tested | Triple-defence trace suggests correct, but unverified |
| 8 | Private evidence not publicly accessible | Blocked | No storage bucket |
| 9 | Public profile shows only permitted info | Blocked | No profile page |
| 10 | Editing follows correct review rules | Not tested | Source analysis suggests correct |
| 11 | Withdrawal handles evidence safely | Blocked | No migration |
| 12 | Reviewer-only actions require proper authorization | Blocked | No `ReviewerGuard` implementation |

**Zero tests passed.** Zero tests could even be attempted. Every path
requires either a database, a storage bucket, an admin user, or a mounted
page — none of which exist.

---

## 8. Blockers and Remediation (Prioritised)

### Critical

**`BC-CRED-01` — RLS policies missing on credential tables**
- **Affected:** `professional_credentials`, `credential_evidence`, `credential_reviews`
- **Why it matters:** Without RLS, a leaked anon key would expose all credentials. Service-layer `.eq("user_id", userId)` is bypassed by direct REST access.
- **Action:** Write `CREATE POLICY` statements in the migration.

**`BC-CRED-02` — No database migrations at all**
- **Affected:** Files 181–190 (ten consecutive files)
- **Why it matters:** Every non-validation path returns 503. Nothing persists.
- **Action:** Write `supabase/migrations/00XX_professional_credentials.sql`, `00XX_credential_evidence.sql`, `00XX_credential_reviews.sql`.

### High

**`BC-CRED-03` — No reviewer workflow implementation**
- **Affected:** `lib/auth/roles.ts` (missing), `app/api/admin/credentials/route.ts` (missing), `app/api/admin/credentials/[credentialId]/review/route.ts` (missing)
- **Why it matters:** Credentials can be submitted but never verified. The feature is half-functional.
- **Action:** Implement `ReviewerGuard` (via `has_role()` in the migration), then the admin API endpoints, then an admin review queue UI.

**`BC-CRED-04` — No evidence upload pipeline**
- **Affected:** `app/api/media/credential-evidence/upload/route.ts` (missing), `components/professionals/CredentialEvidenceUploader.tsx` (missing), storage bucket (missing)
- **Why it matters:** Credentials can be submitted without evidence — reviewers cannot verify anything.
- **Action:** Configure a Supabase Storage bucket (`credential-evidence`), write signed-upload route, build uploader component, implement `EvidenceStorageProvider`.

**`BC-CRED-05` — No integration host (profile page)**
- **Affected:** `app/(public)/professionals/[userId]/page.tsx` (missing)
- **Why it matters:** `ProfessionalCredentialsSection` cannot be mounted anywhere.
- **Action:** Build the professional profile page (this is File 180's blocker, and now File 190's blocker too).

### Medium

**`BC-CRED-06` — `canEdit` bug in `CredentialList.tsx`**
- **Affected:** `components/professionals/CredentialList.tsx` (File 189)
- **Why it matters:** Freshly submitted credentials cannot be edited (UX bug, not security).
- **Action:** Add `"submitted"` to the `canEdit` union. One-line fix.

**`BC-CRED-07` — No expiry automation**
- **Affected:** No scheduler/cron for auto-expiring credentials past `expiry_date`.
- **Why it matters:** Verified credentials may remain marked "verified" after they've expired.
- **Action:** Implement a scheduled job (Vercel Cron or Supabase pg_cron) that scans credentials with `expiry_date < now()` and `verification_status = 'verified'` and transitions them to `'expired'`.

**`BC-CRED-08` — No hard-delete / GDPR erasure**
- **Affected:** `withdrawCredential` in File 184
- **Why it matters:** Users cannot request permanent deletion of their data.
- **Action:** Add a `purgeCredential()` admin-only function + retention policy documented in the migration.

### Low

**`BC-CRED-09` — No duplicate submission handling**
- **Affected:** `submitCredential` (File 184)
- **Why it matters:** A professional can submit the same credential multiple times, creating redundant rows.
- **Action:** Add a UNIQUE constraint on `(user_id, name, issuer_name, issue_date)` OR a service-level check.

**`BC-CRED-10` — No rate limiting**
- **Affected:** Files 186, 187
- **Why it matters:** A malicious user could spam submissions.
- **Action:** Add rate limiting at the middleware or route level (e.g., Upstash, Vercel KV).

**`BC-CRED-11 — No shared auth helper (`BC-DISCOVERY-16` inherited)**
- **Affected:** Files 186, 187, 175, 176, 174, 173, 170
- **Why it matters:** `looksAuthenticated()` is duplicated across 5+ routes.
- **Action:** Build `lib/auth/get_session_user.ts` and replace duplicated checks.

---

## 9. Feature Readiness

### Designed: ✅ Complete
Every layer has a written architectural design with typed contracts, validation schemas, service boundaries, and UI composition. The design is coherent and internally consistent.

### Implemented: ⚠️ Complete (code) / Incomplete (integration)
Every leaf file exists with a real implementation. But the "spine" — migrations, RLS, reviewer workflow, evidence pipeline, profile page — is absent.

### Verified: ❌ Not verified
Zero end-to-end tests were performed. Zero HTTP requests were made against a running server. Zero database reads or writes were observed. Zero UI interactions were tested in a browser.

### Overall: **Implemented but unverified. Not production-ready.**

The feature is safe to *keep building on* because every missing dependency is honestly blocked (no fake data, no stub-that-returns-success). It is not safe to ship because a real user would see HTTP 503 the moment they try to save a credential.

---

## 10. Next Recommended Task

**`supabase/migrations/00XX_professional_credentials.sql`** — this single file unblocks Files 181–190 (ten consecutive files, plus File 170's professional profile service). It must include:

1. `professional_credentials` table:
   - `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`
   - `user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE`
   - `category TEXT NOT NULL`
   - `name TEXT NOT NULL`
   - `issuer_name TEXT NOT NULL`
   - `issuer_company_id UUID NULL`
   - `issuer_country TEXT NULL`
   - `registration_number TEXT NULL`
   - `issue_date DATE NULL`
   - `expiry_date DATE NULL`
   - `verification_status TEXT NOT NULL DEFAULT 'unverified'` with CHECK constraint covering all 6 statuses
   - `verified_at TIMESTAMPTZ NULL`
   - `submitted_at TIMESTAMPTZ NOT NULL DEFAULT now()`
   - `updated_at TIMESTAMPTZ NOT NULL DEFAULT now()`

2. `credential_evidence` table:
   - `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`
   - `credential_id UUID NOT NULL REFERENCES professional_credentials(id) ON DELETE CASCADE`
   - `kind TEXT NOT NULL` with CHECK covering the 3 allowed kinds
   - `storage_ref TEXT NOT NULL`
   - `mime_type TEXT NULL`
   - `file_size INTEGER NULL`
   - `uploaded_at TIMESTAMPTZ NOT NULL DEFAULT now()`

3. `credential_reviews` table:
   - `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`
   - `credential_id UUID NOT NULL REFERENCES professional_credentials(id) ON DELETE CASCADE`
   - `reviewer_user_id UUID NOT NULL REFERENCES auth.users(id)`
   - `decision TEXT NOT NULL` with CHECK covering the 4 allowed decisions
   - `decided_at TIMESTAMPTZ NOT NULL DEFAULT now()`
   - `notes TEXT NULL`

4. `has_role(user_id UUID, role_name TEXT) RETURNS BOOLEAN` function.

5. RLS policies:
   - `professional_credentials`: SELECT `verification_status IN ('verified','expired') OR user_id = auth.uid()`; INSERT/UPDATE/DELETE `user_id = auth.uid()`; admin override via `has_role(auth.uid(), 'admin')`.
   - `credential_evidence`: SELECT/INSERT/UPDATE/DELETE via `EXISTS (SELECT 1 FROM professional_credentials WHERE id = credential_id AND user_id = auth.uid())` OR admin.
   - `credential_reviews`: SELECT/INSERT via admin only.

6. Storage bucket `credential-evidence` with RLS policies scoping by user folder prefix.

**After the migration is applied:**
1. `lib/auth/roles.ts` — implement `ReviewerGuard`.
2. `lib/storage/evidence-provider.ts` — implement `EvidenceStorageProvider`.
3. Fix `CredentialList.tsx` `canEdit` bug (one line).
4. `app/api/admin/credentials/route.ts` — admin review queue.
5. `app/api/admin/credentials/[credentialId]/review/route.ts` — admin review decision.
6. `app/(public)/professionals/[userId]/page.tsx` — profile page (File 180 blocker).
7. `components/admin/CredentialReviewQueue.tsx` — admin UI.

---

## Conclusion

The credential system is a well-architected, security-conscious implementation
that is currently **90% designed, 70% coded, 0% verified.** The remaining 10%
of design is the reviewer UI and evidence upload pipeline. The remaining 30%
of code is the migration, storage provider, and admin routes.

**Do not proceed to the next EngiConnect feature until `BC-CRED-01` (RLS) and
`BC-CRED-02` (migrations) are resolved.** Every additional feature built on
top of the current state compounds the risk of data-leakage bugs and makes the
eventual migration more complex.

Recommendation: pause feature work, write the migration, then resume with
`lib/auth/roles.ts` and `lib/storage/evidence-provider.ts`.