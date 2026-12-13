import { NextResponse, type NextRequest } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { safeRedirectPath } from '@/lib/auth/redirects'

// =============================================================================
// BUILDCORE SOLUTIONS — Auth Callback Route Handler
//
// Purpose:
//   Handles Supabase Auth redirect callbacks. Supabase sends users here
//   after they click:
//     - An email-confirmation link (signUp flow).
//     - A password-recovery link (resetPasswordForEmail flow).
//     - A magic-link (if enabled — future).
//     - An OAuth redirect (if OAuth is added — future).
//
// Flow:
//   1. Supabase redirects to /auth/callback?code=xxx&next=/some/path
//   2. This handler exchanges `code` for a session via exchangeCodeForSession.
//   3. Session cookies are set by @supabase/ssr on the response.
//   4. User is redirected to `next` (validated) or the default (/).
//
// Security:
//   - `code` is never logged, never returned to the client.
//   - `next` is validated as an origin-relative path — no open redirects.
//   - Cookies are set via the SSR helper — no manual token storage.
//   - No role information is added or inferred here.
// =============================================================================

/**
 * Validates a `next` parameter for safe redirect.
 * Accepts only origin-relative paths starting with a single '/'.
 *
 * Rejected:
 *   - Absolute URLs (http://evil.com)
 *   - Protocol-relative URLs (//evil.com)
 *   - Javascript pseudo-protocols (javascript:...)
 *   - Paths with backslashes (browser treats /\evil.com as //evil.com)
 *   - Paths with control characters or newlines (header injection)
 *
 * Returns the safe path, or `null` if unsafe.
 */
export async function GET(request: NextRequest) {
  const url = new URL(request.url)
  const code = url.searchParams.get('code')
  const next = url.searchParams.get('next')
  const errorParam = url.searchParams.get('error')
  const errorDescription = url.searchParams.get('error_description')

  // Base URL for building redirects — respects proxies and custom domains.
  const baseUrl = url.origin
  const defaultDestination = '/' // Homepage — safe fallback while no dashboard exists
  const destination = safeRedirectPath(next) ?? defaultDestination

  // ---- Case 1: Supabase returned an error in the URL ----
  // (e.g. the email link expired, or the user cancelled an OAuth flow)
  if (errorParam) {
    const reason = errorDescription ?? errorParam
    const errorUrl = new URL('/auth/error', baseUrl)
    errorUrl.searchParams.set('reason', reason)
    return NextResponse.redirect(errorUrl)
  }

  // ---- Case 2: No code was provided ----
  // Common cause: user hit the callback URL directly instead of via email.
  if (!code) {
    const errorUrl = new URL('/auth/error', baseUrl)
    errorUrl.searchParams.set('reason', 'missing_code')
    return NextResponse.redirect(errorUrl)
  }

  // ---- Case 3: Exchange the code for a session ----
  try {
    const supabase = await createClient()
    const { error } = await supabase.auth.exchangeCodeForSession(code)

    if (error) {
      // Never log the raw error message if it might contain the code.
      // Supabase's exchangeCodeForSession errors do not include the code
      // in their message, but we classify conservatively anyway.
      const errorUrl = new URL('/auth/error', baseUrl)
      errorUrl.searchParams.set('reason', 'exchange_failed')
      return NextResponse.redirect(errorUrl)
    }

    // Session cookies were set by @supabase/ssr via our server client.
    // Redirect to the (validated) destination.
    return NextResponse.redirect(new URL(destination, baseUrl))
  } catch {
    // Unexpected infrastructure error (network, Supabase down, etc.).
    const errorUrl = new URL('/auth/error', baseUrl)
    errorUrl.searchParams.set('reason', 'unexpected')
    return NextResponse.redirect(errorUrl)
  }
}