"use client";

import { useState } from "react";

export function CredentialDecisionControls({ credentialId }: { credentialId: string }) {
  const [decision, setDecision] = useState<"under_review" | "verified" | "rejected" | "expired">("under_review");
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  return (
    <form
      onSubmit={async (event) => {
        event.preventDefault();
        setBusy(true);
        setMessage(null);
        const response = await fetch(`/api/admin/professional-verification/${encodeURIComponent(credentialId)}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ decision, reason }),
        });
        const body = await response.json() as { message?: string; error?: { message?: string } };
        setMessage(response.ok ? body.message ?? "Decision recorded." : body.error?.message ?? "Decision failed.");
        setBusy(false);
      }}
      className="mt-4 grid gap-2 sm:grid-cols-[180px_minmax(240px,1fr)_auto]"
    >
      <label className="text-xs font-medium text-[#65676B]">
        Decision
        <select value={decision} onChange={(event) => setDecision(event.target.value as typeof decision)} className="mt-1 block h-9 w-full rounded-sm border border-[#C9CDD3] bg-white px-2 text-sm">
          <option value="under_review">Under review</option>
          <option value="verified">Verified</option>
          <option value="rejected">Rejected</option>
          <option value="expired">Expired</option>
        </select>
      </label>
      <label className="text-xs font-medium text-[#65676B]">
        Reason
        <input value={reason} onChange={(event) => setReason(event.target.value)} required minLength={3} maxLength={2000} className="mt-1 block h-9 w-full rounded-sm border border-[#C9CDD3] px-3 text-sm" />
      </label>
      <button type="submit" disabled={busy} className="mt-auto h-9 rounded-sm bg-[#0866FF] px-4 text-sm font-semibold text-white disabled:opacity-60">
        {busy ? "Saving..." : "Record"}
      </button>
      {message && <p className="sm:col-span-3 text-xs text-[#65676B]" role="status">{message}</p>}
    </form>
  );
}
