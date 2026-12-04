# EngiConnect Implementation Status

## Implemented foundations

- Existing base profile, role, authentication, discovery, service offering, service enquiry, notification, and messaging infrastructure is reused.
- A new additive Supabase migration prepares professional profiles, credentials, credential evidence, credential reviews, experience, education, portfolios, and portfolio media.
- Public profile, credential, portfolio, and media access is separated from owner and administrator access.
- Verification, reviewer identity, and portfolio verification fields are protected by database triggers.
- Credential evidence and review notes are restricted to owners and administrators.
- The profile service now resolves the actual `professional_portfolios` table name.
- Existing credential and portfolio API routes now have a prepared database target.

## Database migration

`supabase/migrations/20261204120000_engiconnect_identity_credentials_portfolio.sql`

The migration must be reviewed and applied in a local Supabase environment before the existing professional profile, credential, and portfolio services can persist records. It is intentionally not applied to the remote project.

## Security model

- User identity is derived from the server session in domain services.
- Client-supplied user IDs, verification states, reviewer IDs, and verified timestamps are not trusted.
- Public reads use restricted views or RLS policies.
- Private credential evidence is never exposed through public views.
- Administrative verification actions require an injected reviewer guard in the existing service contract.

## Remaining work

- Apply and integration-test the migration in a local Supabase project.
- Install and test private credential evidence storage and signed URL access.
- Complete an administrator verification queue and server-backed reviewer guard.
- Complete onboarding/profile management routes for `professional_profiles`.
- Add server-side opportunity, saved-item, and eligible-review schemas and workflows.
- Add opportunity and review RLS policies and API routes.
- Add localized EngiConnect UI copy and route metadata.
- Add RLS, IDOR, file-privacy, status-transition, and migration tests.

## External configuration

No credential evidence storage bucket is created by this migration. The existing Supabase storage configuration must provide private, owner/reviewer-only access if credential uploads are enabled. No remote migration, admin elevation, email, SMS, WhatsApp, or realtime integration was performed.
