"use client";

// =============================================================================
// BUILDCORE SOLUTIONS — Professional Service Offering List
//
// Reusable component for displaying a professional's service offerings.
//
// Modes:
//   * Owner view  — all statuses visible, edit/archive actions.
//   * Public view — only published offerings, no management actions.
//
// DATA PATHS:
//   * Owner mode fetches `?mine=true` (File 196).
//   * Public mode expects `initialOfferings` as a prop (parent Server
//     Component fetches via `listPublicServiceOfferings(userId)` or
//     `?professionalId=<uuid>`).
//
// The `isOwner` decision derives from `ownerUserId === professionalUserId`,
// both supplied by the parent Server Component.
// =============================================================================

import { useState, useEffect, useCallback, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type {
  PrivateServiceOffering,
  PublicServiceOffering,
  ServicePricing,
  ServicePublicationStatus,
  ServiceAvailability,
  ServiceDeliveryMethod,
} from "@/features/professionals/service-offering-types";
import { ServiceOfferingForm } from "./ServiceOfferingForm";
import { Button } from "@/components/ui/Button";

// =============================================================================
// PROPS
// =============================================================================

export interface ServiceOfferingListProps {
  professionalUserId: string;
  ownerUserId?: string;
  initialOfferings?: readonly PublicServiceOffering[];
  heading?: string;
}

type LoadState =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "loaded"; offerings: readonly PrivateServiceOffering[] }
  | { kind: "empty" }
  | { kind: "unavailable"; message: string }
  | { kind: "error"; message: string }
  | { kind: "config-needed"; message: string };

// =============================================================================
// COMPONENT
// =============================================================================

export function ServiceOfferingList({
  professionalUserId,
  ownerUserId,
  initialOfferings,
  heading = "Services",
}: ServiceOfferingListProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const isOwner = Boolean(ownerUserId) && ownerUserId === professionalUserId;

  const [loadState, setLoadState] = useState<LoadState>(() => {
    if (!isOwner) {
      if (!initialOfferings) {
        return {
          kind: "config-needed",
          message:
            "Public offerings must be supplied by the parent Server Component.",
        };
      }
      const visible = initialOfferings.filter(
        (o) => o.publicationStatus === undefined || o.publicationStatus === "published"
      );
      return visible.length === 0
        ? { kind: "empty" }
        : {
            kind: "loaded",
            offerings: visible.map(publicToPrivateAdapter),
          };
    }
    return { kind: "idle" };
  });

  // ---------------------------------------------------------------------------
  // Owner fetch
  // ---------------------------------------------------------------------------
  const fetchOfferings = useCallback(async () => {
    setLoadState({ kind: "loading" });
    try {
      const response = await fetch(
        "/api/professionals/service-offerings?mine=true",
        { cache: "no-store" }
      );
      const body = await response.json().catch(() => null);

      if (!response.ok || !body?.ok) {
        const code = body?.error?.code;
        if (code === "database-error") {
          setLoadState({
            kind: "unavailable",
            message:
              "Service offering storage is being set up. Please check back soon.",
          });
          return;
        }
        setLoadState({
          kind: "error",
          message: body?.error?.message ?? "Could not load offerings.",
        });
        return;
      }

      const offerings: readonly PrivateServiceOffering[] = body.data ?? [];
      setLoadState(
        offerings.length === 0
          ? { kind: "empty" }
          : { kind: "loaded", offerings }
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
      void fetchOfferings();
    }
  }, [isOwner, loadState.kind, fetchOfferings]);

  // ---------------------------------------------------------------------------
  // Owner actions
  // ---------------------------------------------------------------------------
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editing, setEditing] = useState<PrivateServiceOffering | undefined>(undefined);

  function openCreate() {
    setEditing(undefined);
    setIsFormOpen(true);
  }

  function openEdit(o: PrivateServiceOffering) {
    setEditing(o);
    setIsFormOpen(true);
  }

  function closeForm() {
    setIsFormOpen(false);
    setEditing(undefined);
  }

  function handleFormSuccess() {
    closeForm();
    startTransition(() => router.refresh());
    void fetchOfferings();
  }

  // ---------------------------------------------------------------------------
  // Archive (soft delete via DELETE)
  // ---------------------------------------------------------------------------
  const [archivingId, setArchivingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  async function handleArchive(o: PrivateServiceOffering) {
    if (archivingId) return;

    const confirmed = window.confirm(
      `Archive "${o.title}"? It will no longer appear on your public profile or in discovery.`
    );
    if (!confirmed) return;

    setArchivingId(o.id);
    setActionError(null);

    try {
      const response = await fetch(
        `/api/professionals/service-offerings/${encodeURIComponent(o.id)}`,
        { method: "DELETE" }
      );
      const body = await response.json().catch(() => null);

      if (!response.ok || !body?.ok) {
        setActionError(body?.error?.message ?? "Could not archive offering.");
        return;
      }

      // Optimistic update: mark as archived
      setLoadState((prev) => {
        if (prev.kind !== "loaded") return prev;
        return {
          kind: "loaded",
          offerings: prev.offerings.map((item) =>
            item.id === o.id
              ? { ...item, publicationStatus: "archived" as ServicePublicationStatus }
              : item
          ),
        };
      });

      startTransition(() => router.refresh());
    } catch {
      setActionError("Network error. Please try again.");
    } finally {
      setArchivingId(null);
    }
  }

  const busy = isPending || Boolean(archivingId);

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------
  return (
    <section aria-labelledby="service-offering-list-heading" className="w-full">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6">
        <div>
          <h2
            id="service-offering-list-heading"
            className="text-xl font-semibold text-[#171717]"
          >
            {heading}
          </h2>
          {loadState.kind === "loaded" && (
            <p className="text-sm text-[#65676B] mt-1">
              {loadState.offerings.length}{" "}
              {loadState.offerings.length === 1 ? "offering" : "offerings"}
            </p>
          )}
        </div>

        {isOwner && !isFormOpen && (
          <Button
            onClick={openCreate}
            disabled={busy}
            className="bg-[#0866FF] hover:bg-blue-700 text-white w-full sm:w-auto"
          >
            Add service offering
          </Button>
        )}
      </div>

      {/* Inline form */}
      {isFormOpen && (
        <div className="mb-8">
          <ServiceOfferingForm
            initialOffering={editing}
            onSuccess={handleFormSuccess}
            onCancel={closeForm}
          />
        </div>
      )}

      {/* Action error */}
      {actionError && (
        <div
          role="alert"
          className="mb-4 text-sm text-[#171717] bg-[#F2F4F7] border border-[#E4E6EB] border-l-4 border-l-[#B3261E] rounded-sm px-4 py-3"
        >
          {actionError}
        </div>
      )}

      {/* Content */}
      {loadState.kind === "loading" && <LoadingState />}
      {loadState.kind === "idle" && <LoadingState />}
      {loadState.kind === "config-needed" && (
        <ConfigNeededState message={loadState.message} />
      )}
      {loadState.kind === "error" && (
        <ErrorState message={loadState.message} onRetry={fetchOfferings} />
      )}
      {loadState.kind === "unavailable" && (
        <UnavailableState message={loadState.message} />
      )}
      {loadState.kind === "empty" && (
        <EmptyState isOwner={isOwner} onCreate={openCreate} />
      )}
      {loadState.kind === "loaded" && (
        <ul className="space-y-3">
          {loadState.offerings.map((o) => (
            <li key={o.id}>
              <OfferingCard
                offering={o}
                isOwner={isOwner}
                busy={busy}
                isArchiving={archivingId === o.id}
                onEdit={() => openEdit(o)}
                onArchive={() => handleArchive(o)}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

// =============================================================================
// CARD
// =============================================================================

const CATEGORY_LABELS: Record<string, string> = {
  "engineering-design": "Engineering design",
  "construction-management": "Construction management",
  "project-management": "Project management",
  "site-inspection": "Site inspection",
  "quantity-surveying": "Quantity surveying",
  "architecture-design": "Architecture design",
  "structural-analysis": "Structural analysis",
  "surveying": "Surveying",
  "consultation": "Consultation",
  training: "Training",
  other: "Other",
};

const DELIVERY_LABELS: Record<ServiceDeliveryMethod, string> = {
  remote: "Remote",
  "on-site": "On-site",
  hybrid: "Hybrid",
};

const AVAILABILITY_LABELS: Record<ServiceAvailability, string> = {
  "accepting-work": "Accepting work",
  "limited-availability": "Limited availability",
  paused: "Paused",
  "not-accepting": "Not accepting",
};

function OfferingCard({
  offering,
  isOwner,
  busy,
  isArchiving,
  onEdit,
  onArchive,
}: {
  offering: PrivateServiceOffering;
  isOwner: boolean;
  busy: boolean;
  isArchiving: boolean;
  onEdit: () => void;
  onArchive: () => void;
}) {
  const coverage = offering.serviceAreas
    .map((a) => [a.country, ...(a.regions ?? [])].join(", "))
    .join(" · ");

  return (
    <article className="bg-[#FFFFFF] border border-[#E4E6EB] rounded-md p-5">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
        <div className="flex-1 min-w-0">
          {/* Title */}
          <h3 className="text-base font-semibold text-[#171717] mb-1 break-words">
            {offering.title}
          </h3>

          {/* Meta */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#65676B] mb-2">
            <span>{CATEGORY_LABELS[offering.category] ?? offering.category}</span>
            <span aria-hidden="true">·</span>
            <span>{DELIVERY_LABELS[offering.deliveryMethod]}</span>
            {coverage && (
              <>
                <span aria-hidden="true">·</span>
                <span>{coverage}</span>
              </>
            )}
          </div>

          {/* Description */}
          <p className="text-sm text-[#65676B] line-clamp-3">
            {offering.description}
          </p>

          {/* Pricing + availability */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm mt-3">
            <PriceLabel pricing={offering.pricing} />
            <span className="text-xs text-[#65676B]">
              {AVAILABILITY_LABELS[offering.availability]}
            </span>
          </div>
        </div>

        {/* Status badge (owner only) */}
        {isOwner && (
          <div className="flex-shrink-0">
            <PublicationBadge status={offering.publicationStatus} />
          </div>
        )}
      </div>

      {(!isOwner || offering.publicationStatus === "published") && (
        <div className="mt-4">
          <Link
            href={`/services/${encodeURIComponent(offering.id)}`}
            className="inline-flex min-h-10 items-center rounded-sm border border-[#C9CDD3] px-4 text-sm font-medium text-[#171717] hover:bg-[#F2F4F7] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0866FF]"
          >
            View service details
          </Link>
        </div>
      )}

      {/* Owner actions */}
      {isOwner && (
        <div className="mt-4 pt-4 border-t border-[#E4E6EB] flex flex-wrap gap-2">
          <Button
            variant="outline"
            onClick={onEdit}
            disabled={busy}
            className="text-sm"
          >
            Edit
          </Button>
          {offering.publicationStatus !== "archived" && (
            <Button
              variant="outline"
              onClick={onArchive}
              disabled={busy || isArchiving}
              className="text-sm text-[#B3261E] border-[#E4E6EB] hover:bg-[#F2F4F7]"
            >
              {isArchiving ? "Archiving..." : "Archive"}
            </Button>
          )}
        </div>
      )}
    </article>
  );
}

// =============================================================================
// PRICE LABEL
// =============================================================================

function PriceLabel({ pricing }: { pricing: ServicePricing }) {
  switch (pricing.model) {
    case "fixed":
      return (
        <span className="font-medium text-[#171717]">
          {pricing.currency} {pricing.amount.toLocaleString()}
          {pricing.unit ? ` ${pricing.unit}` : ""}
        </span>
      );
    case "hourly":
      return (
        <span className="font-medium text-[#171717]">
          {pricing.currency} {pricing.amountPerHour.toLocaleString()}/hr
        </span>
      );
    case "consultation":
      return (
        <span className="font-medium text-[#171717]">
          {pricing.currency} {pricing.amount.toLocaleString()}
          {pricing.durationMinutes ? ` / ${pricing.durationMinutes} min` : ""}
        </span>
      );
    case "quotation-required":
      if (pricing.minBudgetHint) {
        return (
          <span className="font-medium text-[#171717]">
            From {pricing.minBudgetHint.currency}{" "}
            {pricing.minBudgetHint.amount.toLocaleString()}
          </span>
        );
      }
      return <span className="text-sm text-[#65676B]">Quotation required</span>;
    case "free":
      return <span className="font-medium text-[#16A36A]">Free</span>;
    case "not-published":
      return <span className="text-sm text-[#65676B]">Pricing not published</span>;
    default: {
      const _exhaustive: never = pricing;
      void _exhaustive;
      return null;
    }
  }
}

// =============================================================================
// PUBLICATION BADGE (owner only)
// =============================================================================

function PublicationBadge({ status }: { status: ServicePublicationStatus }) {
  const styles: Record<ServicePublicationStatus, { label: string; fg: string; bg: string; border: string }> = {
    draft: { label: "Draft", fg: "#65676B", bg: "#F2F4F7", border: "#E4E6EB" },
    published: { label: "Published", fg: "#16A36A", bg: "#E8F6EF", border: "#9CD9BC" },
    archived: { label: "Archived", fg: "#65676B", bg: "#F2F4F7", border: "#E4E6EB" },
  };
  const s = styles[status];
  return (
    <span
      className="inline-flex items-center px-2.5 py-1 text-xs font-medium rounded-sm whitespace-nowrap"
      style={{ color: s.fg, backgroundColor: s.bg, border: `1px solid ${s.border}` }}
    >
      {s.label}
    </span>
  );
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
      <span className="sr-only">Loading offerings...</span>
    </div>
  );
}

function EmptyState({ isOwner, onCreate }: { isOwner: boolean; onCreate: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-4 text-center bg-[#F2F4F7] rounded-md border border-[#E4E6EB]">
      <h3 className="text-lg font-semibold text-[#171717] mb-2">
        {isOwner ? "No service offerings yet" : "No published services"}
      </h3>
      <p className="text-sm text-[#65676B] max-w-md mb-6">
        {isOwner
          ? "Describe what you offer, where, and how. Publish offerings so clients can discover you."
          : "This professional has not published any service offerings yet."}
      </p>
      {isOwner && (
        <Button
          onClick={onCreate}
          className="bg-[#0866FF] hover:bg-blue-700 text-white"
        >
          Add your first offering
        </Button>
      )}
    </div>
  );
}

function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-center justify-center py-16 px-4 text-center">
      <h3 className="text-lg font-semibold text-[#171717] mb-2">
        Could not load service offerings
      </h3>
      <p className="text-sm text-[#65676B] max-w-md mb-6">{message}</p>
      <Button variant="outline" onClick={onRetry}>Try again</Button>
    </div>
  );
}

function UnavailableState({ message }: { message: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-4 text-center bg-[#F2F4F7] rounded-md border border-[#E4E6EB]">
      <h3 className="text-lg font-semibold text-[#171717] mb-2">
        Service offerings coming soon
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
// PUBLIC → PRIVATE ADAPTER
// =============================================================================
// Public results have no owner-only fields. We fill them with safe defaults
// so the same card renders consistently. Fields that don't exist on
// PublicServiceOffering are NOT used by the card layout.

function publicToPrivateAdapter(o: PublicServiceOffering): PrivateServiceOffering {
  return {
    ...o,
    ownerUserId: o.professionalUserId,
    publicationStatus: "published",
    internalNotes: undefined,
    statusChangedAt: o.publishedAt,
    createdAt: o.publishedAt,
  };
}