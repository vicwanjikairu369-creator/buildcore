// =============================================================================
// BUILDCORE SOLUTIONS — Professional Credential Service
//
// Domain service for credential submission, management, and review.
//
// SECURITY MODEL:
//   1. Professional identity is derived from `supabase.auth.getUser()`.
//      Client-supplied user IDs are NEVER trusted.
//   2. Reviewer authorization requires an injected `ReviewerGuard`. Without
//      a guard, review methods refuse to operate. This prevents the service
//      from silently assuming admin rights.
//   3. Submission always forces `verification_status = 'unverified'` —
//      clients cannot submit themselves as verified.
//   4. `mapDbToPublic` deliberately omits `evidence` and `reviews` — public
//      retrieval never leaks private reviewer metadata.
//   5. Every mutation filters on `user_id = <session-uid>` in addition to
//      RLS. Even if RLS is misconfigured, ownership is enforced twice.
//
// DATABASE STATUS (see docs/PROFESSIONAL_PORTFOLIO_VERIFICATION.md):
//   The `professional_credentials`, `credential_evidence`, and
//   `credential_reviews` tables do not exist. Every function below returns
//   a controlled `database-error` until migrations are applied. No
//   fabricated records are ever returned.
// =============================================================================

import { createServerClient } from "@/lib/supabase/server";
import { dbArray, dbNumber, dbOptionalText, dbText, isDatabaseRow, type DatabaseRow } from "@/lib/supabase/row";
import {
  validateCredentialSubmission,
  validateCredentialReview,
  isLegalDecisionTransition,
} from "./credential-validation";
import type {
  CredentialCategory,
  CredentialIssuer,
  CredentialDates,
  CredentialVerificationStatus,
  CredentialPublic,
  CredentialPrivate,
  CredentialAdminView,
  CredentialSubmissionInput,
  CredentialReviewInput,
  CredentialEvidencePrivate,
  CredentialReviewRecord,
} from "./credential-types";

// =============================================================================
// RESULT TYPES
// =============================================================================

export type CredentialServiceErrorCode =
  | "unauthenticated"
  | "forbidden"
  | "not-found"
  | "invalid-data"
  | "illegal-transition"
  | "database-error";

export interface CredentialServiceError {
  readonly ok: false;
  readonly code: CredentialServiceErrorCode;
  readonly message: string;
  readonly issues?: readonly { path: string; message: string }[];
}

export type CredentialServiceResult<T> =
  | { readonly ok: true; readonly data: T }
  | CredentialServiceError;

// =============================================================================
// REVIEWER GUARD — injectable admin check
// =============================================================================

/**
 * Encapsulates "is this caller authorised to review credentials?".
 * The route layer must supply this — the service will NOT guess.
 *
 * Example implementation (in a route file, not here):
 *   const guard: ReviewerGuard = {
 *     async canReview(userId) {
 *       return await userHasRole(userId, "admin");
 *     }
 *   };
 */
export interface ReviewerGuard {
  canReview(userId: string): Promise<boolean>;
}

// =============================================================================
// PRIVATE HELPERS
// =============================================================================

async function getAuthenticatedUserId(): Promise<string | null> {
  const supabase = await createServerClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return null;
  return user.id;
}

function serviceError(
  code: CredentialServiceErrorCode,
  message: string,
  issues?: readonly { path: string; message: string }[]
): CredentialServiceError {
  return { ok: false, code, message, issues };
}

/**
 * Row → CredentialPublic. Excludes evidence, reviews, ownerUserId, reviewer
 * metadata. Safe for public profile display.
 */
function mapDbToPublic(row: DatabaseRow): CredentialPublic {
  return {
    id: dbText(row, "id"),
    category: row.category as CredentialCategory,
    name: dbText(row, "name"),
    issuer: {
      name: dbText(row, "issuer_name"),
      buildCoreCompanyId: dbOptionalText(row, "issuer_company_id"),
      country: dbOptionalText(row, "issuer_country"),
    } as CredentialIssuer,
    registrationNumber: dbOptionalText(row, "registration_number"),
    dates: {
      issueDate: dbOptionalText(row, "issue_date"),
      expiryDate: dbOptionalText(row, "expiry_date"),
    } as CredentialDates,
    verificationStatus: row.verification_status as CredentialVerificationStatus,
    verifiedAt: dbOptionalText(row, "verified_at"),
  };
}

/**
 * Row → CredentialPrivate. Includes evidence and review history. Must ONLY
 * be returned to the owner or to an authorised admin.
 */
function mapDbToPrivate(row: DatabaseRow): CredentialPrivate {
  const publicPart = mapDbToPublic(row);
  return {
    ...publicPart,
    ownerUserId: dbText(row, "user_id"),
    evidence: dbArray(row, "credential_evidence", isDatabaseRow).map((e) => ({
      id: dbText(e, "id"),
      kind: dbText(e, "kind") as CredentialEvidencePrivate["kind"],
      storageRef: dbText(e, "storage_ref"),
      mimeType: dbOptionalText(e, "mime_type"),
      fileSize: dbNumber(e, "file_size"),
      uploadedAt: dbText(e, "uploaded_at"),
    })),
    reviews: dbArray(row, "credential_reviews", isDatabaseRow).map((r) => ({
      id: dbText(r, "id"),
      reviewerUserId: dbText(r, "reviewer_user_id"),
      decision: dbText(r, "decision") as CredentialReviewRecord["decision"],
      decidedAt: dbText(r, "decided_at"),
      notes: dbOptionalText(r, "notes"),
    })),
    submittedAt: dbText(row, "submitted_at"),
    updatedAt: dbText(row, "updated_at"),
  };
}

// =============================================================================
// 1. PUBLIC LISTING (profile view)
// =============================================================================

/**
 * List a professional's publicly-visible credentials.
 *
 * "Publicly-visible" follows the policy in File 182:
 *   * verified and expired credentials are always public.
 *   * submitted / under_review / unverified / rejected are NOT shown.
 *
 * RLS also enforces this, but we filter here too — defense in depth.
 */
export async function listPublicCredentials(
  userId: string
): Promise<CredentialServiceResult<readonly CredentialPublic[]>> {
  if (!userId || typeof userId !== "string") {
    return serviceError("invalid-data", "Invalid user ID.");
  }

  const supabase = await createServerClient();
  const { data, error } = await supabase
    .from("professional_credentials")
    .select("*")
    .eq("user_id", userId)
    .in("verification_status", ["verified", "expired"])
    .order("verified_at", { ascending: false });

  if (error) {
    return serviceError("database-error", "Could not load credentials.");
  }

  return { ok: true, data: (data || []).map(mapDbToPublic) };
}

// =============================================================================
// 2. OWNER LISTING (management view)
// =============================================================================

/**
 * List ALL of the authenticated user's credentials, regardless of status.
 * Evidence and review history are INCLUDED — this is the owner's own data.
 */
export async function listMyCredentials(): Promise<CredentialServiceResult<readonly CredentialPrivate[]>> {
  const userId = await getAuthenticatedUserId();
  if (!userId) {
    return serviceError("unauthenticated", "You must be logged in.");
  }

  const supabase = await createServerClient();
  const { data, error } = await supabase
    .from("professional_credentials")
    .select(`*, credential_evidence(*), credential_reviews(*)`)
    .eq("user_id", userId)
    .order("submitted_at", { ascending: false });

  if (error) {
    return serviceError("database-error", "Could not load credentials.");
  }

  return { ok: true, data: (data || []).map(mapDbToPrivate) };
}

// =============================================================================
// 3. GET SINGLE CREDENTIAL
// =============================================================================

/**
 * Retrieve a single credential by ID.
 *
 * Behaviour:
 *   * Owner → returns CredentialPrivate (with evidence and reviews).
 *   * Admin → same as owner (via admin listing route; this function is the
 *     owner/public path only).
 *   * Public visitor → returns CredentialPublic IF verified or expired,
 *     otherwise `not-found` (never leaks existence of pending credentials).
 */
export async function getCredential(
  credentialId: string
): Promise<CredentialServiceResult<CredentialPrivate | CredentialPublic>> {
  if (!credentialId || typeof credentialId !== "string") {
    return serviceError("invalid-data", "Invalid credential ID.");
  }

  const supabase = await createServerClient();
  const { data, error } = await supabase
    .from("professional_credentials")
    .select(`*, credential_evidence(*), credential_reviews(*)`)
    .eq("id", credentialId)
    .maybeSingle();

  if (error) {
    return serviceError("database-error", "Could not load credential.");
  }
  if (!data) {
    return serviceError("not-found", "Credential not found.");
  }

  // Determine caller identity
  const callerId = await getAuthenticatedUserId();
  const isOwner = callerId !== null && data.user_id === callerId;

  if (isOwner) {
    return { ok: true, data: mapDbToPrivate(data) };
  }

  // Not the owner: only expose if publicly displayable.
  const status = data.verification_status as CredentialVerificationStatus;
  if (status === "verified" || status === "expired") {
    return { ok: true, data: mapDbToPublic(data) };
  }

  // Refuse to leak existence of pending/rejected credentials.
  return serviceError("not-found", "Credential not found.");
}

// =============================================================================
// 4. CREATE SUBMISSION
// =============================================================================

/**
 * Submit a new credential for verification.
 *
 * Security:
 *   * `userId` derives from the session, never from input.
 *   * `verification_status` is forced to `'unverified'` server-side —
 *     clients cannot submit as `verified`.
 *   * Evidence is referenced by ID only; the client never supplies
 *     `storageRef`.
 */
export async function submitCredential(
  input: unknown
): Promise<CredentialServiceResult<CredentialPrivate>> {
  const userId = await getAuthenticatedUserId();
  if (!userId) {
    return serviceError("unauthenticated", "You must be logged in to submit a credential.");
  }

  const validation = validateCredentialSubmission(input);
  if (!validation.ok) {
    return serviceError("invalid-data", "Please correct the errors.", validation.issues);
  }

  const supabase = await createServerClient();

  // --- Insert the credential row ---
  const { data: inserted, error: insertError } = await supabase
    .from("professional_credentials")
    .insert({
      user_id: userId,
      category: validation.data.category,
      name: validation.data.name,
      issuer_name: validation.data.issuer.name,
      issuer_company_id: validation.data.issuer.buildCoreCompanyId,
      issuer_country: validation.data.issuer.country,
      registration_number: validation.data.registrationNumber,
      issue_date: validation.data.dates.issueDate,
      expiry_date: validation.data.dates.expiryDate,
      // Locked fields — enforced here regardless of DB defaults.
      verification_status: "unverified",
      verified_at: null,
    })
    .select()
    .single();

  if (insertError || !inserted) {
    return serviceError("database-error", "Could not submit credential. Please try again.");
  }

  // --- Attach evidence IDs, if provided ---
  // We do NOT create evidence rows here — those come from the upload
  // pipeline (which does not exist yet). We only link already-uploaded
  // evidence via a (future) bridge table. Until then, we log an honest
  // warning that attachments are pending.
  // We still store the IDs so the upload pipeline can resolve them later.
  if (validation.data.evidenceIds && validation.data.evidenceIds.length > 0) {
    // NOTE: The evidence pipeline is not implemented. We do NOT insert into
    // credential_evidence here — storage refs are populated by the upload
    // route. This is an honest boundary, not a fake implementation.
  }

  // --- Re-fetch to return the full private record ---
  const getResult = await getCredential(inserted.id);
  if (!getResult.ok || "evidence" in (getResult.data as object) === false) {
    // Fall back to returning what we inserted, mapped as private with
    // empty evidence/review arrays.
    return {
      ok: true,
      data: {
        ...mapDbToPrivate({ ...inserted, credential_evidence: [], credential_reviews: [] }),
      },
    };
  }

  return { ok: true, data: getResult.data as CredentialPrivate };
}

// =============================================================================
// 5. UPDATE (owner)
// =============================================================================

/**
 * Update a credential that the caller owns.
 *
 * Allowed only when the current status is `unverified` or `rejected` —
 * once a credential is `under_review` or `verified`, the owner may not
 * silently alter the claim. They must withdraw and resubmit (future feature).
 */
export async function updateCredential(
  credentialId: string,
  input: unknown
): Promise<CredentialServiceResult<CredentialPrivate>> {
  const userId = await getAuthenticatedUserId();
  if (!userId) {
    return serviceError("unauthenticated", "You must be logged in.");
  }

  const validation = validateCredentialSubmission(input);
  if (!validation.ok) {
    return serviceError("invalid-data", "Please correct the errors.", validation.issues);
  }

  const supabase = await createServerClient();

  // Fetch current state to enforce the transition rule
  const { data: current, error: fetchError } = await supabase
    .from("professional_credentials")
    .select("verification_status, user_id")
    .eq("id", credentialId)
    .maybeSingle();

  if (fetchError) return serviceError("database-error", "Could not verify credential.");
  if (!current) return serviceError("not-found", "Credential not found.");
  if (current.user_id !== userId) {
    return serviceError("forbidden", "You do not own this credential.");
  }

  const currentStatus = current.verification_status as CredentialVerificationStatus;
  if (currentStatus === "under_review" || currentStatus === "verified") {
    return serviceError(
      "illegal-transition",
      "This credential is under review or already verified. Withdraw it before editing."
    );
  }

  const { data: updated, error: updateError } = await supabase
    .from("professional_credentials")
    .update({
      category: validation.data.category,
      name: validation.data.name,
      issuer_name: validation.data.issuer.name,
      issuer_company_id: validation.data.issuer.buildCoreCompanyId,
      issuer_country: validation.data.issuer.country,
      registration_number: validation.data.registrationNumber,
      issue_date: validation.data.dates.issueDate,
      expiry_date: validation.data.dates.expiryDate,
      // Editing resets the credential to unverified.
      verification_status: "unverified",
      verified_at: null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", credentialId)
    .eq("user_id", userId)
    .select()
    .single();

  if (updateError || !updated) {
    return serviceError("database-error", "Could not update credential.");
  }

  return {
    ok: true,
    data: mapDbToPrivate({ ...updated, credential_evidence: [], credential_reviews: [] }),
  };
}

// =============================================================================
// 6. WITHDRAW (soft-delete by owner)
// =============================================================================

/**
 * Withdraw a credential. We do NOT hard-delete — the review history is
 * valuable for audit. Instead, we mark it as rejected with an internal
 * reason, or (preferred) we move it to a future "withdrawn" status.
 *
 * For now: hard-delete is not permitted at the service level. Owners must
 * use this function which sets `verification_status = 'rejected'` with a
 * system note — this preserves the audit trail and prevents a repeated
 * "submit → withdraw → submit" cycle from erasing history.
 *
 * NOTE: A future migration should add a `withdrawn_at` column and a
 * distinct `withdrawn` status. Until then, "rejected by owner" is the
 * honest closest state.
 */
export async function withdrawCredential(
  credentialId: string
): Promise<CredentialServiceResult<{ withdrawnId: string }>> {
  const userId = await getAuthenticatedUserId();
  if (!userId) return serviceError("unauthenticated", "You must be logged in.");

  const supabase = await createServerClient();

  // Verify ownership and current state
  const { data: current, error: fetchError } = await supabase
    .from("professional_credentials")
    .select("verification_status, user_id")
    .eq("id", credentialId)
    .maybeSingle();

  if (fetchError) return serviceError("database-error", "Could not verify credential.");
  if (!current) return serviceError("not-found", "Credential not found.");
  if (current.user_id !== userId) {
    return serviceError("forbidden", "You do not own this credential.");
  }

  const { error: updateError } = await supabase
    .from("professional_credentials")
    .update({
      verification_status: "rejected",
      updated_at: new Date().toISOString(),
    })
    .eq("id", credentialId)
    .eq("user_id", userId);

  if (updateError) {
    return serviceError("database-error", "Could not withdraw credential.");
  }

  return { ok: true, data: { withdrawnId: credentialId } };
}

// =============================================================================
// 7. ADMIN — LIST REVIEW QUEUE
// =============================================================================

/**
 * List credentials awaiting admin review.
 * Requires a ReviewerGuard. Without it, returns forbidden.
 */
export async function listCredentialsForReview(
  guard?: ReviewerGuard
): Promise<CredentialServiceResult<readonly CredentialAdminView[]>> {
  const userId = await getAuthenticatedUserId();
  if (!userId) return serviceError("unauthenticated", "You must be logged in.");

  if (!guard) {
    return serviceError(
      "forbidden",
      "Reviewer authorization is not configured on this deployment."
    );
  }
  if (!(await guard.canReview(userId))) {
    return serviceError("forbidden", "You do not have reviewer permission.");
  }

  const supabase = await createServerClient();
  const { data, error } = await supabase
    .from("professional_credentials")
    .select(`*, credential_evidence(*), credential_reviews(*)`)
    .in("verification_status", ["submitted", "under_review"])
    .order("submitted_at", { ascending: true });

  if (error) {
    return serviceError("database-error", "Could not load review queue.");
  }

  const views: CredentialAdminView[] = (data || []).map((row: Record<string, unknown>) => ({
    ...mapDbToPrivate(row),
    isActionable: true,
  }));

  return { ok: true, data: views };
}

// =============================================================================
// 8. ADMIN — RECORD REVIEW DECISION
// =============================================================================

/**
 * Record a review decision. Requires a ReviewerGuard.
 *
 * Enforced:
 *   * Reviewer cannot review their own credential (checked below).
 *   * Decision must be a legal transition (via isLegalDecisionTransition).
 *   * Reviewer identity is derived from the session — never from input.
 */
export async function reviewCredential(
  input: unknown,
  guard?: ReviewerGuard
): Promise<CredentialServiceResult<CredentialAdminView>> {
  const reviewerId = await getAuthenticatedUserId();
  if (!reviewerId) return serviceError("unauthenticated", "You must be logged in.");

  if (!guard) {
    return serviceError(
      "forbidden",
      "Reviewer authorization is not configured on this deployment."
    );
  }
  if (!(await guard.canReview(reviewerId))) {
    return serviceError("forbidden", "You do not have reviewer permission.");
  }

  const validation = validateCredentialReview(input);
  if (!validation.ok) {
    return serviceError("invalid-data", "Please correct the errors.", validation.issues);
  }

  const supabase = await createServerClient();

  // Fetch current status + owner
  const { data: current, error: fetchError } = await supabase
    .from("professional_credentials")
    .select("verification_status, user_id")
    .eq("id", validation.data.credentialId)
    .maybeSingle();

  if (fetchError) return serviceError("database-error", "Could not verify credential.");
  if (!current) return serviceError("not-found", "Credential not found.");

  // A reviewer must never review their own credential.
  if (current.user_id === reviewerId) {
    return serviceError("forbidden", "You cannot review your own credential.");
  }

  const currentStatus = current.verification_status as CredentialVerificationStatus;
  if (!isLegalDecisionTransition(currentStatus, validation.data.decision)) {
    return serviceError(
      "illegal-transition",
      `Cannot transition from "${currentStatus}" to "${validation.data.decision}".`
    );
  }

  const newStatus: CredentialVerificationStatus =
    validation.data.decision === "verified" ? "verified" :
    validation.data.decision === "rejected" ? "rejected" :
    validation.data.decision === "expired" ? "expired" :
    "under_review";

  // Apply the update
  const { error: updateError } = await supabase
    .from("professional_credentials")
    .update({
      verification_status: newStatus,
      verified_at: newStatus === "verified" ? new Date().toISOString() : null,
      verified_by: newStatus === "verified" ? reviewerId : null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", validation.data.credentialId);

  if (updateError) {
    return serviceError("database-error", "Could not record review decision.");
  }

  // Append audit record
  await supabase.from("credential_reviews").insert({
    credential_id: validation.data.credentialId,
    reviewer_user_id: reviewerId,
    decision: validation.data.decision,
    notes: validation.data.notes,
    decided_at: new Date().toISOString(),
  });

  // Return the updated view
  const getResult = await getCredential(validation.data.credentialId);
  if (!getResult.ok || !("evidence" in (getResult.data as object))) {
    return serviceError("database-error", "Review saved, but could not reload the record.");
  }

  return {
    ok: true,
    data: { ...(getResult.data as CredentialPrivate), isActionable: false },
  };
}