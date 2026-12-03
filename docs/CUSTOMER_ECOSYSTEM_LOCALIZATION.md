# Customer Ecosystem and Localization

## Customer routes

The existing customer routes are reused:

- `/dashboard` - authenticated workspace, profile summary, enquiries and available
  service discovery shortcuts.
- `/settings/profile` - existing server-validated profile workflow.
- `/search` - central discovery experience backed by the existing discovery service.
- `/services/[offeringId]` - service-offering details and existing enquiry flow.
- `/notifications` - recipient-owned notification centre.
- `/login`, `/register`, `/forgot-password`, `/reset-password` - existing Supabase
  authentication routes.

Locale-prefixed URLs are supported, for example `/fr/dashboard` and `/ar/services`.
Middleware rewrites these URLs to the existing App Router routes.

## Authentication and customer data

The application derives the authenticated identity with `supabase.auth.getUser()`.
Profile updates and service enquiries continue to use the existing server services,
Zod validation and Supabase RLS boundaries. Browser-supplied user IDs are not
trusted for ownership decisions.

## Saved items and projects

No saved-professional, saved-service or customer-project persistence is included
in the prepared migration chain. The dashboard displays these dependencies as
unavailable rather than inventing sample records or presenting local state as
account data. Remote migrations must add and verify the relevant schema before
these features can be enabled.

## Localization

The initial supported locales are English (`en`), Kiswahili (`sw`), French
(`fr`), Arabic (`ar`), Portuguese (`pt`) and Spanish (`es`). Dictionaries are
stored in `messages/{locale}.json`.

The locale preference order implemented is:

1. Locale in the route.
2. Existing `buildcore_locale` cookie.
3. English fallback.

The profile also includes `preferredLanguage` in the existing profile schema.
When account preference synchronization is connected, it may take precedence
over the cookie while keeping route switching deterministic.

The language selector preserves the current path and query by replacing only
the leading locale segment. Arabic sets `lang="ar"` and `dir="rtl"` on the
document and CSS uses the Arabic font fallback for RTL pages.

## Adding a language

1. Add the locale code to `locales` and `localeNames` in
   `lib/i18n/locales.ts`.
2. Add `messages/{locale}.json` with the same namespaces and leaf keys as
   `messages/en.json`.
3. Add the dictionary import and typed entry in `lib/i18n/messages.ts`.
4. Quality-review the new dictionary before enabling it.
5. Run the locale dictionary completeness test.

The locale registry is type-safe and RTL direction is centralized in
`localeDirection()`. A locale must not be marked as fully professionally
reviewed merely because it is switchable. The initial six dictionaries provide
customer-facing foundation coverage; they are not a claim that every page,
legal term or AI-generated response has been professionally reviewed.

## AI, communication and SEO

BuildCore Intelligence receives the resolved locale in its API request. The
system prompt selects the matching locale, preserves recognized technical
terms, and asks for clarification when language confidence is low. The existing
Meta Llama-compatible provider is reused; no provider key is sent to the browser.

Notification event identifiers remain language-neutral. Localized notification
and email copy requires translation templates and connected delivery
infrastructure; the repository does not claim delivery or invent recipients.

Locale alternates are included in root metadata and sitemap entries. This
prepares canonical and `hreflang` discovery but does not claim deployment-time
indexing or translated database content.

English remains the explicit fallback. Missing keys are reported as the key
value or replaced with the English fallback by the translation helper; the
application does not silently claim full coverage.
