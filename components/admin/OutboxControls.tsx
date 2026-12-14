"use client";

import { useState } from "react";

export function OutboxControls() {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  return (
    <form
      onSubmit={async (event) => {
        event.preventDefault();
        setBusy(true);
        setMessage(null);
        const response = await fetch("/api/admin/integration/process", { method: "POST" });
        const body = await response.json() as { data?: { processed: number; failed: number }; error?: { message?: string } };
        setMessage(response.ok
          ? `Processed ${body.data?.processed ?? 0}; failed ${body.data?.failed ?? 0}.`
          : body.error?.message ?? "Outbox processing failed.");
        setBusy(false);
      }}
      className="mt-4"
    >
      <button type="submit" disabled={busy} className="h-9 rounded-sm border border-[#0866FF] px-4 text-sm font-semibold text-[#0866FF] disabled:opacity-60">
        {busy ? "Processing..." : "Process pending events"}
      </button>
      {message && <p className="mt-2 text-xs text-[#65676B]" role="status">{message}</p>}
    </form>
  );
}
