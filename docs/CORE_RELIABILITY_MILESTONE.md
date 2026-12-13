# BuildCore Core Reliability Milestone

## Scope

This milestone implements the reliability foundations identified in
`docs/BUILDCORE_FUNCTIONALITY_AUDIT.md`. It does not add business modules,
apply remote migrations, contact production services, or change database
schemas.

## Inspected

- `package.json`
- `package-lock.json`
- Node engine requirement: Node.js >=20.9.0
- Next.js 15.5.4 and TypeScript strict configuration
- Vitest configuration
- Supabase SSR/browser/server clients
- Root middleware and the existing Supabase middleware helper
- Authentication pages and callback route
- Role, permission, guard, and authorization implementations
- Dashboard and admin layouts/pages
- Supabase configuration and all local migration files
- Navigation sources for `/terms`, `/privacy`, `/dashboard/profile`, and
  `/dashboard/settings`

## Development environment

`node`, `npm`, `npx`, `pnpm`, and `yarn` were not available on the active
Windows PATH. Common Node installation locations and the configured user npm
directory were also absent:

- `C:\Program Files\nodejs\node.exe`
- `C:\Program Files (x86)\nodejs\node.exe`
- `%LOCALAPPDATA%\Programs\nodejs\node.exe`
- `%APPDATA%\npm\npm.cmd`

The exact blocker is a missing Node/npm installation or PATH configuration.
No operating-system installation was attempted and no packages were changed.

The repository has an npm lockfile (`package-lock.json`, lockfile version 3)
and declares Node >=20.9.0.

## Verification-session environment result

This verification session rechecked `node`, `npm`, and `npx` with
`Get-Command`. None were resolved. The PATH contained no Node/npm location,
and `package-lock.json` was present without `node_modules` in the workspace.

Consequently, the following commands were not executable in this session:

- `npm run type-check`
- `npm test`
- `npm run lint`
- `npm run i18n:validate`
- `npm run build`

No package installation or machine configuration was performed.
On Windows, the authorized operator should install a Node.js 20.9+ release
(normally 20 LTS or newer) and ensure `C:\Program Files\nodejs\` is on PATH,
then reopen the terminal and verify:

```powershell
node --version
npm --version
```

After Node/npm are available, install the existing lockfile dependencies with:

```powershell
npm ci
```

Only then should the five package scripts and test suite be run.

## Supabase verification

No `.supabase/` project-link metadata exists in the repository.

`supabase/config.jsonc` contains only the local project identifier
`build_core`; this is not evidence of a remote Supabase project reference.

Supabase environment variables are not populated in the workspace. Only
`.env.example` exists.

Read-only migration-state verification was not possible without a linked
Supabase project or a running local CLI stack. No migration was applied, reset,
created, or changed. No remote table, policy, or data operation was performed.

Migration documentation and migration ordering were reviewed. The local chain
contains 13 migrations ordered from identity/communication foundations through
ProjectOS and admin dashboard support.

## Implemented

### Session refresh

- `middleware.ts` now awaits `updateSession(request)` before locale and CSP
  response handling.
- Refreshed Supabase cookies are copied onto redirect/rewrite/next responses.
- Public locale routing and CSP behavior remain in place.
- Supabase session-refresh failures do not break public locale routing; server
  route guards remain responsible for reporting auth-service failures.

### Dashboard route protection

- Added `app/(dashboard)/layout.tsx`.
- The layout uses `requireAuth()` and server-side Supabase auth/profile checks.
- Unauthenticated users redirect to login with the requested dashboard path.
- Missing-profile and forbidden states are handled separately.
- Authentication infrastructure failures render an explicit unavailable state.

### Central permission resolution

- Added `lib/auth/permission-resolution.ts`.
- Permissions are resolved server-side from persisted `user_roles`.
- Administrator permissions remain explicit and cannot be supplied by a client.
- `lib/auth/get-user-context.ts` now resolves a concrete permission set and
  sets `permissionsResolved: true`.
- Existing role and authorization engines remain in use; no duplicate auth
  system was created.
- `lib/auth/authorization.ts` now includes owner/admin resource checks.

The database has no `role_permissions` table. For this milestone, the trusted
mapping is intentionally centralized in server code and follows the existing
persisted role model. Resource ownership and RLS remain separate enforcement
layers.

### Safe redirects

- Added `lib/auth/redirects.ts`.
- Login callback and login form now use a shared origin-relative redirect guard.
- Protocol-relative, backslash, encoded-backslash, and control-character paths
  are rejected.

### Navigation repair

- Added public `/terms` and `/privacy` pages.
- Updated `/dashboard/profile` to `/settings/profile`.
- Updated `/dashboard/settings` to `/settings`.
- Updated the settings overview to use existing security, privacy, and
  notifications routes where implemented.
- No duplicate profile or settings page was created.

## Files changed

| File | Approximate LOC change |
|---|---:|
| `middleware.ts` | 29 changed lines |
| `app/(dashboard)/layout.tsx` | 48 lines |
| `lib/auth/permission-resolution.ts` | 105 lines |
| `lib/auth/get-user-context.ts` | 44 changed lines |
| `lib/auth/authorization.ts` | 15 added lines |
| `lib/auth/redirects.ts` | 15 lines |
| `app/(public)/terms/page.tsx` | 26 lines |
| `app/(public)/privacy/page.tsx` | 26 lines |
| `app/admin/layout.tsx` | 4 changed lines |
| `features/projects/service.ts` | 66 added/changed lines |
| `features/admin/access.test.ts` | 66 added lines |
| Dashboard and auth navigation files | 26 changed lines |

## Security improvements

- Supabase session refresh occurs in middleware.
- Dashboard routes require a verified server session and profile.
- Admin routes continue to require the persisted `administrator` role.
- Permissions are no longer left unresolved to an empty/blocked state.
- Role and permission grants cannot originate from browser input.
- Resource ownership has a reusable pure owner/admin check.
- Login and callback redirects reject open-redirect patterns.
- Public and protected route responsibilities remain separate.

## Tests

Test coverage was added or extended in
`features/admin/access.test.ts` for:

- Explicit administrator access.
- Ordinary/unrecognized role denial.
- Unverified-context denial.
- Persisted-role permission resolution.
- Owner/admin resource management.
- Terms and privacy route existence.
- Unsafe redirect rejection.
- Safe login redirect construction.

No test suite was executed because Node/npm were unavailable.

No test is described as passing or failing without actual execution.

The following commands remain required once Node 20.9+ and npm are available:

- `npm run type-check`
- `npm test`
- `npm run lint`
- `npm run i18n:validate`
- `npm run build`

## Verification corrections

The implementation was re-reviewed after the initial milestone.

Confirmed corrections:

- Project member update and removal now have explicit owner-or-administrator
  checks before database mutation, in addition to RLS.
- Project invitation creation now permits a persisted administrator, matching
  the database policy.
- Project invitation cancellation now permits either the project owner or an
  administrator.
- Project creation now resolves permissions through the centralized server
  role mapping instead of using a duplicate hard-coded role allowlist.
- Admin layouts now preserve the exact requested `/admin...` destination in
  the login redirect.
- The stale user-context comment about unresolved permissions was corrected.
- Stale `/dashboard/profile` and `/dashboard/settings` references were removed
  from source.

## Source-level verification

`git diff --check` passed with no whitespace errors.

The source-level review confirms that the implementation is present and
internally connected: server-side role and permission resolution, dashboard
and admin layouts, redirect validation, ProjectOS ownership checks, and
middleware session-refresh code. This is a static assessment only. It does not
prove that the code builds, tests pass, or that deployed behavior is correct.

## Runtime verification status

The following areas remain **UNVERIFIED** and must not be described as runtime-
confirmed:

- Live Supabase authentication, signup, password recovery, and callback flows.
- Live profile and role reads.
- Deployed RLS policies for dashboard, admin, project, invitation, notification,
  and professional resources.
- Applied migration state and migration/RLS parity with local SQL.
- Supabase avatar/storage configuration and authorization.
- Middleware session refresh, cookie synchronization, and expired-session
  behavior.
- Browser and API route behavior.
- TypeScript compilation, lint, tests, i18n validation, and production builds.

No live Supabase project was contacted, and no migration or environment
operation was performed.

No working-tree files were found with stale dashboard links.

No remote Supabase project-link metadata or populated environment file was
found.

The static source review did not find secret-key usage in application clients.
The only Supabase credentials requested are documented public URL/publishable
key environment variables and the optional server-side Groq key.

## Remaining blockers

1. Install Node.js >=20.9.0 or restore it to PATH.
2. Restore npm to PATH and install from the existing lockfile.
3. Provide non-secret Supabase environment variables for local testing.
4. Establish whether this checkout has a remote Supabase project link.
5. If linked, perform read-only migration inspection only.
6. Runtime-test login, recovery, expired sessions, dashboard routes, and admin
   routes against a confirmed Supabase target.

## External-service testing still required

- Supabase authentication and signup-trigger behavior
- Supabase profile and role reads
- Supabase RLS for dashboard, admin, project, notification, and professional
  resources
- Password recovery email and callback
- Supabase storage for avatars
- Groq Meta Llama provider configuration and streaming

## Completion status

- **WORKING:** Source-level navigation repair, centralized server-owned
  permission mapping, dashboard/admin guard implementation, redirect safety,
  and ProjectOS explicit owner/admin checks.
- **PARTIALLY WORKING:** Session refresh implementation is present but
  external runtime verification is blocked.
- **NOT IMPLEMENTED:** Business modules outside the reliability scope.
- **UNVERIFIED:** Live authentication, RLS, migrations, Supabase deployment,
  tests, build, lint, type-check, and i18n validation.
- **BLOCKED:** Node/npm tooling and Supabase remote/local runtime availability.
