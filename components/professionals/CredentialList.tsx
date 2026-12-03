"use client";

// =============================================================================
// BUILDCORE SOLUTIONS — Professional Credential List
//
// Reusable component for displaying a professional's credentials.
//
// Modes:
//   * Owner view  — editable credentials, edit/withdraw actions available.
//   * Public view — read-only, only verified/expired credentials shown.
//
// DATA PATHS:
//   * Owner mode fetches from `/api/professionals/credentials` (File 186).
//   * Public mode expects `initialCredentials` as a prop (the Server
//     Component parent calls `listPublicCredentials(userId)` directly —
//     there is no public collection endpoint).
//
// The `isOwner` decision is derived from the `ownerUserId` prop supplied by
// the parent Server Component. This component never derives ownership from
// client state.
// =============================================================================

import { useState, useEffect, useCallback, useTransition } from "react";
import { useRouter } from "next/navigation";
import type {
  CredentialCategory,
  CredentialPrivate,
  CredentialPublic,
  CredentialVerificationStatus,
} from "@/features/professionals/credential-types";
import { CredentialForm } from "./CredentialForm";
import { Button } from "@/components/ui/Button";

// =============================================================================
// PROPS
// =============================================================================

export interface CredentialListProps {
  /**
   * The user whose credentials are being shown.
   * Required in both owner and public modes.
   */
  userId: string;

  /**
   * The logged-in user's ID (server-derived). When it matches `userId`,
   * the list renders in owner mode with management actions.
   */
  ownerUserId?: string;

  /**
   * Required in public mode. Pre-rendered by the parent Server Component
   * (which calls `listPublicCredentials` directly). Should contain only
   * verified/expired credentials — that function already filters.
   *
   * In owner mode this is ignored: the component fetches its own data so
   * that every status is visible.
   */
  initialCredentials?: readonly CredentialPublic[];

  /** Optional override for the heading. */
  heading?: string;
}

type LoadState =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "loaded"; credentials: readonly CredentialPrivate[] }
  | { kind: "empty" }
  | { kind: "unavailable"; message: string }
  | { kind: "error"; message: string }
  | { kind: "config-needed"; message: string };

// =============================================================================
// COMPONENT
// =============================================================================

export function CredentialList({
  userId,
  ownerUserId,
  initialCredentials,
  heading = "Credentials",
}: CredentialListProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const isOwner = Boolean(ownerUserId) && ownerUserId === userId;

  // Public mode uses initialCredentials; owner mode fetches.
  const [loadState, setLoadState] = useState<LoadState>(() => {
    if (!isOwner) {
      if (!initialCredentials) {
        return {
          kind: "config-needed",
          message:
            "Public credentials must be supplied by the parent Server Component.",
        };
      }
      // Public path: filter to displayable states defensively — the parent
      // should already do this, but we double-check.
      const visible = initialCredentials.filter(
        (c) =>
          c.verificationStatus === "verified" || c.verificationStatus === "expired"
      );
      return visible.length === 0
        ? { kind: "empty" }
        : {
            kind: "loaded",
            credentials: visible.map(publicToPrivateAdapter),
          };
    }
    return { kind: "idle" };
  });

  // ---------------------------------------------------------------------------
  // Owner fetch
  // ---------------------------------------------------------------------------
  const fetchCredentials = useCallback(async () => {
    setLoadState({ kind: "loading" });
    try {
      const response = await fetch("/api/professionals/credentials", {
        cache: "no-store",
      });
      const body = await response.json().catch(() => null);

      if (!response.ok || !body?.ok) {
        const code = body?.error?.code;
        if (code === "database-error") {
          setLoadState({
            kind: "unavailable",
            message:
              "Credential storage is being set up. Please check back soon.",
          });
          return;
        }
        setLoadState({
          kind: "error",
          message: body?.error?.message ?? "Could not load credentials.",
        });
        return;
      }

      const credentials: readonly CredentialPrivate[] = body.data ?? [];
      setLoadState(
        credentials.length === 0
          ? { kind: "empty" }
          : { kind: "loaded", credentials }
      );
    } catch {
      setLoadState({
        kind: "error",
        message: "Network error. Please check your connection.",
      });
    }
  }, []);

  useEffect(() => {
    if (isOwner && loadState.kind === "idle") {
      void fetchCredentials();
    }
  }, [isOwner, loadState.kind, fetchCredentials]);

  // ---------------------------------------------------------------------------
  // Owner actions
  // ---------------------------------------------------------------------------
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingCredential, setEditingCredential] = useState<
    CredentialPrivate | undefined
  >(undefined);

  function openCreate() {
    setEditingCredential(undefined);
    setIsFormOpen(true);
  }

  function openEdit(c: CredentialPrivate) {
    setEditingCredential(c);
    setIsFormOpen(true);
  }

  function closeForm() {
    setIsFormOpen(false);
    setEditingCredential(undefined);
  }

  function handleFormSuccess() {
    closeForm();
    startTransition(() => {
      router.refresh();
    });
    void fetchCredentials();
  }

  // ---------------------------------------------------------------------------
  // Withdraw (soft-delete via API DELETE = withdraw)
  // ---------------------------------------------------------------------------
  const [withdrawingId, setWithdrawingId] = useState<string | null>(null);
  const [withdrawError, setWithdrawError] = useState<string | null>(null);

  async function handleWithdraw(c: CredentialPrivate) {
    if (withdrawingId) return;

    const confirmed = window.confirm(
      `Withdraw "${c.name}"? It will no longer appear on your profile and the verification status will be reset.`
    );
    if (!confirmed) return;

    setWithdrawingId(c.id);
    setWithdrawError(null);

    try {
      const response = await fetch(
        `/api/professionals/credentials/${encodeURIComponent(c.id)}`,
        { method: "DELETE" }
      );
      const body = await response.json().catch(() => null);

      if (!response.ok || !body?.ok) {
        setWithdrawError(
          body?.error?.message ?? "Could not withdraw credential."
        );
        return;
      }

      // Update local state: mark as rejected (the service's withdraw result).
      setLoadState((prev) => {
        if (prev.kind !== "loaded") return prev;
        return {
          kind: "loaded",
          credentials: prev.credentials.map((item) =>
            item.id === c.id
              ? { ...item, verificationStatus: "rejected" as CredentialVerificationStatus }
              : item
          ),
        };
      });

      startTransition(() => {
        router.refresh();
      });
    } catch {
      setWithdrawError("Network error. Please try again.");
    } finally {
      setWithdrawingId(null);
    }
  }

  const busy = isPending || Boolean(withdrawingId);

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------
  return (
    <section aria-labelledby="credential-list-heading" className="w-full">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6">
        <div>
          <h2
            id="credential-list-heading"
            className="text-xl font-semibold text-[#171717]"
          >
            {heading}
          </h2>
          {loadState.kind === "loaded" && (
            <p className="text-sm text-[#65676B] mt-1">
              {loadState.credentials.length}{" "}
              {loadState.credentials.length === 1 ? "credential" : "credentials"}
            </p>
          )}
        </div>

        {isOwner && !isFormOpen && (
          <Button
            onClick={openCreate}
            disabled={busy}
            className="bg-[#0866FF] hover:bg-blue-700 text-white w-full sm:w-auto"
          >
            Add credential
          </Button>
        )}
      </div>

      {/* Inline form */}
      {isFormOpen && (
        <div className="mb-8">
          <CredentialForm
            initialCredential={editingCredential}
            onSuccess={handleFormSuccess}
            onCancel={closeForm}
          />
        </div>
      )}

      {/* Withdraw error alert */}
      {withdrawError && (
        <div
          role="alert"
          className="mb-4 text-sm text-[#171717] bg-[#F2F4F7] border border-[#E4E6EB] border-l-4 border-l-[#B3261E] rounded-sm px-4 py-3"
        >
          {withdrawError}
        </div>
      )}

      {/* Content */}
      {loadState.kind === "loading" && <LoadingState />}
      {loadState.kind === "idle" && <LoadingState />}
      {loadState.kind === "config-needed" && (
        <ConfigNeededState message={loadState.message} />
      )}
      {loadState.kind === "error" && (
        <ErrorState message={loadState.message} onRetry={fetchCredentials} />
      )}
      {loadState.kind === "unavailable" && (
        <UnavailableState message={loadState.message} />
      )}
      {loadState.kind === "empty" && (
        <EmptyState isOwner={isOwner} onCreate={openCreate} />
      )}
      {loadState.kind === "loaded" && (
        <ul className="space-y-3">
          {loadState.credentials.map((c) => (
            <li key={c.id}>
              <CredentialCard
                credential={c}
                isOwner={isOwner}
                busy={busy}
                isWithdrawing={withdrawingId === c.id}
                onEdit={() => openEdit(c)}
                onWithdraw={() => handleWithdraw(c)}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

// =============================================================================
// CREDENTIAL CARD
// =============================================================================

const CATEGORY_LABELS: Record<CredentialCategory, string> = {
  "academic-qualification": "Academic qualification",
  "professional-licence": "Professional licence",
  certification: "Certification",
  "professional-membership": "Professional membership",
  "specialist-training": "Specialist training",
  other: "Credential",
};

function CredentialCard({
  credential,
  isOwner,
  busy,
  isWithdrawing,
  onEdit,
  onWithdraw,
}: {
  credential: CredentialPrivate;
  isOwner: boolean;
  busy: boolean;
  isWithdrawing: boolean;
  onEdit: () => void;
  onWithdraw: () => void;
}) {
  const canEdit =
    isOwner &&
    (credential.verificationStatus === "unverified" ||
      credential.verificationStatus === "rejected");

  const canWithdraw =
    isOwner &&
    credential.verificationStatus !== "expired" &&
    credential.verificationStatus !== "verified";

  return (
    <article className="bg-[#FFFFFF] border border-[#E4E6EB] rounded-md p-5">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
        <div className="flex-1 min-w-0">
          {/* Title */}
          <h3 className="text-base font-semibold text-[#171717] mb-1 break-words">
            {credential.name}
          </h3>

          {/* Issuer + Category */}
          <div className="text-sm text-[#65676B]">
            <span>{credential.issuer.name}</span>
            {credential.issuer.country && (
              <span className="ml-1 text-xs">({credential.issuer.country})</span>
            )}
            <span className="mx-2" aria-hidden="true">·</span>
            <span>{CATEGORY_LABELS[credential.category] ?? credential.category}</span>
          </div>

          {/* Dates + Registration number */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#65676B] mt-2">
            {credential.dates.issueDate && (
              <span>Issued {credential.dates.issueDate}</span>
            )}
            {credential.dates.expiryDate && (
              <span>Expires {credential.dates.expiryDate}</span>
            )}
            {!credential.dates.issueDate && !credential.dates.expiryDate && (
              <span>No dates recorded</span>
            )}
            {credential.registrationNumber && isOwner && (
              <span className="text-[#65676B]">
                Ref: {credential.registrationNumber}
              </span>
            )}
          </div>
        </div>

        {/* Status badge */}
        <div className="flex-shrink-0">
          <StatusBadge status={credential.verificationStatus} />
        </div>
      </div>

      {/* Status explanation */}
      <StatusExplanation status={credential.verificationStatus} isOwner={isOwner} />

      {/* Owner actions */}
      {isOwner && (canEdit || canWithdraw) && (
        <div className="mt-4 pt-4 border-t border-[#E4E6EB] flex flex-wrap gap-2">
          {canEdit && (
            <Button
              variant="outline"
              onClick={onEdit}
              disabled={busy}
              className="text-sm"
            >
              Edit
            </Button>
          )}
          {canWithdraw && (
            <Button
              variant="outline"
              onClick={onWithdraw}
              disabled={busy || isWithdrawing}
              className="text-sm text-[#B3261E] border-[#E4E6EB] hover:bg-[#F2F4F7]"
            >
              {isWithdrawing ? "Withdrawing..." : "Withdraw"}
            </Button>
          )}
        </div>
      )}
    </article>
  );
}

// =============================================================================
// STATUS BADGE (never colour alone — always text + icon shape)
// =============================================================================

function StatusBadge({ status }: { status: CredentialVerificationStatus }) {
  // Text + colour + implicit icon shape via a leading dot. The dot's SHAPE
  // (filled vs. outlined) differs by status so colour is never the sole cue.
  const styles: Record<
    CredentialVerificationStatus,
    { label: string; fg: string; bg: string; border: string; dot: string }
  > = {
    unverified: {
      label: "Unverified",
      fg: "#65676B",
      bg: "#F2F4F7",
      border: "#E4E6EB",
      dot: "○",
    },
    submitted: {
      label: "Submitted",
      fg: "#65676B",
      bg: "#F2F4F7",
      border: "#E4E6EB",
      dot: "○",
    },
    under_review: {
      label: "Under review",
      fg: "#E6A23C",
      bg: "#FEF6E7",
      border: "#F4D399",
      dot: "◐",
    },
    verified: {
      label: "Verified",
      fg: "#16A36A",
      bg: "#E8F6EF",
      border: "#9CD9BC",
      dot: "●",
    },
    rejected: {
      label: "Rejected",
      fg: "#B3261E",
      bg: "#FDECEA",
      border: "#F4A5A0",
      dot: "✕",
    },
    expired: {
      label: "Expired",
      fg: "#65676B",
      bg: "#F2F4F7",
      border: "#E4E6EB",
      dot: "◌",
    },
  };

  const s = styles[status];
  return (
    <span
      className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-sm whitespace-nowrap"
      style={{
        color: s.fg,
        backgroundColor: s.bg,
        border: `1px solid ${s.border}`,
      }}
    >
      <span aria-hidden="true" style={{ color: s.fg }}>{s.dot}</span>
      {s.label}
    </span>
  );
}

// =============================================================================
// STATUS EXPLANATION
// =============================================================================

function StatusExplanation({
  status,
  isOwner,
}: {
  status: CredentialVerificationStatus;
  isOwner: boolean;
}) {
  // Explanations shown only where the meaning is not obvious from the badge.
  // Public visitors see nothing beyond the badge — the badge already
  // communicates the state; internal details are owner-only.
  if (!isOwner) return null;

  if (status === "under_review") {
    return (
      <p className="mt-3 text-xs text-[#65676B]">
        A BuildCore reviewer is checking this credential. You will be notified
        when a decision is made.
      </p>
    );
  }
  if (status === "rejected") {
    return (
      <p className="mt-3 text-xs text-[#65676B]">
        This credential was not approved, or it was withdrawn. You can edit and
        resubmit it for review.
      </p>
    );
  }
  if (status === "expired") {
    return (
      <p className="mt-3 text-xs text-[#65676B]">
        This credential&apos;s validity has lapsed. It remains on your profile as
        historical record. Resubmit an updated version if it has been renewed.
      </p>
    );
  }
  if (status === "submitted" || status === "unverified") {
    return (
      <p className="mt-3 text-xs text-[#65676B]">
        This credential has been submitted but not yet reviewed. It does not
        appear on your public profile until verified.
      </p>
    );
  }
  return null;
}

// =============================================================================
// STATE COMPONENTS
// =============================================================================

function LoadingState() {
  return (
    <div role="status" aria-live="polite" className="space-y-3">
      {[0, 1].map((i) => (
        <div
          key={i}
          className="bg-[#FFFFFF] border border-[#E4E6EB] rounded-md p-5"
        >
          <div className="h-4 bg-[#F2F4F7] rounded-sm w-1/2 mb-3" />
          <div className="h-3 bg-[#F2F4F7] rounded-sm w-1/3 mb-2" />
          <div className="h-3 bg-[#F2F4F7] rounded-sm w-2/3" />
        </div>
      ))}
      <span className="sr-only">Loading credentials...</span>
    </div>
  );
}

function EmptyState({
  isOwner,
  onCreate,
}: {
  isOwner: boolean;
  onCreate: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-4 text-center bg-[#F2F4F7] rounded-md border border-[#E4E6EB]">
      <h3 className="text-lg font-semibold text-[#171717] mb-2">
        {isOwner ? "No credentials yet" : "No verified credentials"}
      </h3>
      <p className="text-sm text-[#65676B] max-w-md mb-6">
        {isOwner
          ? "Add your qualifications, licences and memberships. Verified credentials build trust with clients."
          : "This professional has not published any verified credentials yet."}
      </p>
      {isOwner && (
        <Button
          onClick={onCreate}
          className="bg-[#0866FF] hover:bg-blue-700 text-white"
        >
          Add your first credential
        </Button>
      )}
    </div>
  );
}

function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center justify-center py-16 px-4 text-center"
    >
      <h3 className="text-lg font-semibold text-[#171717] mb-2">
        Could not load credentials
      </h3>
      <p className="text-sm text-[#65676B] max-w-md mb-6">{message}</p>
      <Button variant="outline" onClick={onRetry}>
        Try again
      </Button>
    </div>
  );
}

function UnavailableState({ message }: { message: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-4 text-center bg-[#F2F4F7] rounded-md border border-[#E4E6EB]">
      <h3 className="text-lg font-semibold text-[#171717] mb-2">
        Credentials coming soon
      </h3>
      <p className="text-sm text-[#65676B] max-w-md">{message}</p>
    </div>
  );
}

function ConfigNeededState({ message }: { message: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-4 text-center">
      <h3 className="text-lg font-semibold text-[#171717] mb-2">
        Configuration required
      </h3>
      <p className="text-sm text-[#65676B] max-w-md">{message}</p>
    </div>
  );
}

// =============================================================================
// PUBLIC-TO-PRIVATE ADAPTER
// =============================================================================
// In public mode, we still want to render via CredentialCard. But the card
// expects CredentialPrivate (with evidence/reviews). We construct a minimal
// private-shaped object with empty arrays. The card only uses fields that
// exist on CredentialPublic, so this is safe. It does NOT leak any evidence
// or review data — those are empty by construction.

function publicToPrivateAdapter(c: CredentialPublic): CredentialPrivate {
  return {
    ...c,
    ownerUserId: "",
    evidence: [],
    reviews: [],
    submittedAt: "",
    updatedAt: "",
  };
}