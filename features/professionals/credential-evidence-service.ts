// =============================================================================
// BUILDCORE SOLUTIONS — Professional Credential Evidence Service
//
// Manages evidence METADATA attached to credential records. This service:
//   * Does NOT upload files (no upload route exists yet).
//   * Does NOT sign URLs (no storage bucket exists yet).
//   * Does NOT touch Cloudinary (no client exists yet).
//
// It manages the association between an already-uploaded storage reference
// (produced by a future upload pipeline) and a credential record, and it
// delegates signed-URL retrieval to an injected EvidenceStorageProvider.
//
// SECURITY MODEL:
//   1. Evidence is private by default — never exposed publicly.
//   2. `storageRef` is NEVER returned by any public path.
//   3. Only the credential owner or an authorised reviewer may access
//      metadata or signed URLs.
//   4. The owner cannot modify review metadata or verification status.
//   5. All identity comes from `supabase.auth.getUser()`.
//
// BLOCKERS (per File 181 + credential pipeline):
//   * No `credential_evidence` migration exists.
//   * No storage bucket for credentials exists.
//   * No upload pipeline exists (nothing produces `storageRef` values).
//   * No ReviewerGuard implementation exists (from File 184).
//   Every function below returns a controlled error until these exist.
// =============================================================================

import { createServerClient } from "@/lib/supabase/server";
import { dbOptionalText, dbText, dbNumber, type DatabaseRow } from "@/lib/supabase/row";
import type {
  CredentialEvidencePrivate,
  CredentialVerificationStatus,
} from "./credential-types";
import type {
  CredentialServiceResult,
  CredentialServiceErrorCode,
  ReviewerGuard,
} from "./credential-service";

// =============================================================================
// STORAGE PROVIDER INTERFACE
// =============================================================================

/**
 * Injected by the route layer. The route knows the actual bucket / Cloudinary
 * configuration. This service deliberately does not.
 *
 * Without a provider:
 *   * `addEvidenceToCredential` still works (it just links an existing
 *     `storageRef` — the pipeline must have produced that ref).
 *   * `getEvidenceSignedUrl` returns `forbidden` — the honest signal that
 *     secure retrieval is not configured.
 */
export interface EvidenceStorageProvider {
  /**
   * Generate a short-lived signed URL for a private evidence object.
   * MUST enforce that `userId` is authorised — the provider should not
   * blindly trust this call.
   */
  getSignedUrl(storageRef: string, userId: string): Promise<string | null>;

  /**
   * Optional: verify that a `storageRef` corresponds to an actual uploaded
   * object. Returns false if the object does not exist or the caller cannot
   * verify. This prevents attaching phantom refs.
   */
  verifyRefExists?(storageRef: string, userId: string): Promise<boolean>;
}

// =============================================================================
// CONSTANTS
// =============================================================================

const MAX_EVIDENCE_PER_CREDENTIAL = 10;

const ALLOWED_EVIDENCE_KINDS: readonly CredentialEvidencePrivate["kind"][] = [
  "certificate-scan",
  "issuer-letter",
  "supporting-document",
] as const;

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
  message: string
): { ok: false; code: CredentialServiceErrorCode; message: string } {
  return { ok: false, code, message };
}

/**
 * Fetch the credential's ownership + status, without exposing any private
 * fields to the caller. Used for authorization checks in every mutation.
 */
async function fetchCredentialOwnership(credentialId: string): Promise<
  | { ok: true; ownerUserId: string; verificationStatus: CredentialVerificationStatus }
  | { ok: false; code: CredentialServiceErrorCode; message: string }
> {
  if (!credentialId || typeof credentialId !== "string") {
    return serviceError("invalid-data", "Invalid credential ID.");
  }

  const supabase = await createServerClient();
  const { data, error } = await supabase
    .from("professional_credentials")
    .select("user_id, verification_status")
    .eq("id", credentialId)
    .maybeSingle();

  if (error) {
    return serviceError("database-error", "Could not verify credential.");
  }
  if (!data) {
    return serviceError("not-found", "Credential not found.");
  }
  return {
    ok: true,
    ownerUserId: data.user_id,
    verificationStatus: data.verification_status as CredentialVerificationStatus,
  };
}

/**
 * Verify the caller has access to the credential's evidence.
 *   * Owner → allowed.
 *   * Reviewer (per guard) → allowed.
 *   * Anyone else → forbidden.
 */
async function canAccessEvidence(
  credentialId: string,
  callerUserId: string,
  guard?: ReviewerGuard
): Promise<
  | { ok: true; role: "owner" | "reviewer" }
  | { ok: false; code: CredentialServiceErrorCode; message: string }
> {
  const ownership = await fetchCredentialOwnership(credentialId);
  if (!ownership.ok) return ownership;

  if (ownership.ownerUserId === callerUserId) {
    return { ok: true, role: "owner" };
  }

  if (guard && (await guard.canReview(callerUserId))) {
    return { ok: true, role: "reviewer" };
  }

  return serviceError("forbidden", "You do not have access to this credential's evidence.");
}

/**
 * Row → CredentialEvidencePrivate. Never leaks anything outside of the
 * fields the type declares.
 */
function mapEvidenceRow(row: DatabaseRow): CredentialEvidencePrivate {
  return {
    id: dbText(row, "id"),
    kind: dbText(row, "kind") as CredentialEvidencePrivate["kind"],
    storageRef: dbText(row, "storage_ref"),
    mimeType: dbOptionalText(row, "mime_type"),
    fileSize: dbNumber(row, "file_size"),
    uploadedAt: dbText(row, "uploaded_at"),
  };
}

// =============================================================================
// 1. ATTACH EVIDENCE
// =============================================================================

/**
 * Attach an already-uploaded evidence reference to a credential.
 *
 * The route layer is responsible for having obtained `storageRef` from the
 * upload pipeline. This service ONLY:
 *   * Verifies the caller owns the credential.
 *   * Verifies the credential is in a mutable state.
 *   * Verifies the `storageRef` belongs to this user (via provider, if supplied).
 *   * Inserts the metadata row.
 */
export async function addEvidenceToCredential(
  credentialId: string,
  payload: {
    kind: CredentialEvidencePrivate["kind"];
    storageRef: string;
    mimeType?: string;
    fileSize?: number;
  },
  storage?: EvidenceStorageProvider
): Promise<CredentialServiceResult<CredentialEvidencePrivate>> {
  const userId = await getAuthenticatedUserId();
  if (!userId) {
    return serviceError("unauthenticated", "You must be logged in.");
  }

  // --- Validate payload shape ---
  if (!payload || typeof payload !== "object") {
    return serviceError("invalid-data", "Evidence payload is required.");
  }
  if (!ALLOWED_EVIDENCE_KINDS.includes(payload.kind)) {
    return serviceError(
      "invalid-data",
      `Invalid evidence kind. Allowed: ${ALLOWED_EVIDENCE_KINDS.join(", ")}.`
    );
  }
  if (typeof payload.storageRef !== "string" || payload.storageRef.trim().length === 0) {
    return serviceError("invalid-data", "Evidence storageRef is required.");
  }
  if (payload.storageRef.length > 500) {
    return serviceError("invalid-data", "Evidence storageRef is too long.");
  }

  // --- Verify ownership ---
  const ownership = await fetchCredentialOwnership(credentialId);
  if (!ownership.ok) return ownership;
  if (ownership.ownerUserId !== userId) {
    return serviceError("forbidden", "You do not own this credential.");
  }

  // --- Verify mutable state ---
  // Once a credential is under_review or verified, the owner may not
  // silently swap evidence — that would allow post-review alteration.
  if (
    ownership.verificationStatus === "under_review" ||
    ownership.verificationStatus === "verified"
  ) {
    return serviceError(
      "illegal-transition",
      "This credential is under review or already verified. Evidence cannot be changed."
    );
  }

  // --- Optional storage verification ---
  if (storage?.verifyRefExists) {
    const exists = await storage.verifyRefExists(payload.storageRef, userId);
    if (!exists) {
      return serviceError(
        "invalid-data",
        "The provided evidence reference could not be verified as an uploaded file."
      );
    }
  }

  // --- Enforce per-credential cap ---
  const supabase = await createServerClient();
  const { count, error: countError } = await supabase
    .from("credential_evidence")
    .select("id", { count: "exact", head: true })
    .eq("credential_id", credentialId);

  if (countError) {
    return serviceError("database-error", "Could not verify evidence count.");
  }
  if ((count ?? 0) >= MAX_EVIDENCE_PER_CREDENTIAL) {
    return serviceError(
      "invalid-data",
      `Maximum ${MAX_EVIDENCE_PER_CREDENTIAL} evidence items per credential.`
    );
  }

  // --- Reject duplicate storageRef on same credential ---
  const { data: existing } = await supabase
    .from("credential_evidence")
    .select("id")
    .eq("credential_id", credentialId)
    .eq("storage_ref", payload.storageRef)
    .maybeSingle();

  if (existing) {
    return serviceError("invalid-data", "This evidence is already attached to this credential.");
  }

  // --- Insert ---
  const { data: inserted, error: insertError } = await supabase
    .from("credential_evidence")
    .insert({
      credential_id: credentialId,
      kind: payload.kind,
      storage_ref: payload.storageRef,
      mime_type: payload.mimeType,
      file_size: payload.fileSize,
      uploaded_at: new Date().toISOString(),
    })
    .select()
    .single();

  if (insertError || !inserted) {
    return serviceError("database-error", "Could not attach evidence.");
  }

  return { ok: true, data: mapEvidenceRow(inserted) };
}

// =============================================================================
// 2. LIST EVIDENCE (OWNER + REVIEWER)
// =============================================================================

/**
 * List evidence metadata for a credential. Visible to the owner and to
 * authorised reviewers. Public visitors are rejected — evidence is never
 * public metadata.
 *
 * NOTE: `storageRef` IS returned here — it's metadata, not a usable URL,
 * and only the owner/reviewer can reach this function. Signed URLs are
 * only produced by `getEvidenceSignedUrl`.
 */
export async function listEvidenceForCredential(
  credentialId: string,
  guard?: ReviewerGuard
): Promise<CredentialServiceResult<readonly CredentialEvidencePrivate[]>> {
  const userId = await getAuthenticatedUserId();
  if (!userId) return serviceError("unauthenticated", "You must be logged in.");

  const access = await canAccessEvidence(credentialId, userId, guard);
  if (!access.ok) return access;

  const supabase = await createServerClient();
  const { data, error } = await supabase
    .from("credential_evidence")
    .select("*")
    .eq("credential_id", credentialId)
    .order("uploaded_at", { ascending: true });

  if (error) {
    return serviceError("database-error", "Could not load evidence.");
  }

  return { ok: true, data: (data || []).map(mapEvidenceRow) };
}

// =============================================================================
// 3. GET SIGNED URL
// =============================================================================

/**
 * Produce a short-lived signed URL for a single evidence item.
 *
 * This service NEVER generates URLs itself — it delegates to the injected
 * provider. Without a provider, the function returns `forbidden`, which
 * honestly signals "storage is not yet configured for signed access".
 *
 * Even with a provider, we only allow owner/reviewer access (checked here).
 */
export async function getEvidenceSignedUrl(
  evidenceId: string,
  guard: ReviewerGuard | undefined,
  storage: EvidenceStorageProvider | undefined
): Promise<CredentialServiceResult<{ url: string; expiresInSeconds: number }>> {
  const userId = await getAuthenticatedUserId();
  if (!userId) return serviceError("unauthenticated", "You must be logged in.");

  if (!storage) {
    return serviceError(
      "forbidden",
      "Secure evidence retrieval is not configured on this deployment."
    );
  }

  // Look up the evidence row to find its credential and storageRef
  const supabase = await createServerClient();
  const { data: row, error } = await supabase
    .from("credential_evidence")
    .select("id, credential_id, storage_ref")
    .eq("id", evidenceId)
    .maybeSingle();

  if (error) return serviceError("database-error", "Could not verify evidence.");
  if (!row) return serviceError("not-found", "Evidence not found.");

  // Authorise via the credential
  const access = await canAccessEvidence(row.credential_id, userId, guard);
  if (!access.ok) return access;

  // Delegate URL generation
  const url = await storage.getSignedUrl(row.storage_ref, userId);
  if (!url) {
    // Provider refused or failed — surface a controlled error, never a
    // fabricated URL.
    return serviceError("forbidden", "Could not generate a secure URL for this evidence.");
  }

  // The provider determines actual expiry; we report a conservative value.
  return { ok: true, data: { url, expiresInSeconds: 60 } };
}

// =============================================================================
// 4. REMOVE EVIDENCE
// =============================================================================

/**
 * Remove an evidence association from a credential.
 *
 * IMPORTANT:
 *   * This deletes the `credential_evidence` row only.
 *   * The underlying storage object is PRESERVED (same policy as portfolio
 *     media). Storage lifecycle is a separate concern that requires
 *     ownership/reference checks before deletion — out of scope for this
 *     service.
 *   * Once a credential is under_review or verified, the owner may not
 *     remove evidence — the audit trail must stay intact.
 */
export async function removeEvidenceFromCredential(
  evidenceId: string
): Promise<CredentialServiceResult<{ detachedId: string; assetPreserved: true }>> {
  const userId = await getAuthenticatedUserId();
  if (!userId) return serviceError("unauthenticated", "You must be logged in.");

  const supabase = await createServerClient();

  // Fetch evidence + parent credential
  const { data: row, error } = await supabase
    .from("credential_evidence")
    .select("id, credential_id")
    .eq("id", evidenceId)
    .maybeSingle();

  if (error) return serviceError("database-error", "Could not verify evidence.");
  if (!row) return serviceError("not-found", "Evidence not found.");

  // Ownership + state check
  const ownership = await fetchCredentialOwnership(row.credential_id);
  if (!ownership.ok) return ownership;
  if (ownership.ownerUserId !== userId) {
    return serviceError("forbidden", "You do not own this credential.");
  }
  if (
    ownership.verificationStatus === "under_review" ||
    ownership.verificationStatus === "verified"
  ) {
    return serviceError(
      "illegal-transition",
      "Evidence cannot be removed while the credential is under review or verified."
    );
  }

  const { error: deleteError } = await supabase
    .from("credential_evidence")
    .delete()
    .eq("id", evidenceId);

  if (deleteError) {
    return serviceError("database-error", "Could not remove evidence.");
  }

  // Underlying storage object is preserved — see function doc.
  return { ok: true, data: { detachedId: evidenceId, assetPreserved: true } };
}