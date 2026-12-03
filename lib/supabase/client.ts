import { createBrowserClient } from '@supabase/ssr'

// =============================================================================
// BUILDCORE SOLUTIONS — Supabase Browser Client
// Next.js 15 App Router
// 
// This client is for use in Client Components ("use client").
// It uses the public anon key and respects Row Level Security (RLS).
// It NEVER uses the service-role key.
// =============================================================================

export function createClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabasePublishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY

  if (!supabaseUrl || !supabasePublishableKey) {
    throw new Error(
      'Missing Supabase environment variables. ' +
      'Please set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY in your .env.local file.'
    )
  }

  return createBrowserClient(supabaseUrl, supabasePublishableKey)
}