import type { UserContextResult } from '@/lib/auth/get-user-context'
import { roleWorkspacePath } from '@/lib/auth/redirects'

export type WorkspaceResolution =
  | { status: 'resolved'; destination: string }
  | { status: 'unauthenticated' }
  | { status: 'missing-profile' }
  | { status: 'restricted'; destination: '/account/restricted' }
  | { status: 'error'; reason: 'database-error' | 'config-error' }

export function resolveWorkspace(context: UserContextResult): WorkspaceResolution {
  if (context.status === 'unauthenticated') {
    return { status: 'unauthenticated' }
  }
  if (context.status === 'missing-profile') {
    return { status: 'missing-profile' }
  }
  if (context.status === 'error') {
    return { status: 'error', reason: context.reason }
  }

  if (context.restrictionCode) {
    return { status: 'restricted', destination: '/account/restricted' }
  }
  if (!context.emailVerified) {
    return { status: 'resolved', destination: '/verify-email' }
  }

  const elevatedDestination = roleWorkspacePath(
    context.roles.filter((role) => role !== 'customer')
  )
  if (elevatedDestination) {
    return { status: 'resolved', destination: elevatedDestination }
  }
  if (context.accountPurpose === 'professional') {
    return { status: 'resolved', destination: '/onboarding/professional' }
  }
  if (!context.profile.displayName.trim()) {
    return { status: 'resolved', destination: '/onboarding/customer' }
  }
  if (context.roles.includes('customer')) {
    return { status: 'resolved', destination: '/dashboard' }
  }
  return { status: 'resolved', destination: '/onboarding/customer' }
}
