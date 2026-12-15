"use client";

// =============================================================================
// BUILDCORE SOLUTIONS — Browser Authentication Service
//
// This module is for CLIENT COMPONENTS ONLY ("use client").
// It wraps Supabase Auth operations with:
//   - Zod validation (File 119)
//   - Structured result types (never throws raw Supabase errors)
//   - Safe error messages (never leaks provider internals)
//
// The database trigger provisions ordinary customer access. Professional and
// administrator roles remain trusted review assignments.
// It does NOT:
//   - Verify authorization. Successful login ≠ authorized user.
//   - Store passwords. Passwords go straight to Supabase Auth.
// =============================================================================

import { createClient } from "@/lib/supabase/client";
import {
  RegisterSchema,
  LoginSchema,
  PasswordRecoverySchema,
  PasswordResetSchema,
} from "@/lib/validations/auth";

// -----------------------------------------------------------------------------
// Result types
// -----------------------------------------------------------------------------
// Every operation returns a discriminated union on `success`.
// No operation throws. No operation exposes raw Supabase error codes.
// -----------------------------------------------------------------------------

export type AuthActionResult =
  | { success: true; message?: string }
  | {
      success: false;
      code:
        | "validation_error"
        | "invalid_credentials"
        | "email_not_confirmed"
        | "email_already_registered"
        | "weak_password"
        | "session_expired"
        | "rate_limited"
        | "network_error"
        | "unknown_error";
      message: string;
      /** Field-level errors (only set when code === "validation_error"). */
      fieldErrors?: Record<string, string[]>;
    };

// -----------------------------------------------------------------------------
// Helpers
// -----------------------------------------------------------------------------

/**
 * Maps Supabase's internal error messages to safe, user-facing messages.
 * Never passes through raw Supabase text — those can leak provider
 * internals ("Invalid login credentials (auth error: 400...)").
 */
function classifyAuthError(error: { message: string; status?: number }): {
  code: Extract<AuthActionResult, { success: false }>["code"];
  message: string;
} {
  const msg = error.message.toLowerCase();

  if (msg.includes("invalid login credentials")) {
    return {
      code: "invalid_credentials",
      message: "Invalid email or password.",
    };
  }
  if (msg.includes("email not confirmed")) {
    return {
      code: "email_not_confirmed",
      message:
        "Please confirm your email address before logging in. Check your inbox for the confirmation link.",
    };
  }
  if (msg.includes("already registered") || msg.includes("user already")) {
    return {
      code: "email_already_registered",
      message:
        "An account with this email address already exists. Try logging in instead.",
    };
  }
  if (msg.includes("password") && msg.includes("least")) {
    return {
      code: "weak_password",
      message: "Password does not meet the required strength.",
    };
  }
  if (msg.includes("session") && (msg.includes("expired") || msg.includes("missing"))) {
    return {
      code: "session_expired",
      message: "Your session has expired. Please log in again.",
    };
  }
  if (error.status === 429 || msg.includes("rate limit") || msg.includes("too many")) {
    return {
      code: "rate_limited",
      message: "Too many attempts. Please wait a moment and try again.",
    };
  }
  if (msg.includes("network") || msg.includes("fetch")) {
    return {
      code: "network_error",
      message: "Could not reach the authentication service. Check your connection and try again.",
    };
  }

  // Fallback: generic message. Never echo the raw `error.message`.
  return {
    code: "unknown_error",
    message: "Something went wrong. Please try again.",
  };
}

/**
 * Converts Zod's flattened field errors into a plain object for the caller.
 */
function zodFieldErrors(
  error: { flatten: () => { fieldErrors: Record<string, string[] | undefined> } }
): Record<string, string[]> {
  const flat = error.flatten().fieldErrors;
  const out: Record<string, string[]> = {};
  for (const [key, value] of Object.entries(flat)) {
    if (value && value.length > 0) out[key] = value;
  }
  return out;
}

function configurationError(): Extract<AuthActionResult, { success: false }> {
  return {
    success: false,
    code: "network_error",
    message: "The authentication service is not configured. Please try again later.",
  };
}

// -----------------------------------------------------------------------------
// Registration
// -----------------------------------------------------------------------------

/**
 * Registers a new user with Supabase Auth.
 *
 * Behavior notes:
 *   - If the Supabase project has "Confirm email" enabled (recommended),
 *     this returns success with a message asking the user to check their inbox.
 *   - If "Confirm email" is disabled, Supabase will return a session
 *     immediately. This function does not assume either behavior — the
 *     caller checks `supabase.auth.getSession()` or awaits
 *     `onAuthStateChange` if auto-login is desired.
 *   - The database trigger creates the profile and ordinary customer role.
 *     Professional and administrator roles are never assigned here.
 */
export async function signUp(input: unknown): Promise<AuthActionResult> {
  const parsed = RegisterSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      code: "validation_error",
      message: "Please check the form for errors.",
      fieldErrors: zodFieldErrors(parsed.error),
    };
  }

  const { email, password, fullName, accountPurpose } = parsed.data;
  let supabase;
  try {
    supabase = createClient();
  } catch {
    return configurationError();
  }

  // display_name is a *hint* for the signup trigger (File 116).
  // It is never used for authorization.
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        display_name: fullName,
        account_purpose: accountPurpose,
      },
      emailRedirectTo: `${window.location.origin}/auth/callback`,
    },
  });

  if (error) {
    const { code, message } = classifyAuthError(error);
    return { success: false, code, message };
  }

  // Supabase returns a user with `identities: []` when the email is
  // already registered (only when email enumeration protection is off).
  // Defensive check: treat that as "already registered".
  if (data.user && data.user.identities && data.user.identities.length === 0) {
    return {
      success: false,
      code: "email_already_registered",
      message:
        "An account with this email address already exists. Try logging in instead.",
    };
  }

  // If email confirmation is enabled, `data.session` is null.
  if (!data.session) {
    return {
      success: true,
      message:
        "Account created. Please check your email to confirm your address before logging in.",
    };
  }

  if (!data.user) {
    return {
      success: false,
      code: "unknown_error",
      message:
        "Account creation returned an incomplete session. Please log in or contact support.",
    };
  }

  const { error: provisioningError } = await supabase.rpc(
    "ensure_current_user_provisioned"
  );
  if (provisioningError) {
    return {
      success: false,
      code: "unknown_error",
      message:
        "Your account was created, but account setup could not be completed. Please contact support.",
    };
  }

  return {
    success: true,
    message: "Account created and logged in.",
  };
}

// -----------------------------------------------------------------------------
// Login
// -----------------------------------------------------------------------------

/**
 * Authenticates the user with email and password.
 *
 * Behavior notes:
 *   - On success, Supabase sets the session cookie. The next request
 *     to any server route will be authenticated.
 *   - A successful login does NOT mean the user is authorized to access
 *     any specific resource. Resource authorization happens server-side.
 */
export async function signIn(input: unknown): Promise<AuthActionResult> {
  const parsed = LoginSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      code: "validation_error",
      message: "Please check the form for errors.",
      fieldErrors: zodFieldErrors(parsed.error),
    };
  }

  let supabase;
  try {
    supabase = createClient();
  } catch {
    return configurationError();
  }
  const { error } = await supabase.auth.signInWithPassword(parsed.data);

  if (error) {
    const { code, message } = classifyAuthError(error);
    return { success: false, code, message };
  }

  return { success: true };
}

export async function resendSignupConfirmation(email: string): Promise<AuthActionResult> {
  const parsed = PasswordRecoverySchema.safeParse({ email });
  if (!parsed.success) {
    return {
      success: false,
      code: "validation_error",
      message: "A valid email address is required.",
    };
  }

  let supabase;
  try {
    supabase = createClient();
  } catch {
    return configurationError();
  }

  const { error } = await supabase.auth.resend({
    type: "signup",
    email: parsed.data.email,
    options: { emailRedirectTo: `${window.location.origin}/auth/callback` },
  });
  if (error) {
    const { code, message } = classifyAuthError(error);
    return { success: false, code, message };
  }
  return {
    success: true,
    message: "If the address still needs verification, a new confirmation email has been sent.",
  };
}

export async function signInWithGoogle(
  nextPath = "/dashboard"
): Promise<AuthActionResult> {
  let supabase;
  try {
    supabase = createClient();
  } catch {
    return configurationError();
  }

  const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}`;
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo,
      queryParams: { prompt: "select_account" },
    },
  });
  if (error) {
    const { code, message } = classifyAuthError(error);
    return { success: false, code, message };
  }
  if (!data.url) {
    return {
      success: false,
      code: "unknown_error",
      message: "Google sign-in could not be started.",
    };
  }
  window.location.assign(data.url);
  return { success: true };
}

// -----------------------------------------------------------------------------
// Logout
// -----------------------------------------------------------------------------

/**
 * Signs the current user out of Supabase Auth.
 * Clears the session cookie. Idempotent — safe to call when already signed out.
 */
export async function signOut(): Promise<AuthActionResult> {
  let supabase;
  try {
    supabase = createClient();
  } catch {
    return configurationError();
  }
  const { error } = await supabase.auth.signOut();

  if (error) {
    const { code, message } = classifyAuthError(error);
    return { success: false, code, message };
  }

  return { success: true };
}

// -----------------------------------------------------------------------------
// Password recovery (request reset email)
// -----------------------------------------------------------------------------

/**
 * Requests a password recovery email.
 *
 * @param input Unknown; must match PasswordRecoverySchema.
 * @param redirectTo Optional URL Supabase will redirect the user to after
 *                   they click the email link. Must be an origin-relative
 *                   path or a fully qualified URL registered in Supabase's
 *                   "Redirect URLs" allowlist, otherwise Supabase will
 *                   silently fall back to the default Site URL.
 */
export async function requestPasswordReset(
  input: unknown,
  redirectTo?: string
): Promise<AuthActionResult> {
  const parsed = PasswordRecoverySchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      code: "validation_error",
      message: "Please check the form for errors.",
      fieldErrors: zodFieldErrors(parsed.error),
    };
  }

  let supabase;
  try {
    supabase = createClient();
  } catch {
    return configurationError();
  }
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo,
  });

  if (error) {
    const { code, message } = classifyAuthError(error);
    return { success: false, code, message };
  }

  // Security: always return the same success message whether or not the
  // email exists. This is intentional — returning "email not found"
  // would leak account existence to attackers.
  return {
    success: true,
    message: "If an account exists for that email, a reset link has been sent.",
  };
}

// -----------------------------------------------------------------------------
// Password update (after recovery link)
// -----------------------------------------------------------------------------

/**
 * Updates the authenticated user's password.
 *
 * IMPORTANT: This requires an active session. In the standard Supabase
 * flow, the user clicks a recovery email link → lands on `/auth/callback`
 * → the SSR helper exchanges the recovery token for a session → this
 * function is called with a valid session cookie.
 *
 * If no session exists, this returns `session_expired` rather than
 * pretending to succeed.
 *
 * The user's identity comes from the session cookie, NEVER from a
 * user-supplied ID parameter.
 */
export async function updatePassword(input: unknown): Promise<AuthActionResult> {
  const parsed = PasswordResetSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      code: "validation_error",
      message: "Please check the form for errors.",
      fieldErrors: zodFieldErrors(parsed.error),
    };
  }

  let supabase;
  try {
    supabase = createClient();
  } catch {
    return configurationError();
  }

  // Guard: verify a session exists BEFORE calling updateUser.
  // Prevents a confusing "Auth session missing" error from Supabase
  // for users who land here directly without a valid recovery session.
  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
  if (sessionError || !sessionData.session) {
    return {
      success: false,
      code: "session_expired",
      message: "Your reset link has expired. Please request a new password reset email.",
    };
  }

  const { error } = await supabase.auth.updateUser({
    password: parsed.data.password,
  });

  if (error) {
    const { code, message } = classifyAuthError(error);
    return { success: false, code, message };
  }

  return {
    success: true,
    message: "Password updated. You can now log in with your new password.",
  };
}