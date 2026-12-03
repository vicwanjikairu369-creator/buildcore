// =============================================================================
// BUILDCORE SOLUTIONS — Profile Validation Schemas
//
// This file is the CANONICAL SOURCE for profile validation.
// It supersedes:
//   - lib/validations/auth.ts → ProfileUpdateSchema (File 116 columns only)
//   - lib/profiles/profile-service.ts → local ProfileUpdateExtendedSchema
//     (temporary duplicate from File 128)
//
// After this file lands:
//   - File 128 should import { ProfileUpdateSchema } from here and delete
//     its local copy.
//   - File 119's ProfileUpdateSchema should be deprecated (or re-export
//     from here to preserve backward compatibility — a follow-up decision).
//
// Database alignment:
//   - All constraints here MUST match the CHECK constraints in
//     supabase/migrations/0002_identity_and_roles.sql and
//     supabase/migrations/0003_user_profiles.sql.
//   - If a DB constraint changes, update BOTH the migration (new ALTER)
//     and this file in the same PR.
//
// Security:
//   - `.strict()` on every schema — rejects unexpected fields.
//   - No fields for role, permissions, verification status, or
//     administrative flags. Profile updates cannot grant elevation.
//   - URL validation uses Zod's `.url()` — rejects javascript:, data:, etc.
//   - Zod's default error messages do NOT include the offending value,
//     so no user input leaks into error strings.
// =============================================================================

import { z } from 'zod'

// -----------------------------------------------------------------------------
// Shared primitives
// -----------------------------------------------------------------------------

// Username: matches CHECK constraint in migration 0002.
const usernameSchema = z
  .string()
  .trim()
  .min(3, 'Username must be at least 3 characters.')
  .max(30, 'Username must be 30 characters or fewer.')
  .regex(
    /^[a-zA-Z0-9_]+$/,
    'Username can only contain letters, numbers, and underscores.'
  )

// Display name: matches CHECK constraint in migration 0002.
const displayNameSchema = z
  .string()
  .trim()
  .min(1, 'Display name is required.')
  .max(120, 'Display name must be 120 characters or fewer.')

// Bio: matches CHECK constraint in migration 0002.
const bioSchema = z
  .string()
  .trim()
  .max(500, 'Bio must be 500 characters or fewer.')

// Avatar URL: matches CHECK constraint in migration 0002.
// z.string().url() rejects javascript:, data:, file:, ftp:, etc. by default.
const avatarUrlSchema = z
  .string()
  .trim()
  .url('Please enter a valid URL.')
  .max(500, 'Avatar URL is too long.')

// First / last name: matches CHECK constraints in migration 0003.
// Deliberately permissive — no script restrictions, no ASCII-only.
// International names, diacritics, apostrophes, hyphens, and non-Latin
// scripts all pass. This is correct per W3C / Unicode guidance.
const firstNameSchema = z
  .string()
  .trim()
  .max(80, 'First name must be 80 characters or fewer.')

const lastNameSchema = z
  .string()
  .trim()
  .max(80, 'Last name must be 80 characters or fewer.')

// Phone: matches CHECK constraint in migration 0003.
// E.164 format only — "+" followed by 1-15 digits, no leading zero.
// The DB validates this too, but validating at the boundary gives users
// a clear error message.
const phoneNumberSchema = z
  .string()
  .trim()
  .regex(
    /^\+[1-9]\d{1,14}$/,
    'Phone must be in international format, e.g. +254712345678.'
  )

// Country code: migration 0002 stores `country` as free-form text with
// an 80-character cap. Migration 0003 did NOT add a `country_code` field,
// so this schema validates the free-form `country` text.
const countrySchema = z
  .string()
  .trim()
  .max(80, 'Country must be 80 characters or fewer.')

// Language tag: matches CHECK constraint in migration 0003.
// BCP-47 subset — `en`, `en-US`, `zh-Hans`, etc.
const preferredLanguageSchema = z
  .string()
  .trim()
  .regex(
    /^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$/,
    'Please provide a valid language tag, e.g. en, fr, sw, en-US.'
  )

// Timezone: matches CHECK constraint in migration 0003.
// The DB validates against pg_timezone_names(). Here we validate the
// shape and let the DB catch invalid IANA identifiers. Rejecting "UTC"
// is wrong — it's a valid IANA name.
const timezoneSchema = z
  .string()
  .trim()
  .min(1, 'Timezone is required.')
  .max(64, 'Timezone name is too long.')

// Profile visibility: matches CHECK constraint in migration 0003.
const profileVisibilitySchema = z.enum(['private', 'members', 'public'], {
  error: 'Visibility must be one of: private, members, public.',
})

// -----------------------------------------------------------------------------
// Profile Create
// -----------------------------------------------------------------------------
// Note: In normal operation, profiles are created by the handle_new_user
// trigger (migration 0002), not by user-facing code. This schema exists
// for:
//   - Future admin flows that import users from an external system.
//   - Future bulk-creation scripts.
//   - Defensive validation if the trigger is ever replaced with a
//     user-facing create flow.
//
// All "profile" fields except displayName are optional because the
// trigger only sets `display_name` on signup — everything else is
// filled in later via the update flow.

export const ProfileCreateSchema = z
  .object({
    displayName: displayNameSchema,
    username: usernameSchema.optional(),
    avatarUrl: avatarUrlSchema.optional(),
    bio: bioSchema.optional(),
    country: countrySchema.optional(),
    city: z.string().trim().max(120, 'City must be 120 characters or fewer.').optional(),
    firstName: firstNameSchema.optional(),
    lastName: lastNameSchema.optional(),
    phoneNumber: phoneNumberSchema.optional(),
    preferredLanguage: preferredLanguageSchema.optional(),
    timezone: timezoneSchema.optional(),
    profileVisibility: profileVisibilitySchema.optional(),
    onboardingCompleted: z.boolean().optional(),
  })
  .strict()

export type ProfileCreateInput = z.infer<typeof ProfileCreateSchema>

// -----------------------------------------------------------------------------
// Profile Update
// -----------------------------------------------------------------------------
// All fields optional because PATCH semantics — the caller supplies only
// what they want to change. Nullable fields accept `null` to clear.
//
// `.strict()` prevents: id, created_at, updated_at, role, is_admin,
// verification_status, is_verified, or any other column not listed here.
// This is the defense that stops ordinary users from injecting privileged
// fields via a profile update payload.

export const ProfileUpdateSchema = z
  .object({
    displayName: displayNameSchema.optional(),
    username: usernameSchema.nullable().optional(),
    avatarUrl: avatarUrlSchema.nullable().optional(),
    bio: bioSchema.nullable().optional(),
    country: countrySchema.nullable().optional(),
    city: z
      .string()
      .trim()
      .max(120, 'City must be 120 characters or fewer.')
      .nullable()
      .optional(),
    firstName: firstNameSchema.nullable().optional(),
    lastName: lastNameSchema.nullable().optional(),
    phoneNumber: phoneNumberSchema.nullable().optional(),
    preferredLanguage: preferredLanguageSchema.optional(),
    timezone: timezoneSchema.optional(),
    profileVisibility: profileVisibilitySchema.optional(),
    onboardingCompleted: z.boolean().optional(),
  })
  .strict()
  .refine(
    (data) => Object.keys(data).length > 0,
    { message: 'At least one field must be provided to update.' }
  )

export type ProfileUpdateInput = z.infer<typeof ProfileUpdateSchema>

// -----------------------------------------------------------------------------
// Convenience exports (for callers that need only a specific field)
// -----------------------------------------------------------------------------
// These are useful for isolated checks (e.g. a username-availability API)
// without importing the full ProfileUpdateSchema. They're re-exports, not
// separate schemas — single source of truth for each field's rules.

export const UsernameSchema = usernameSchema
export type UsernameInput = z.infer<typeof UsernameSchema>

export const DisplayNameSchema = displayNameSchema
export type DisplayNameInput = z.infer<typeof DisplayNameSchema>

export const AvatarUrlSchema = avatarUrlSchema
export type AvatarUrlInput = z.infer<typeof AvatarUrlSchema>

export const PhoneNumberSchema = phoneNumberSchema
export type PhoneNumberInput = z.infer<typeof PhoneNumberSchema>

export const PreferredLanguageSchema = preferredLanguageSchema
export type PreferredLanguageInput = z.infer<typeof PreferredLanguageSchema>

export const TimezoneSchema = timezoneSchema
export type TimezoneInput = z.infer<typeof TimezoneSchema>

export const ProfileVisibilitySchema = profileVisibilitySchema
export type ProfileVisibilityInput = z.infer<typeof ProfileVisibilitySchema>
export type ProfileVisibility = ProfileVisibilityInput