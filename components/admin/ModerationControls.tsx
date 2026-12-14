"use client";

import { useState } from "react";

export function ModerationControls({
  entity,
  entityId,
  allowSuspend,
}: {
  entity: "property" | "course" | "supplier-product" | "supplier" | "service-offering";
  entityId: string;
  allowSuspend: boolean;
}) {
  const [action, setAction] = useState<"publish" | "suspend" | "archive" | "restore">("publish");
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  return (
    <form
      onSubmit={async (event) => {
        event.preventDefault();
        setBusy(true);
        setMessage(null);
        const response = await fetch(`/api/admin/moderation/${entity}/${encodeURIComponent(entityId)}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action, reason }),
        });
        const body = await response.json() as { message?: string; error?: { message?: string } };
        setMessage(response.ok ? body.message ?? "Moderation updated." : body.error?.message ?? "Moderation failed.");
        setBusy(false);
      }}
      className="mt-3 flex flex-wrap items-end gap-2"
    >
      <label className="text-xs font-medium text-[#65676B]">
        Action
        <select value={action} onChange={(event) => setAction(event.target.value as typeof action)} className="mt-1 block h-9 rounded-sm border border-[#C9CDD3] bg-white px-2 text-sm">
          <option value="publish">Publish</option>
          {allowSuspend && <option value="suspend">Suspend</option>}
          <option value="archive">Archive</option>
          <option value="restore">Restore</option>
        </select>
      </label>
      <label className="min-w-48 flex-1 text-xs font-medium text-[#65676B]">
        Reason
        <input value={reason} onChange={(event) => setReason(event.target.value)} required minLength={3} maxLength={2000} className="mt-1 block h-9 w-full rounded-sm border border-[#C9CDD3] px-3 text-sm" />
      </label>
      <button type="submit" disabled={busy} className="h-9 rounded-sm bg-[#0866FF] px-3 text-sm font-semibold text-white disabled:opacity-60">
        {busy ? "Saving..." : "Apply"}
      </button>
      {message && <p className="basis-full text-xs text-[#65676B]" role="status">{message}</p>}
    </form>
  );
}
