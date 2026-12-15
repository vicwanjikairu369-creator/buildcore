import { NextResponse, type NextRequest } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { getUserAuthorizationContext } from '@/lib/auth/get-user-context'
import { resolveWorkspace } from '@/lib/auth/workspace-resolver'
import { safeRedirectPath } from '@/lib/auth/redirects'

// =============================================================================
// BUILDCORE SOLUTIONS — Auth Callback Route Handler
//
// Purpose:
//   Handles Supabase Auth redirect callbacks. Supabase sends users here
//   after they click:
//     - An email-confirmation link (signUp flow).
//     - A password-recovery link (resetPasswordForEmail flow).
//     - A Google OAuth redirect.
//
// Flow:
//   1. Supabase redirects to /auth/callback?code=xxx&next=/some/path
//   2. This handler exchanges `code` for a session via exchangeCodeForSession.
//   3. Session cookies are set by @supabase/ssr on the response.
//   4. User is sent to their trusted workspace or validated continuation.
//
// Security:
//   - `code` is never logged, never returned to the client.
//   - `next` is validated as an origin-relative path — no open redirects.
//   - Cookies are set via the SSR helper — no manual token storage.
//   - Workspace roles are loaded from trusted server-side provisioning.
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
  const safeNext = safeRedirectPath(next)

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

    const { data: authData } = await supabase.auth.getUser()
    if (authData.user) {
      const metadata = authData.user.user_metadata
      if (safeNext === '/onboarding/professional' && metadata.account_purpose !== 'professional') {
        const { error: intentError } = await supabase.auth.updateUser({
          data: { account_purpose: 'professional' },
        })
        if (intentError) {
          console.error('[auth-callback] applicant intent could not be saved', {
            code: intentError.code ?? 'unknown',
          })
          const errorUrl = new URL('/auth/error', baseUrl)
          errorUrl.searchParams.set('reason', 'workspace_unavailable')
          return NextResponse.redirect(errorUrl)
        }
      }
      const displayName =
        typeof metadata.full_name === 'string'
          ? metadata.full_name.trim()
          : typeof metadata.name === 'string'
            ? metadata.name.trim()
            : ''
      const avatarUrl =
        typeof metadata.avatar_url === 'string'
          ? metadata.avatar_url
          : typeof metadata.picture === 'string'
            ? metadata.picture
            : null
      if (displayName || avatarUrl) {
        const { data: profile } = await supabase
          .from('profiles')
          .select('display_name')
          .eq('id', authData.user.id)
          .maybeSingle()
        const updates: Record<string, unknown> = {}
        if (displayName && (!profile?.display_name || String(profile.display_name).trim().length === 0)) {
          updates.display_name = displayName.slice(0, 120)
        }
        if (avatarUrl) updates.avatar_url = avatarUrl
        if (Object.keys(updates).length > 0) {
          await supabase.from('profiles').update(updates).eq('id', authData.user.id)
        }
      }
    }

    if (safeNext === '/reset-password') {
      return NextResponse.redirect(new URL(safeNext, baseUrl))
    }

    const context = await getUserAuthorizationContext()
    const resolution = resolveWorkspace(context)

    if (resolution.status === 'error') {
      console.error('[auth-callback] workspace resolution failed', {
        reason: resolution.reason,
      })
      const errorUrl = new URL('/auth/error', baseUrl)
      errorUrl.searchParams.set('reason', 'workspace_unavailable')
      return NextResponse.redirect(errorUrl)
    }
    if (resolution.status === 'missing-profile') {
      return NextResponse.redirect(new URL('/account/recovery', baseUrl))
    }
    if (resolution.status === 'unauthenticated') {
      return NextResponse.redirect(new URL('/login', baseUrl))
    }
    if (resolution.status === 'restricted') {
      return NextResponse.redirect(new URL(resolution.destination, baseUrl))
    }

    const continuation =
      safeNext &&
      safeNext !== '/' &&
      !['/dashboard', '/professional', '/admin'].includes(safeNext)
        ? safeNext
        : resolution.destination
    return NextResponse.redirect(new URL(continuation, baseUrl))
  } catch {
    // Unexpected infrastructure error (network, Supabase down, etc.).
    const errorUrl = new URL('/auth/error', baseUrl)
    errorUrl.searchParams.set('reason', 'unexpected')
    return NextResponse.redirect(errorUrl)
  }
}