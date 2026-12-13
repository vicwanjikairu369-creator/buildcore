"use client";

// =============================================================================
// BUILDCORE SOLUTIONS — Customer Service Enquiry History
//
// The customer's view of their own enquiries. Renders as a list with
// inline expansion for detail. The only action is cancellation — allowed
// only while the enquiry is in `new` or `open` state, matching File 203's
// `isLegalCustomerTransition`.
//
// DATA SOURCE:
//   GET /api/professionals/service-enquiries?role=customer (File 206)
//
// ACTIONS:
//   PATCH /api/professionals/service-enquiries/[enquiryId]
//   with { action: "cancel" } (File 207)
//
// AUTHORIZATION:
//   The API derives `customer_user_id` from the session — this component
//   never sends an ID. The customer cannot see enquiries belonging to
//   other customers.
//
// DATABASE:
//   The enquiry table is defined by migrations 0006 and 0007. The API remains
//   responsible for surfacing a clear unavailable state if storage is missing.
// =============================================================================

import { useState, useEffect, useCallback, useTransition } from "react";
import { useRouter } from "next/navigation";
import type {
  EnquiryCustomerView,
  EnquiryStatus,
} from "@/features/professionals/service-enquiry-types";
import { isCustomerEditable, isTerminalStatus } from "@/features/professionals/service-enquiry-types";
import { Button } from "@/components/ui/Button";

// =============================================================================
// PROPS
// =============================================================================

export interface CustomerServiceEnquiryHistoryProps {
  /** Optional heading override. */
  heading?: string;
  /** Enquiry ID carried by a notification deep link. */
  initialEnquiryId?: string;
}

// =============================================================================
// LOCAL TYPES
// =============================================================================

type LoadState =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "loaded"; items: readonly EnquiryCustomerView[] }
  | { kind: "empty" }
  | { kind: "unavailable"; message: string }
  | { kind: "error"; message: string };

type StatusFilter = EnquiryStatus | "all";

// =============================================================================
// COMPONENT
// =============================================================================

export function CustomerServiceEnquiryHistory({
  heading = "My enquiries",
  initialEnquiryId,
}: CustomerServiceEnquiryHistoryProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [loadState, setLoadState] = useState<LoadState>({ kind: "idle" });
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  // ---------------------------------------------------------------------------
  // Fetch
  // ---------------------------------------------------------------------------
  const fetchEnquiries = useCallback(async () => {
    setLoadState({ kind: "loading" });
    try {
      const params = new URLSearchParams({ role: "customer" });
      if (statusFilter !== "all") {
        params.set("statuses", statusFilter);
      }

      const response = await fetch(
        `/api/professionals/service-enquiries?${params.toString()}`,
        { cache: "no-store" }
      );
      const body = await response.json().catch(() => null);

      if (!response.ok || !body?.ok) {
        const code = body?.error?.code;
        if (code === "database-error") {
          setLoadState({
            kind: "unavailable",
            message:
              "Enquiry storage is being set up. Please check back soon.",
          });
          return;
        }
        setLoadState({
          kind: "error",
          message: body?.error?.message ?? "Could not load your enquiries.",
        });
        return;
      }

      const items: readonly EnquiryCustomerView[] = body.data?.items ?? [];
      setLoadState(
        items.length === 0 ? { kind: "empty" } : { kind: "loaded", items }
      );
    } catch {
      setLoadState({
        kind: "error",
        message: "Network error. Please check your connection.",
      });
    }
  }, [statusFilter]);

  useEffect(() => {
    void fetchEnquiries();
  }, [fetchEnquiries]);

  useEffect(() => {
    if (
      initialEnquiryId &&
      loadState.kind === "loaded" &&
      loadState.items.some((item) => item.id === initialEnquiryId)
    ) {
      setExpandedId(initialEnquiryId);
    }
  }, [initialEnquiryId, loadState]);

  // ---------------------------------------------------------------------------
  // Cancel action
  // ---------------------------------------------------------------------------
  const [pendingCancelId, setPendingCancelId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  async function handleCancel(enquiry: EnquiryCustomerView) {
    if (pendingCancelId) return;

    const confirmed = window.confirm(
      `Cancel your enquiry "${enquiry.subject}"? The professional will be notified and you will not be able to send it again.`
    );
    if (!confirmed) return;

    setPendingCancelId(enquiry.id);
    setActionError(null);

    try {
      const response = await fetch(
        `/api/professionals/service-enquiries/${encodeURIComponent(enquiry.id)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "cancel" }),
        }
      );
      const body = await response.json().catch(() => null);

      if (!response.ok || !body?.ok) {
        setActionError(body?.error?.message ?? "Could not cancel enquiry.");
        return;
      }

      // Optimistic update: reflect the new status
      setLoadState((prev) => {
        if (prev.kind !== "loaded") return prev;
        return {
          kind: "loaded",
          items: prev.items.map((item) =>
            item.id === enquiry.id
              ? { ...item, status: "cancelled" as EnquiryStatus }
              : item
          ),
        };
      });

      startTransition(() => router.refresh());
    } catch {
      setActionError("Network error. Please try again.");
    } finally {
      setPendingCancelId(null);
    }
  }

  const busy = isPending || Boolean(pendingCancelId);

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------
  return (
    <section aria-labelledby="customer-enquiries-heading" className="w-full">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 mb-6">
        <div>
          <h2
            id="customer-enquiries-heading"
            className="text-xl font-semibold text-[#171717]"
          >
            {heading}
          </h2>
          {loadState.kind === "loaded" && (
            <p className="text-sm text-[#65676B] mt-1">
              {loadState.items.length}{" "}
              {loadState.items.length === 1 ? "enquiry" : "enquiries"}
            </p>
          )}
        </div>

        {/* Filter */}
        <div className="flex items-center gap-2">
          <label
            htmlFor="customer-enquiry-status-filter"
            className="text-sm text-[#65676B] whitespace-nowrap"
          >
            Status
          </label>
          <select
            id="customer-enquiry-status-filter"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
            disabled={busy || loadState.kind === "loading"}
            className="h-9 px-3 bg-[#FFFFFF] border border-[#E4E6EB] rounded-sm text-sm focus:outline-none focus:border-[#0866FF]"
          >
            <option value="all">All</option>
            <option value="new">New</option>
            <option value="open">Open</option>
            <option value="responded">Responded</option>
            <option value="converted">Converted</option>
            <option value="closed">Closed</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </div>
      </div>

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
      {loadState.kind === "error" && (
        <ErrorState message={loadState.message} onRetry={fetchEnquiries} />
      )}
      {loadState.kind === "unavailable" && (
        <UnavailableState message={loadState.message} />
      )}
      {loadState.kind === "empty" && <EmptyState filter={statusFilter} />}
      {loadState.kind === "loaded" && (
        <ul className="space-y-3">
          {loadState.items.map((enquiry) => (
            <li key={enquiry.id}>
              <CustomerEnquiryRow
                enquiry={enquiry}
                expanded={expandedId === enquiry.id}
                onToggle={() =>
                  setExpandedId((prev) => (prev === enquiry.id ? null : enquiry.id))
                }
                busy={busy}
                isCancelling={pendingCancelId === enquiry.id}
                onCancel={() => handleCancel(enquiry)}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

// =============================================================================
// ROW
// =============================================================================

function CustomerEnquiryRow({
  enquiry,
  expanded,
  onToggle,
  busy,
  isCancelling,
  onCancel,
}: {
  enquiry: EnquiryCustomerView;
  expanded: boolean;
  onToggle: () => void;
  busy: boolean;
  isCancelling: boolean;
  onCancel: () => void;
}) {
  const terminal = isTerminalStatus(enquiry.status);
  const editable = isCustomerEditable(enquiry.status);

  return (
    <article
      className="bg-[#FFFFFF] border border-[#E4E6EB] rounded-md overflow-hidden"
      aria-labelledby={`customer-enquiry-subject-${enquiry.id}`}
    >
      {/* Summary row */}
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={expanded}
        aria-controls={`customer-enquiry-detail-${enquiry.id}`}
        className="w-full text-left px-5 py-4 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 hover:bg-[#F2F4F7] focus:outline-none focus:ring-2 focus:ring-inset focus:ring-[#0866FF] transition-colors"
      >
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2 mb-1">
            <h3
              id={`customer-enquiry-subject-${enquiry.id}`}
              className="text-base font-semibold text-[#171717] truncate"
            >
              {enquiry.subject}
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#65676B]">
            <span className="truncate">To: <span className="font-medium text-[#171717]">{enquiry.professionalDisplayName}</span></span>
            <span aria-hidden="true">·</span>
            <span className="truncate">Re: {enquiry.offeringTitle}</span>
            <span aria-hidden="true">·</span>
            <span>{formatRelativeDate(enquiry.createdAt)}</span>
          </div>
        </div>
        <div className="flex-shrink-0">
          <StatusBadge status={enquiry.status} />
        </div>
      </button>

      {/* Expanded detail */}
      {expanded && (
        <div
          id={`customer-enquiry-detail-${enquiry.id}`}
          className="px-5 py-4 border-t border-[#E4E6EB] bg-[#FFFFFF]"
        >
          {/* Description */}
          <div className="mb-4">
            <h4 className="text-xs font-medium text-[#65676B] uppercase tracking-wide mb-1">
              Your message
            </h4>
            <p className="text-sm text-[#171717] whitespace-pre-wrap">
              {enquiry.description}
            </p>
          </div>

          {/* Project details */}
          {enquiry.projectDetails && (
            <div className="mb-4">
              <h4 className="text-xs font-medium text-[#65676B] uppercase tracking-wide mb-1">
                Additional project details
              </h4>
              <p className="text-sm text-[#65676B] whitespace-pre-wrap">
                {enquiry.projectDetails}
              </p>
            </div>
          )}

          {/* Meta */}
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 text-xs mb-4">
            {enquiry.projectLocation && (
              <div>
                <dt className="text-[#65676B]">Project location</dt>
                <dd className="text-[#171717]">
                  {enquiry.projectLocation.country}
                  {enquiry.projectLocation.regions?.length
                    ? ` — ${enquiry.projectLocation.regions.join(", ")}`
                    : ""}
                </dd>
              </div>
            )}
            {enquiry.preferredContact && (
              <div>
                <dt className="text-[#65676B]">Preferred contact</dt>
                <dd className="text-[#171717] capitalize">
                  {enquiry.preferredContact.replace("-", " ")}
                </dd>
              </div>
            )}
            <div>
              <dt className="text-[#65676B]">Sent</dt>
              <dd className="text-[#171717]">{enquiry.createdAt}</dd>
            </div>
            {enquiry.respondedAt && (
              <div>
                <dt className="text-[#65676B]">Responded</dt>
                <dd className="text-[#171717]">{enquiry.respondedAt}</dd>
              </div>
            )}
          </dl>

          {/* Status notice */}
          <StatusNotice status={enquiry.status} />

          {/* Actions */}
          {editable && (
            <div className="mt-4 pt-4 border-t border-[#E4E6EB] flex flex-wrap gap-2">
              <Button
                variant="outline"
                onClick={onCancel}
                disabled={busy || isCancelling}
                className="text-sm text-[#B3261E] border-[#E4E6EB] hover:bg-[#F2F4F7]"
              >
                {isCancelling ? "Cancelling..." : "Cancel enquiry"}
              </Button>
            </div>
          )}

          {terminal && (
            <p className="mt-4 pt-4 border-t border-[#E4E6EB] text-xs text-[#65676B]">
              No further action is available on this enquiry.
            </p>
          )}
        </div>
      )}
    </article>
  );
}

// =============================================================================
// STATUS BADGE
// =============================================================================

function StatusBadge({ status }: { status: EnquiryStatus }) {
  const styles: Record<EnquiryStatus, { label: string; fg: string; bg: string; border: string; dot: string }> = {
    new: { label: "New", fg: "#0866FF", bg: "#EAF1FF", border: "#B3CCFF", dot: "●" },
    contacted: { label: "Contacted", fg: "#0866FF", bg: "#EAF1FF", border: "#B3CCFF", dot: "●" },
    qualified: { label: "Qualified", fg: "#16A36A", bg: "#E8F6EF", border: "#9CD9BC", dot: "●" },
    quotation_requested: { label: "Quotation requested", fg: "#E6A23C", bg: "#FEF6E7", border: "#F4D399", dot: "◐" },
    quotation_sent: { label: "Quotation sent", fg: "#E6A23C", bg: "#FEF6E7", border: "#F4D399", dot: "◐" },
    accepted: { label: "Accepted", fg: "#16A36A", bg: "#E8F6EF", border: "#9CD9BC", dot: "●" },
    in_progress: { label: "In progress", fg: "#0866FF", bg: "#EAF1FF", border: "#B3CCFF", dot: "◐" },
    completed: { label: "Completed", fg: "#16A36A", bg: "#E8F6EF", border: "#9CD9BC", dot: "●" },
    rejected: { label: "Rejected", fg: "#D92D20", bg: "#FEE4E2", border: "#FECACA", dot: "✕" },
    open: { label: "Open", fg: "#65676B", bg: "#F2F4F7", border: "#E4E6EB", dot: "◐" },
    responded: { label: "Responded", fg: "#E6A23C", bg: "#FEF6E7", border: "#F4D399", dot: "◐" },
    converted: { label: "Converted", fg: "#16A36A", bg: "#E8F6EF", border: "#9CD9BC", dot: "●" },
    closed: { label: "Closed", fg: "#65676B", bg: "#F2F4F7", border: "#E4E6EB", dot: "◌" },
    cancelled: { label: "Cancelled", fg: "#65676B", bg: "#F2F4F7", border: "#E4E6EB", dot: "✕" },
  };
  const s = styles[status];
  return (
    <span
      className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-sm whitespace-nowrap"
      style={{ color: s.fg, backgroundColor: s.bg, border: `1px solid ${s.border}` }}
    >
      <span aria-hidden="true" style={{ color: s.fg }}>{s.dot}</span>
      {s.label}
    </span>
  );
}

// =============================================================================
// STATUS NOTICE
// =============================================================================

function StatusNotice({ status }: { status: EnquiryStatus }) {
  const notices: Partial<Record<EnquiryStatus, string>> = {
    new: "Your enquiry has been sent. The professional has not yet opened it.",
    contacted: "The provider has contacted you about this enquiry.",
    qualified: "The provider qualified this enquiry for the next stage.",
    quotation_requested: "This enquiry is awaiting a provider quotation.",
    quotation_sent: "A quotation is available for review.",
    accepted: "The quotation was accepted.",
    in_progress: "The approved work is in progress.",
    completed: "The opportunity has been completed.",
    rejected: "This opportunity was rejected.",
    open: "The professional has opened your enquiry and is reviewing it.",
    responded:
      "The professional has responded. Replies are managed through BuildCore messaging (coming soon).",
    converted:
      "This enquiry has been promoted to a quotation request. You will be notified when a formal quote is available.",
    closed: "This enquiry has been closed.",
    cancelled: "You cancelled this enquiry.",
  };
  const text = notices[status];
  if (!text) return null;
  return (
    <p className="text-xs text-[#65676B] mb-3">{text}</p>
  );
}

// =============================================================================
// STATE COMPONENTS
// =============================================================================

function LoadingState() {
  return (
    <div role="status" aria-live="polite" className="space-y-3">
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          className="bg-[#FFFFFF] border border-[#E4E6EB] rounded-md p-5"
        >
          <div className="h-4 bg-[#F2F4F7] rounded-sm w-1/2 mb-3" />
          <div className="h-3 bg-[#F2F4F7] rounded-sm w-1/3" />
        </div>
      ))}
      <span className="sr-only">Loading enquiries...</span>
    </div>
  );
}

function EmptyState({ filter }: { filter: StatusFilter }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-4 text-center bg-[#F2F4F7] rounded-md border border-[#E4E6EB]">
      <h3 className="text-lg font-semibold text-[#171717] mb-2">
        {filter === "all" ? "No enquiries yet" : `No ${filter} enquiries`}
      </h3>
      <p className="text-sm text-[#65676B] max-w-md">
        {filter === "all"
          ? "When you enquire about a professional's services, your enquiries will appear here."
          : "Try a different status filter to see more enquiries."}
      </p>
    </div>
  );
}

function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-center justify-center py-16 px-4 text-center">
      <h3 className="text-lg font-semibold text-[#171717] mb-2">
        Could not load your enquiries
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
        Enquiries coming soon
      </h3>
      <p className="text-sm text-[#65676B] max-w-md">{message}</p>
    </div>
  );
}

// =============================================================================
// UTILITIES
// =============================================================================

function formatRelativeDate(iso: string): string {
  try {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return iso;
    const diffMs = Date.now() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    if (diffMins < 1) return "Just now";
    if (diffMins < 60) return `${diffMins}m ago`;
    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `${diffHours}h ago`;
    const diffDays = Math.floor(diffHours / 24);
    if (diffDays < 7) return `${diffDays}d ago`;
    return date.toISOString().slice(0, 10);
  } catch {
    return iso;
  }
}