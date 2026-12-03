import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

// =============================================================================
// BUILDCORE SOLUTIONS — Supabase Middleware Session Helper
// Next.js 15 App Router
// 
// Responsibility:
// - Refreshes the Supabase auth session on every request.
// - Synchronizes updated auth cookies between the request and response.
// - Keeps the user logged in when navigating between Server and Client components.
// 
// NOT responsible for:
// - Route protection (that will be implemented in the root middleware.ts).
// - Role authorization (that will be implemented in server components/actions).
// =============================================================================

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  })

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabasePublishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY

  if (!supabaseUrl || !supabasePublishableKey) {
    throw new Error(
      'Missing Supabase environment variables in middleware. ' +
      'Please set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.'
    )
  }

  const supabase = createServerClient(supabaseUrl, supabasePublishableKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll()
      },
      setAll(cookiesToSet) {
        // 1. Update the request cookies so Server Components see them.
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
        
        // 2. Recreate the response with the updated request.
        supabaseResponse = NextResponse.next({
          request,
        })
        
        // 3. Set the cookies on the response so the browser receives them.
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options)
        )
      },
    },
  })

  // IMPORTANT: Do not add logic between createServerClient and auth.getUser().
  // A simple mistake could make it very hard to debug session issues.
  // This call refreshes the session if it is expired.
  await supabase.auth.getUser()

  // IMPORTANT: You *must* return the supabaseResponse object as it is.
  // If you are creating a new response object with NextResponse.next() make sure to:
  // 1. Pass the request in it: NextResponse.next({ request })
  // 2. Copy over the cookies: supabaseResponse.cookies.getAll().forEach(...)
  // 3. Change the response object: myNewResponse.cookies.setAll(supabaseResponse.cookies.getAll())
  // 4. Return the new response object.
  return supabaseResponse
}