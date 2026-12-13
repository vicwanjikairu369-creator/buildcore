"use client";

// =============================================================================
// BUILDCORE SOLUTIONS — Professional Service Enquiry Inbox
//
// The professional's view of all enquiries sent to them. Renders as a list
// with inline expansion for detail. Status actions are limited to the
// transitions File 203 permits (`isLegalProfessionalTransition`).
//
// DATA SOURCE:
//   GET /api/professionals/service-enquiries?role=professional (File 206)
//
// ACTIONS:
//   PATCH /api/professionals/service-enquiries/[enquiryId] (File 207)
//   with { action: "open" | "respond" | "convert" | "close" }
//
// AUTHORIZATION:
//   The API derives `professional_user_id` from the session — this component
//   never sends an ID. The professional cannot see enquiries assigned to
//   other professionals.
//
// DATABASE STATUS:
//   No `service_enquiries` migration exists. The inbox shows the honest
//   `UnavailableState` until it's applied.
// =============================================================================

import { useState, useEffect, useCallback, useTransition } from "react";
import { useRouter } from "next/navigation";
import type {
  EnquiryProfessionalView,
  EnquiryStatus,
  ServiceEnquiryNote,
} from "@/features/professionals/service-enquiry-types";
import { isTerminalStatus } from "@/features/professionals/service-enquiry-types";
import { Button } from "@/components/ui/Button";

// =============================================================================
// PROPS
// =============================================================================

export interface ServiceEnquiryInboxProps {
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
  | { kind: "loaded"; items: readonly EnquiryProfessionalView[] }
  | { kind: "empty" }
  | { kind: "unavailable"; message: string }
  | { kind: "error"; message: string };

type StatusFilter = EnquiryStatus | "all";

type ProfessionalAction = "open" | "respond" | "convert" | "close";

// Status → available professional actions
const ACTIONS_BY_STATUS: Record<EnquiryStatus, readonly ProfessionalAction[]> = {
  new: ["open", "respond", "close"],
  open: ["respond", "close"],
  responded: ["convert", "close"],
  converted: [],
  closed: [],
  cancelled: [],
  contacted: [],
  qualified: [],
  quotation_requested: [],
  quotation_sent: [],
  accepted: [],
  in_progress: [],
  completed: [],
  rejected: [],
};

// Labels for professional actions (imperative verbs)
const ACTION_LABELS: Record<ProfessionalAction, string> = {
  open: "Mark as opened",
  respond: "Mark as responded",
  convert: "Convert to quotation",
  close: "Close enquiry",
};

// =============================================================================
// COMPONENT
// =============================================================================

export function ServiceEnquiryInbox({
  heading = "Enquiries",
  initialEnquiryId,
}: ServiceEnquiryInboxProps) {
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
      const params = new URLSearchParams({ role: "professional" });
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
          message: body?.error?.message ?? "Could not load enquiries.",
        });
        return;
      }

      const items: readonly EnquiryProfessionalView[] = body.data?.items ?? [];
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
  // Status action
  // ---------------------------------------------------------------------------
  const [pendingActionId, setPendingActionId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  async function handleAction(enquiry: EnquiryProfessionalView, action: ProfessionalAction) {
    if (pendingActionId) return;

    // Confirm consequential actions
    if (action === "close" || action === "convert") {
      const message =
        action === "close"
          ? `Close "${enquiry.subject}"? The customer will not be able to continue this conversation.`
          : `Convert "${enquiry.subject}" to a quotation request? This will close the enquiry and promote it to the quotation workflow.`;
      if (!window.confirm(message)) return;
    }

    setPendingActionId(enquiry.id);
    setActionError(null);

    try {
      const response = await fetch(
        `/api/professionals/service-enquiries/${encodeURIComponent(enquiry.id)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action }),
        }
      );
      const body = await response.json().catch(() => null);

      if (!response.ok || !body?.ok) {
        setActionError(body?.error?.message ?? "Could not update enquiry.");
        return;
      }

      // Optimistic update: replace the item with the returned view
      const updated: EnquiryProfessionalView = body.data;
      setLoadState((prev) => {
        if (prev.kind !== "loaded") return prev;
        return {
          kind: "loaded",
          items: prev.items.map((item) =>
            item.id === enquiry.id ? updated : item
          ),
        };
      });

      startTransition(() => router.refresh());
    } catch {
      setActionError("Network error. Please try again.");
    } finally {
      setPendingActionId(null);
    }
  }

  const busy = isPending || Boolean(pendingActionId);

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------
  return (
    <section aria-labelledby="enquiry-inbox-heading" className="w-full">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 mb-6">
        <div>
          <h2
            id="enquiry-inbox-heading"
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
            htmlFor="enquiry-status-filter"
            className="text-sm text-[#65676B] whitespace-nowrap"
          >
            Status
          </label>
          <select
            id="enquiry-status-filter"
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
              <EnquiryRow
                enquiry={enquiry}
                expanded={expandedId === enquiry.id}
                onToggle={() =>
                  setExpandedId((prev) => (prev === enquiry.id ? null : enquiry.id))
                }
                busy={busy}
                isActing={pendingActionId === enquiry.id}
                onAction={(action) => handleAction(enquiry, action)}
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

function isServiceEnquiryNote(value: unknown): value is ServiceEnquiryNote {
  if (typeof value !== "object" || value === null) return false;
  const note = value as Record<string, unknown>;
  return (
    typeof note.id === "string" &&
    typeof note.enquiryId === "string" &&
    note.noteType === "professional" &&
    typeof note.authorUserId === "string" &&
    typeof note.content === "string" &&
    typeof note.createdAt === "string"
  );
}

function EnquiryRow({
  enquiry,
  expanded,
  onToggle,
  busy,
  isActing,
  onAction,
}: {
  enquiry: EnquiryProfessionalView;
  expanded: boolean;
  onToggle: () => void;
  busy: boolean;
  isActing: boolean;
  onAction: (action: ProfessionalAction) => void;
}) {
  const actions = ACTIONS_BY_STATUS[enquiry.status];
  const terminal = isTerminalStatus(enquiry.status);
  const [notes, setNotes] = useState<readonly ServiceEnquiryNote[]>([]);
  const [notesLoading, setNotesLoading] = useState(false);
  const [noteDraft, setNoteDraft] = useState("");
  const [noteError, setNoteError] = useState<string | null>(null);
  const [savingNote, setSavingNote] = useState(false);

  useEffect(() => {
    if (!expanded) return;
    const controller = new AbortController();
    setNotesLoading(true);
    setNoteError(null);
    void fetch(
      `/api/professionals/service-enquiries/${encodeURIComponent(enquiry.id)}/notes`,
      { cache: "no-store", signal: controller.signal }
    )
      .then(async (response) => {
        const body = await response.json().catch(() => null);
        if (!response.ok || !body?.ok) {
          throw new Error(body?.error?.message ?? "Could not load private notes.");
        }
        if (
          !Array.isArray(body.notes) ||
          !body.notes.every(isServiceEnquiryNote)
        ) {
          throw new Error("The private notes response was invalid.");
        }
        setNotes(body.notes);
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") return;
        setNoteError(error instanceof Error ? error.message : "Could not load private notes.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setNotesLoading(false);
      });

    return () => controller.abort();
  }, [enquiry.id, expanded]);

  async function saveProfessionalNote() {
    if (savingNote || !noteDraft.trim()) return;
    setSavingNote(true);
    setNoteError(null);
    try {
      const response = await fetch(
        `/api/professionals/service-enquiries/${encodeURIComponent(enquiry.id)}/notes`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            noteType: "professional",
            content: noteDraft,
          }),
        }
      );
      const body = await response.json().catch(() => null);
      if (!response.ok || !body?.ok) {
        setNoteError(body?.error?.message ?? "Could not save your note.");
        return;
      }
      if (!isServiceEnquiryNote(body.note)) {
        setNoteError("The saved note could not be verified.");
        return;
      }
      setNotes((current) => [...current, body.note]);
      setNoteDraft("");
    } catch {
      setNoteError("Network error. Your note was not saved.");
    } finally {
      setSavingNote(false);
    }

  }

  return (
    <article
      className="bg-[#FFFFFF] border border-[#E4E6EB] rounded-md overflow-hidden"
      aria-labelledby={`enquiry-subject-${enquiry.id}`}
    >
      {/* Summary row */}
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={expanded}
        aria-controls={`enquiry-detail-${enquiry.id}`}
        className="w-full text-left px-5 py-4 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 hover:bg-[#F2F4F7] focus:outline-none focus:ring-2 focus:ring-inset focus:ring-[#0866FF] transition-colors"
      >
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2 mb-1">
            <h3
              id={`enquiry-subject-${enquiry.id}`}
              className="text-base font-semibold text-[#171717] truncate"
            >
              {enquiry.subject}
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#65676B]">
            <span className="truncate">
              From: <span className="font-medium text-[#171717]">{enquiry.customerDisplayName}</span>
            </span>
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
          id={`enquiry-detail-${enquiry.id}`}
          className="px-5 py-4 border-t border-[#E4E6EB] bg-[#FFFFFF]"
        >
          {/* Description */}
          <div className="mb-4">
            <h4 className="text-xs font-medium text-[#65676B] uppercase tracking-wide mb-1">
              Description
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

          <section
            aria-labelledby={`professional-notes-heading-${enquiry.id}`}
            className="mb-4 border-t border-[#E4E6EB] pt-4"
          >
            <h4
              id={`professional-notes-heading-${enquiry.id}`}
              className="text-xs font-medium text-[#65676B] uppercase tracking-wide mb-2"
            >
              Private working notes
            </h4>
            <p className="mb-3 text-xs text-[#65676B]">
              Only you and authorized BuildCore administrators can view these notes.
            </p>
            {notesLoading ? (
              <p role="status" className="text-sm text-[#65676B]">Loading notes...</p>
            ) : (
              <ul className="mb-3 space-y-2">
                {notes
                  .filter((note) => note.noteType === "professional")
                  .map((note) => (
                    <li
                      key={note.id}
                      className="rounded-sm bg-[#F2F4F7] p-3 text-sm text-[#171717]"
                    >
                      <p className="whitespace-pre-wrap">{note.content}</p>
                      <time
                        className="mt-2 block text-xs text-[#65676B]"
                        dateTime={note.createdAt}
                      >
                        {formatRelativeDate(note.createdAt)}
                      </time>
                    </li>
                  ))}
              </ul>
            )}
            <label
              htmlFor={`professional-note-${enquiry.id}`}
              className="sr-only"
            >
              Add a private working note
            </label>
            <textarea
              id={`professional-note-${enquiry.id}`}
              value={noteDraft}
              onChange={(event) => setNoteDraft(event.target.value)}
              maxLength={2000}
              rows={3}
              className="w-full rounded-sm border border-[#C9CDD3] p-3 text-sm text-[#171717] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0866FF]"
              placeholder="Add a private working note..."
              disabled={savingNote}
            />
            {noteError && (
              <p role="alert" className="mt-2 text-sm text-[#B3261E]">
                {noteError}
              </p>
            )}
            <Button
              variant="outline"
              onClick={() => void saveProfessionalNote()}
              disabled={savingNote || !noteDraft.trim()}
              className="mt-2 text-sm"
            >
              {savingNote ? "Saving..." : "Add note"}
            </Button>
          </section>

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
              <dt className="text-[#65676B]">Received</dt>
              <dd className="text-[#171717]">{enquiry.createdAt}</dd>
            </div>
            {enquiry.respondedAt && (
              <div>
                <dt className="text-[#65676B]">Responded</dt>
                <dd className="text-[#171717]">{enquiry.respondedAt}</dd>
              </div>
            )}
          </dl>

          {/* Actions */}
          {!terminal && actions.length > 0 && (
            <div className="mt-4 pt-4 border-t border-[#E4E6EB] flex flex-wrap gap-2">
              {actions.map((action) => (
                <Button
                  key={action}
                  variant={action === "close" ? "outline" : "outline"}
                  onClick={() => onAction(action)}
                  disabled={busy || isActing}
                  className={
                    action === "close"
                      ? "text-sm text-[#B3261E] border-[#E4E6EB] hover:bg-[#F2F4F7]"
                      : "text-sm"
                  }
                >
                  {isActing ? "Working..." : ACTION_LABELS[action]}
                </Button>
              ))}
            </div>
          )}

          {/* Terminal state notice */}
          {terminal && (
            <p className="mt-4 pt-4 border-t border-[#E4E6EB] text-xs text-[#65676B]">
              {enquiry.status === "converted" &&
                "This enquiry has been converted to a quotation request."}
              {enquiry.status === "closed" &&
                "This enquiry is closed. No further action is available."}
              {enquiry.status === "cancelled" &&
                "The customer cancelled this enquiry."}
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
          ? "When customers enquire about your services, they will appear here. Publish service offerings to start receiving enquiries."
          : "Try a different status filter to see more enquiries."}
      </p>
    </div>
  );
}

function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-center justify-center py-16 px-4 text-center">
      <h3 className="text-lg font-semibold text-[#171717] mb-2">
        Could not load enquiries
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
    // Older than a week: show the ISO date
    return date.toISOString().slice(0, 10);
  } catch {
    return iso;
  }
}