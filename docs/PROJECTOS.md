# BuildCore ProjectOS

## Phase A status

Implemented and source-validated:

- Project domain types and Zod validation.
- Server-derived project ownership and authenticated project listing/detail access.
- Project creation API and project update API.
- Project list and workspace UI routes.
- Project status updates with database lifecycle-transition checks.
- Project membership and activity data structures.
- Additive Supabase migration with RLS for projects, memberships, and activity events.
- Dashboard entry point for ProjectOS.

## Migration

Additive migration:

`supabase/migrations/20261204140000_projectos_phase_a_foundation.sql`

It has not been applied to a remote or local Supabase project during implementation.

For later local review and application, use the repository's configured Supabase workflow only after explicit operator approval:

- Review the migration in the migration directory.
- Start or select the existing local Supabase environment.
- Apply pending migrations through the local CLI.
- Run RLS and lifecycle integration tests.
- Do not use a service-role key in browser code or remote destructive commands.

## Security

- Ownership and caller identity are derived from `supabase.auth.getUser()`.
- Project owner IDs and status values cannot be supplied as creation fields.
- Project updates require owner or administrator authorization at both the service and RLS layers.
- Membership writes are restricted to project owners or administrators.
- Status transitions are constrained in the migration trigger.
- Private project data is not exposed through public grants.

## Current boundaries

- Not implemented: phases, tasks, milestones, documents, progress reports, issues, budgets, procurement, or review decisions.
- The workspace shows planning and team/activity surfaces, but no planning records are fabricated.
- Public project discovery is not implemented; public visibility is reserved for future review and an explicit public-view policy.
- Document storage is not configured in this phase.
- No remote Supabase migration or integration test was run.

## API routes

- `GET /api/projects`
- `POST /api/projects`
- `GET /api/projects/[projectId]?include=workspace`
- `PATCH /api/projects/[projectId]`

## UI routes

- `/projects`
- `/projects/[projectId]`

## Next phase

Phase B should add project phases, tasks, assignments, dependencies, milestones, filtering, and timeline views using the membership/RLS foundation above.
