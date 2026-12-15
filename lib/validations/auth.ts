import { z } from 'zod'

// =============================================================================
// BUILDCORE SOLUTIONS — Authentication Validation Schemas
//
// These schemas validate INPUT ONLY.
// - Supabase Auth is responsible for actual authentication.
// - Role assignment is handled by trusted server-side code (never here).
// - Passwords are never trimmed or transformed (would alter credentials).
// - All schemas are .strict() to reject unexpected fields
//   (prevents injection of unauthorized fields like `role: 'administrator'`).
// =============================================================================

// -----------------------------------------------------------------------------
// Shared Primitives
// -----------------------------------------------------------------------------

const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email('Please enter a valid email address.')
  .max(255, 'Email address is too long.')

// Supabase Auth uses bcrypt, which silently truncates passwords > 72 bytes.
// We reject > 72 to avoid the silent truncation surprise.
// We do NOT impose arbitrary composition rules (no "must have a symbol"),
// per NIST SP 800-63B guidance.
const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters.')
  .max(72, 'Password must be 72 characters or fewer.')

const displayNameSchema = z
  .string()
  .trim()
  .min(1, 'Display name is required.')
  .max(120, 'Display name must be 120 characters or fewer.')

// Matches CHECK constraint in 0002_identity_and_roles.sql
const usernameSchema = z
  .string()
  .trim()
  .min(3, 'Username must be at least 3 characters.')
  .max(30, 'Username must be 30 characters or fewer.')
  .regex(
    /^[a-zA-Z0-9_]+$/,
    'Username can only contain letters, numbers, and underscores.'
  )

const bioSchema = z
  .string()
  .trim()
  .max(500, 'Bio must be 500 characters or fewer.')

const avatarUrlSchema = z
  .string()
  .trim()
  .url('Please enter a valid URL.')
  .max(500, 'Avatar URL is too long.')

// -----------------------------------------------------------------------------
// Shared Refinements
// -----------------------------------------------------------------------------

// Reusable password confirmation check.
// Use via `.refine()` on any object containing `password` and `confirmPassword`.
const passwordsMatch = (data: { password: string; confirmPassword: string }) =>
  data.password === data.confirmPassword

const passwordsMatchOptions = {
  message: 'Passwords do not match.',
  path: ['confirmPassword'], // Attach error to the confirmation field for UI clarity
}

// -----------------------------------------------------------------------------
// Schemas
// -----------------------------------------------------------------------------

/**
 * Registration: creates a new user via Supabase Auth.
 * Does NOT assign roles — role assignment is a separate trusted operation.
 */
export const RegisterSchema = z
  .object({
    fullName: displayNameSchema,
    email: emailSchema,
    password: passwordSchema,
    confirmPassword: z.string(),
    acceptTerms: z.literal(true, {
      error: 'You must accept the terms to continue.',
    }),
    accountPurpose: z.enum(['customer', 'professional', 'exploring']).default('customer'),
  })
  .strict()
  .refine(passwordsMatch, passwordsMatchOptions)

export type RegisterInput = z.infer<typeof RegisterSchema>

/**
 * Login: verifies credentials via Supabase Auth.
 * No password transformation — the exact string the user typed is sent.
 */
export const LoginSchema = z
  .object({
    email: emailSchema,
    password: passwordSchema,
  })
  .strict()

export type LoginInput = z.infer<typeof LoginSchema>

/**
 * Password recovery: sends a reset email to the address.
 */
export const PasswordRecoverySchema = z
  .object({
    email: emailSchema,
  })
  .strict()

export type PasswordRecoveryInput = z.infer<typeof PasswordRecoverySchema>

/**
 * Password reset: sets a new password after following a recovery link.
 */
export const PasswordResetSchema = z
  .object({
    password: passwordSchema,
    confirmPassword: z.string(),
  })
  .strict()
  .refine(passwordsMatch, passwordsMatchOptions)

export type PasswordResetInput = z.infer<typeof PasswordResetSchema>

/**
 * Profile updates: user-editable fields on the `profiles` table.
 * Note: `username`, `bio`, and `avatarUrl` are optional because the DB
 * columns are nullable. `displayName` is required (DB default is '')
 * but we validate it as non-empty for a better UX.
 */
export const ProfileUpdateSchema = z
  .object({
    displayName: displayNameSchema,
    username: usernameSchema.optional().nullable(),
    bio: bioSchema.optional().nullable(),
    avatarUrl: avatarUrlSchema.optional().nullable(),
  })
  .strict()

export type ProfileUpdateInput = z.infer<typeof ProfileUpdateSchema>