# BuildCore Development Log

## 2026-12-01 — Notification API and authentication recovery routing

> This entry records the state before the clean-initialization work below. Its
> migration readiness statements are superseded by the later entry in this log.

### Implemented locally

- Moved the unreferenced notification handler out of `features/discovery/route.ts`
  and into `features/notifications/route.ts`. The App Router notification
  endpoints now delegate to this feature layer.
- Notification listing returns paginated items, total count, and unread count.
  Single-read and mark-all-read operations continue to derive ownership from
  the authenticated Supabase session.
- Added focused notification service tests for session-user scoping and
  non-owned/missing notification behavior.
- Moved the existing forgot-password and reset-password pages into the App
  Router so `/forgot-password` and `/reset-password` are routable. Recovery
  links now return through `/auth/callback?next=%2Freset-password`.
- Added a generic authentication error page for callback failures without
  exposing provider details or credentials.

### Validation performed

- `npm run type-check` — passed after the production build refreshed generated
  Next.js route types.
- Focused ESLint on changed notification and authentication files — passed.
- `npm test` — passed, 16 tests across 2 files.
- `npm run build` — passed. Existing project warnings remain.

### Database and deployment status

- Migration files through `0011_notification_read_permissions.sql` were
  inspected statically. Their remote migration ledger and deployment state
  remain unknown.
- No Supabase CLI, `supabase/config.toml`, or local PostgreSQL service was
  available during this verification. No migration was executed or applied,
  and no remote project was contacted.
- The legacy `003_user_profiles.sql` filename still has inconsistent padding.
  Do not rename or rewrite it until the deployed migration ledger is available.

### Remaining work

- Restore or identify the intended Supabase project and inspect its migration
  ledger before deciding whether a forward-only migration is needed.
- Execute the full migration chain against a disposable PostgreSQL database,
  then verify notification and enquiry RLS behavior against separate users.
- Complete the remaining authentication authorization review, professional
  discovery/enquiry verification, homepage integration and truthful-content
  review, and BuildCore Supply foundation in the requested order.
- Browser/mobile interaction tests and real email-delivery verification were
  not performed.

## 2026-12-01 — Clean initial Supabase migration chain

### Migration chain prepared

- Added the CLI-generated `supabase/config.jsonc` configuration. It contains a
  local project identifier only; this workspace is not linked to a remote
  project.
- Renamed the migration set to the Supabase CLI's timestamped
  `YYYYMMDDHHMMSS_description.sql` convention and placed dependencies in order.
  The current sequence and initialization commands are documented in
  [`supabase/README.md`](../supabase/README.md).
- Consolidated profile visibility and timezone validation into the ordered
  user-profile migration. The old visibility prerequisite and duplicate
  timezone migration were removed from the clean-install chain.
- Timezone names are validated by a trigger querying
  `pg_timezone_names`; there is no cross-table timezone `CHECK` constraint.
- Kept the role-recursion fix immediately after the identity/role migration.
  Its security-definer helper has a pinned search path, is executable only by
  authenticated users, returns false for a non-admin, and does not permit
  ordinary or administrator clients to grant the administrator role.
- Disabled seed execution because no seed data is defined.

### Validation performed

- Supabase CLI `3.4.0` was run through `npx`. `supabase status` confirmed there
  is no local Supabase stack because neither Docker nor Podman is installed.
- Applied the complete, final migration order to an isolated disposable
  PostgreSQL 18.6 database with `psql -v ON_ERROR_STOP=1`, using local
  `auth`/`storage` compatibility fixtures. The full chain executed without SQL
  errors. This verifies PostgreSQL execution but is not a Supabase CLI/Docker
  stack test.
- Disposable RLS/workflow checks covered public versus private offerings and
  profiles, offering ownership, enquiry identity derivation and participant
  isolation, self-enquiry rejection, invalid status transitions, admin
  visibility and role restrictions, private enquiry notes, notification
  recipient scope, and `read_at`-only notification updates.
- Invalid timezone input was rejected by the profile trigger.
- `npm run type-check` — passed.
- `npm test` — passed, 16 tests across 2 files.
- Focused ESLint was not applicable: this task changed SQL, Supabase JSONC,
  and Markdown only, not JavaScript or TypeScript.
- The CLI parsed the project configuration but could not list local migration
  history because no Supabase stack is running. It reports a local target,
  not a remote connection.

### Remote status and remaining step

- No remote project was contacted, linked, queried, or migrated. The Supabase
  CLI reports no linked project.
- The empty-project status is based on the user's dashboard confirmation; it
  was not independently checked remotely.
- Before applying anything remotely, verify the project reference and empty
  migration history in the intended dashboard, link that exact project, inspect
  `migration list --remote` and `db push --dry-run --remote`, then obtain
  explicit deployment approval.

## 2026-12-01 — BuildCore Intelligence first version

- Added the public `/intelligence` experience within the existing public
  layout and linked it from the shared desktop and mobile navigation.
- Added repository-managed BuildCore knowledge for all eight divisions, the
  Discover → Connect → Solve → Grow journey, and current platform limits.
- Added transparent keyword-based division suggestions; they do not assert
  directory availability or professional fit.
- Added chat, structured project brief, and reviewed/copy-only enquiry draft
  workflows. Conversation state remains temporary in the browser; enquiry
  drafts are not submitted.
- Added a server-side configurable Meta Llama Chat Completions adapter. The
  endpoint is checked against the provider's documented API contract, the
  configured model identifier must include `llama`, and all three secrets/
  settings remain server-only. With no configuration, the page clearly
  identifies that AI is unavailable.
- Added bounded body/history validation, provider timeout and response checks,
  safe React-based Markdown rendering, and focused unit tests.
- No Supabase connection or database changes are part of this feature.
- Validation: `npm run type-check`, `npm test` (24 tests across 3 files), and
  focused ESLint passed. `npm run build` also passed; existing unrelated lint
  warnings remain in other files. A live provider request was not made because
  no provider configuration was supplied. Production rate limiting remains a
  required follow-up before enabling a paid public inference endpoint.
- Configuration and operating notes: [`INTELLIGENCE.md`](INTELLIGENCE.md).
