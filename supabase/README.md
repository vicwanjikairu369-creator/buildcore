# Supabase database initialization

This directory contains the clean-install schema for BuildCore. Migration
filenames follow the Supabase CLI timestamp convention
`YYYYMMDDHHMMSS_description.sql`; the CLI sorts them lexically.

## Migration order

| Version | Migration | Responsibility |
| --- | --- | --- |
| `20261201115100` | `communication_schema.sql` | Communication tables, notifications, and conversation RLS |
| `20261201115200` | `identity_and_roles.sql` | Profiles, trusted role assignments, and auth signup trigger |
| `20261201115300` | `fix_user_roles_rls_recursion.sql` | Non-recursive administrator helper and role policies |
| `20261201115400` | `user_profiles.sql` | Profile fields, visibility, and timezone validation |
| `20261201115500` | `profile_avatar_storage.sql` | Avatar bucket and visibility-aware storage policies |
| `20261201115600` | `public_professional_discovery.sql` | Safe public professional-profile view |
| `20261201115700` | `service_enquiries.sql` | Private enquiry table, status rules, and participant RLS |
| `20261201115800` | `professional_service_offerings.sql` | Offerings, public discovery view, enquiry snapshot, and offering FK |
| `20261201115900` | `enquiry_notes_and_notifications.sql` | Private notes and database-triggered enquiry notifications |
| `20261201120000` | `notification_read_permissions.sql` | Restrict notification clients to updating `read_at` |
| `20261215130000` | `account_provisioning_workspace_resolution.sql` | Idempotent customer provisioning, repair for existing accounts, and restricted-account records |

The account-provisioning migration changes the auth-user trigger to create an
ordinary customer role alongside the profile, adds an authenticated
`ensure_current_user_provisioned()` repair RPC, and backfills existing profiles
that have no role assignment. Professional and administrator roles are not
granted by public registration. The migration also adds an RLS-protected
account-restriction table used by workspace authorization. It is forward-only
and must be reviewed and applied to the intended database before deploying
application code that calls the new RPC or table; it has not been applied
remotely.

The offerings migration intentionally follows the enquiry migration: the
enquiry migration creates the table without assuming its referenced relation
already exists, and the offerings migration adds the foreign key and final
offering-derived insert logic.

The profile migration creates `profile_visibility` before discovery and avatar
policies use it. It also validates timezone names with a trigger that checks
`pg_timezone_names`. PostgreSQL does not permit a `CHECK` constraint to query
that catalog view. The trigger preserves database-level validation; unlike a
constraint, it runs only on inserts or updates to the timezone field.

The former standalone visibility prerequisite and duplicate timezone
validation migration are omitted from this clean chain because their logic is
included in `user_profiles.sql`. This timestamped chain is for a clean initial
deployment based on the user's confirmation that the target dashboard has no
application tables or migration history. Do not rename or replace migration
history in a database that may already have applied the old filenames; verify
its ledger first and use a forward-only repair path if needed.

## Local initialization and validation

The Supabase CLI version used here is `3.4.0`; invoke it via `npx` from the
repository root. A local Supabase stack requires Docker or Podman.

```sh
npx --yes supabase@3.4.0 start
npx --yes supabase@3.4.0 db reset --no-seed
npx --yes supabase@3.4.0 migration list
npx --yes supabase@3.4.0 stop
```

No seed data is defined, and seed execution is disabled in `config.jsonc`.
The application Supabase clients require these environment-variable names in
`.env.local`; never commit their values:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`

Email signup confirmation links explicitly return through `/auth/callback`.
Add the local and production callback URLs to the Supabase Auth redirect URL
allowlist, and configure the Google provider callback URL in Supabase before
testing those external flows.

## Remote initialization — only after project verification and approval

The remote project must first be verified in the Supabase dashboard by its
project reference and database schema. Do not use the project link in this
workspace's app environment as a substitute for confirming the intended target.
The CLI must not be linked until that check is complete.

After confirming the target and authenticating the CLI:

```sh
npx --yes supabase@3.4.0 login
npx --yes supabase@3.4.0 link --project-ref <verified-project-ref>
npx --yes supabase@3.4.0 migration list --remote
npx --yes supabase@3.4.0 db push --dry-run --remote
```

Review the remote migration history and dry-run output. Do not run the final
command until the target is unambiguous and deployment has been explicitly
approved:

```sh
npx --yes supabase@3.4.0 db push --remote
```

No remote project was contacted or migrated while preparing this chain.

## Validation boundary

The migration SQL was executed in filename order against a disposable
PostgreSQL 18.6 database with minimal local `auth` and `storage` compatibility
fixtures, using `psql -v ON_ERROR_STOP=1`. RLS and workflow checks were run
there as well. This is clean PostgreSQL execution evidence, not an execution
through Supabase's Docker stack. The CLI's local stack could not be started in
this workspace because Docker and Podman are unavailable.
