"use client";

// =============================================================================
// BUILDCORE SOLUTIONS — Professional Portfolio List
//
// Reusable component for displaying a professional's portfolio.
//
// Modes:
//   * Public view — read-only cards (owner = false).
//   * Owner view  — cards + create/edit/delete actions (owner = true).
//
// The `isOwner` prop is derived SERVER-SIDE by the parent (a Server
// Component that has verified the session) and passed down. This component
// never decides ownership itself. The API is still the security boundary.
//
// The component supports two data-loading strategies:
//   * If `initialEntries` is provided, it renders immediately (preferred —
//     populated by the Server Component).
//   * Otherwise, it fetches from the existing collection API.
// =============================================================================

import { useState, useEffect, useCallback, useTransition } from "react";
import { useRouter } from "next/navigation";
import type {
  PortfolioEntry,
  PortfolioSummary,
} from "@/features/professionals/portfolio-types";
import { PortfolioForm } from "./PortfolioForm";
import { Button } from "@/components/ui/Button";

// =============================================================================
// TYPES
// =============================================================================

export interface PortfolioListProps {
  /**
   * The userId whose portfolio is being shown. Always required — even in
   * owner view — because the public API needs it to filter correctly.
   */
  userId: string;

  /**
   * The logged-in user's ID (server-verified). When `ownerUserId === userId`,
   * the list renders management actions. NEVER trusted client-side; used
   * only for UI decisions. The API enforces real ownership.
   */
  ownerUserId?: string;

  /**
   * Optional server-rendered entries. When present, no fetch is performed.
   * When absent, the component fetches from the collection API.
   */
  initialEntries?: readonly PortfolioEntry[];

  /**
   * Heading shown above the list. Defaults to "Portfolio".
   */
  heading?: string;
}

type LoadState =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "loaded"; entries: readonly PortfolioEntry[] }
  | { kind: "empty" }
  | { kind: "unavailable"; message: string }
  | { kind: "error"; message: string };

// =============================================================================
// COMPONENT
// =============================================================================

export function PortfolioList({
  userId,
  ownerUserId,
  initialEntries,
  heading = "Portfolio",
}: PortfolioListProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  // isOwner is derived from verified identity passed by the parent.
  // It is a UI hint only — the API enforces real ownership.
  const isOwner = Boolean(ownerUserId) && ownerUserId === userId;

  // ---------------------------------------------------------------------------
  // Load state
  // ---------------------------------------------------------------------------
  const [loadState, setLoadState] = useState<LoadState>(() => {
    if (initialEntries) {
      return initialEntries.length === 0
        ? { kind: "empty" }
        : { kind: "loaded", entries: initialEntries };
    }
    return { kind: "idle" };
  });

  const fetchEntries = useCallback(async () => {
    setLoadState({ kind: "loading" });
    try {
      // Use `?mode=full` when available (it will fall back to summaries).
      // We omit it here to stay compatible with File 175's GET implementation.
      const url = `/api/professionals/portfolio?userId=${encodeURIComponent(userId)}`;
      const response = await fetch(url, { cache: "no-store" });
      const body = await response.json().catch(() => null);

      if (!response.ok || !body?.ok) {
        const code = body?.error?.code;
        if (code === "database-error") {
          setLoadState({
            kind: "unavailable",
            message: "Portfolio storage is being set up. Please check back soon.",
          });
          return;
        }
        if (code === "not-found") {
          setLoadState({ kind: "empty" });
          return;
        }
        setLoadState({
          kind: "error",
          message: body?.error?.message ?? "Could not load portfolio.",
        });
        return;
      }

      // The API returns either summaries or full entries. Since our card
      // layout expects full entries, we handle summaries by hydrating a
      // partial shape — but only if the response truly contains summaries.
      const data = body.data;
      const entries: readonly PortfolioEntry[] = Array.isArray(data)
        ? data.map(hydrateFromSummary)
        : (data?.entries ?? []);

      if (entries.length === 0) {
        setLoadState({ kind: "empty" });
      } else {
        setLoadState({ kind: "loaded", entries });
      }
    } catch {
      setLoadState({
        kind: "error",
        message: "Network error. Please check your connection and try again.",
      });
    }
  }, [userId]);

  // Fetch if no initial entries were provided
  useEffect(() => {
    if (!initialEntries && loadState.kind === "idle") {
      void fetchEntries();
    }
  }, [initialEntries, loadState.kind, fetchEntries]);

  // ---------------------------------------------------------------------------
  // Owner actions: create / edit
  // ---------------------------------------------------------------------------
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<PortfolioEntry | undefined>(undefined);

  function openCreate() {
    setEditingEntry(undefined);
    setIsFormOpen(true);
  }

  function openEdit(entry: PortfolioEntry) {
    setEditingEntry(entry);
    setIsFormOpen(true);
  }

  function closeForm() {
    setIsFormOpen(false);
    setEditingEntry(undefined);
  }

  function handleFormSuccess() {
    closeForm();
    // Refresh the server-rendered parent, then re-fetch locally if we own
    // the loading strategy.
    startTransition(() => {
      router.refresh();
    });
    if (!initialEntries) {
      void fetchEntries();
    }
  }

  // ---------------------------------------------------------------------------
  // Owner actions: delete
  // ---------------------------------------------------------------------------
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  async function handleDelete(entry: PortfolioEntry) {
    if (deletingId) return;

    const confirmed = window.confirm(
      `Delete "${entry.title}"? This cannot be undone.`
    );
    if (!confirmed) return;

    setDeletingId(entry.id);
    setDeleteError(null);

    try {
      const response = await fetch(
        `/api/professionals/portfolio/${encodeURIComponent(entry.id)}`,
        { method: "DELETE" }
      );
      const body = await response.json().catch(() => null);

      if (!response.ok || !body?.ok) {
        setDeleteError(body?.error?.message ?? "Could not delete entry.");
        return;
      }

      // Update the local list optimistically.
      setLoadState((prev) => {
        if (prev.kind !== "loaded") return prev;
        const next = prev.entries.filter((e) => e.id !== entry.id);
        return next.length === 0 ? { kind: "empty" } : { kind: "loaded", entries: next };
      });

      startTransition(() => {
        router.refresh();
      });
    } catch {
      setDeleteError("Network error. Please try again.");
    } finally {
      setDeletingId(null);
    }
  }

  // ---------------------------------------------------------------------------
  // Rendering helpers
  // ---------------------------------------------------------------------------
  const busy = isPending || Boolean(deletingId);

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------
  return (
    <section aria-labelledby="portfolio-list-heading" className="w-full">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6">
        <div>
          <h2
            id="portfolio-list-heading"
            className="text-xl font-semibold text-[#171717]"
          >
            {heading}
          </h2>
          {loadState.kind === "loaded" && (
            <p className="text-sm text-[#65676B] mt-1">
              {loadState.entries.length}{" "}
              {loadState.entries.length === 1 ? "entry" : "entries"}
            </p>
          )}
        </div>

        {isOwner && !isFormOpen && (
          <Button
            onClick={openCreate}
            disabled={busy}
            className="bg-[#0866FF] hover:bg-blue-700 text-white w-full sm:w-auto"
          >
            Add entry
          </Button>
        )}
      </div>

      {/* Inline form (create or edit) */}
      {isFormOpen && (
        <div className="mb-8">
          <PortfolioForm
            initialEntry={editingEntry}
            onSuccess={handleFormSuccess}
            onCancel={closeForm}
          />
        </div>
      )}

      {/* Delete error alert */}
      {deleteError && (
        <div
          role="alert"
          className="mb-4 text-sm text-[#171717] bg-[#F2F4F7] border border-[#E4E6EB] border-l-4 border-l-[#B3261E] rounded-sm px-4 py-3"
        >
          {deleteError}
        </div>
      )}

      {/* Content */}
      {loadState.kind === "loading" && <LoadingState />}
      {loadState.kind === "idle" && <LoadingState />}
      {loadState.kind === "error" && (
        <ErrorState message={loadState.message} onRetry={fetchEntries} />
      )}
      {loadState.kind === "unavailable" && (
        <UnavailableState message={loadState.message} />
      )}
      {loadState.kind === "empty" && (
        <EmptyState isOwner={isOwner} onCreate={openCreate} />
      )}
      {loadState.kind === "loaded" && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {loadState.entries.map((entry) => (
            <PortfolioCard
              key={entry.id}
              entry={entry}
              isOwner={isOwner}
              busy={busy}
              isDeleting={deletingId === entry.id}
              onEdit={() => openEdit(entry)}
              onDelete={() => handleDelete(entry)}
            />
          ))}
        </div>
      )}
    </section>
  );
}

// =============================================================================
// CARD
// =============================================================================

function PortfolioCard({
  entry,
  isOwner,
  busy,
  isDeleting,
  onEdit,
  onDelete,
}: {
  entry: PortfolioEntry;
  isOwner: boolean;
  busy: boolean;
  isDeleting: boolean;
  onEdit: () => void;
  onDelete: () => void;
}) {
  // Pick the first public media thumbnail as the card image.
  const primaryMedia = entry.media.find((m) => m.isPublic);
  const imageUrl = primaryMedia?.thumbnailUrl ?? primaryMedia?.url;

  const categoryLabel = entry.category.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

  return (
    <article
      className="flex flex-col bg-[#FFFFFF] border border-[#E4E6EB] rounded-md overflow-hidden transition-shadow hover:shadow-md"
      aria-labelledby={`entry-title-${entry.id}`}
    >
      {/* Image / fallback */}
      {imageUrl ? (
        <div className="aspect-video w-full bg-[#F2F4F7] relative">
          {/* Standard <img>; swap for next/image once Cloudinary domain is configured. */}
          <img
            src={imageUrl}
            alt={primaryMedia?.title ?? entry.title}
            className="object-cover w-full h-full"
            loading="lazy"
          />
        </div>
      ) : (
        <div className="aspect-video w-full bg-[#F2F4F7] flex items-center justify-center border-b border-[#E4E6EB]">
          <span className="text-xs text-[#65676B]">No media</span>
        </div>
      )}

      <div className="flex flex-col flex-grow p-5">
        {/* Title + visibility */}
        <div className="flex items-start justify-between gap-2 mb-2">
          <h3
            id={`entry-title-${entry.id}`}
            className="text-base font-semibold text-[#171717] line-clamp-2"
          >
            {entry.title}
          </h3>
          {isOwner && entry.visibility !== "public" && (
            <span
              className="text-xs text-[#65676B] bg-[#F2F4F7] px-2 py-0.5 rounded-sm whitespace-nowrap capitalize"
              title="Only visible to you"
            >
              {entry.visibility}
            </span>
          )}
        </div>

        {/* Category + dates */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#65676B] mb-3">
          <span className="capitalize">{categoryLabel}</span>
          {entry.startDate && (
            <span aria-hidden="true">·</span>
          )}
          {entry.startDate && (
            <span>
              {entry.startDate}
              {entry.endDate ? ` – ${entry.endDate}` : " – present"}
            </span>
          )}
        </div>

        {/* Description */}
        <p className="text-sm text-[#65676B] line-clamp-3 mb-3 flex-grow">
          {entry.description}
        </p>

        {/* Verification hint (owner only) */}
        {isOwner && entry.verificationStatus === "self-reported" && (
          <p className="text-xs text-[#E6A23C] mb-3">
            Self-reported — not yet verified
          </p>
        )}
        {entry.verificationStatus === "confirmed" && (
          <p className="text-xs text-[#16A36A] mb-3">Verified entry</p>
        )}

        {/* Owner actions */}
        {isOwner && (
          <div className="mt-auto pt-4 border-t border-[#E4E6EB] flex gap-2">
            <Button
              variant="outline"
              onClick={onEdit}
              disabled={busy}
              className="flex-1 text-sm"
            >
              Edit
            </Button>
            <Button
              variant="outline"
              onClick={onDelete}
              disabled={busy || isDeleting}
              className="flex-1 text-sm text-[#B3261E] border-[#E4E6EB] hover:bg-[#F2F4F7]"
            >
              {isDeleting ? "Deleting..." : "Delete"}
            </Button>
          </div>
        )}
      </div>
    </article>
  );
}

// =============================================================================
// STATE COMPONENTS
// =============================================================================

function LoadingState() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5"
    >
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          className="bg-[#FFFFFF] border border-[#E4E6EB] rounded-md overflow-hidden"
        >
          <div className="aspect-video w-full bg-[#F2F4F7]" />
          <div className="p-5 space-y-3">
            <div className="h-4 bg-[#F2F4F7] rounded-sm w-3/4" />
            <div className="h-3 bg-[#F2F4F7] rounded-sm w-1/2" />
            <div className="h-3 bg-[#F2F4F7] rounded-sm w-full" />
          </div>
        </div>
      ))}
      <span className="sr-only">Loading portfolio entries...</span>
    </div>
  );
}

function EmptyState({ isOwner, onCreate }: { isOwner: boolean; onCreate: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-4 text-center bg-[#F2F4F7] rounded-md border border-[#E4E6EB]">
      <h3 className="text-lg font-semibold text-[#171717] mb-2">
        {isOwner ? "No portfolio entries yet" : "No portfolio entries to show"}
      </h3>
      <p className="text-sm text-[#65676B] max-w-md mb-6">
        {isOwner
          ? "Add your first project to showcase your work to clients and collaborators."
          : "This professional has not added any public portfolio entries yet."}
      </p>
      {isOwner && (
        <Button
          onClick={onCreate}
          className="bg-[#0866FF] hover:bg-blue-700 text-white"
        >
          Add your first entry
        </Button>
      )}
    </div>
  );
}

function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center justify-center py-16 px-4 text-center"
    >
      <h3 className="text-lg font-semibold text-[#171717] mb-2">
        Could not load portfolio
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
        Portfolio coming soon
      </h3>
      <p className="text-sm text-[#65676B] max-w-md">{message}</p>
    </div>
  );
}

// =============================================================================
// HYDRATION (summary → entry)
// =============================================================================
// When the collection endpoint returns summaries (public view), we still
// want to render them with the same card. Summaries lack description,
// responsibilities, etc., so we fill with empty defaults.

function hydrateFromSummary(summary: PortfolioSummary): PortfolioEntry {
  return {
    id: summary.id,
    userId: "",
    title: summary.title,
    description: "",
    category: summary.category,
    status: summary.status,
    contributionRole: summary.contributionRole,
    skillsDemonstrated: [],
    media: summary.primaryThumbnailUrl
      ? [
          {
            id: "primary",
            type: "photograph",
            url: summary.primaryThumbnailUrl,
            isPublic: true,
          },
        ]
      : [],
    verificationStatus: summary.verificationStatus,
    visibility: "public",
    startDate: summary.startDate,
    endDate: summary.endDate,
    createdAt: "",
    updatedAt: "",
  };
}