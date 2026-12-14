"use client";

import { useState } from "react";
import { USER_ROLES, type UserRole } from "@/lib/auth/roles";

export function UserRoleControls({ userId, roles }: { userId: string; roles: readonly string[] }) {
  const [action, setAction] = useState<"grant" | "revoke">("grant");
  const [role, setRole] = useState<UserRole>("customer");
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  return (
    <form
      onSubmit={async (event) => {
        event.preventDefault();
        setBusy(true);
        setMessage(null);
        const response = await fetch(`/api/admin/users/${encodeURIComponent(userId)}/roles`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action, role, reason }),
        });
        const body = await response.json() as { message?: string; error?: { message?: string } };
        setMessage(response.ok ? body.message ?? "Role updated." : body.error?.message ?? "Role update failed.");
        setBusy(false);
      }}
      className="mt-3 flex flex-wrap items-end gap-2"
    >
      <label className="text-xs font-medium text-[#65676B]">
        Action
        <select value={action} onChange={(event) => setAction(event.target.value as "grant" | "revoke")} className="mt-1 block h-9 rounded-sm border border-[#C9CDD3] bg-white px-2 text-sm text-[#171717]">
          <option value="grant">Grant</option>
          <option value="revoke">Revoke</option>
        </select>
      </label>
      <label className="text-xs font-medium text-[#65676B]">
        Role
        <select value={role} onChange={(event) => setRole(event.target.value as UserRole)} className="mt-1 block h-9 min-w-36 rounded-sm border border-[#C9CDD3] bg-white px-2 text-sm text-[#171717]">
          {USER_ROLES.filter((item) => item !== "administrator").map((item) => (
            <option key={item} value={item}>{item}</option>
          ))}
        </select>
      </label>
      <label className="min-w-48 flex-1 text-xs font-medium text-[#65676B]">
        Reason
        <input value={reason} onChange={(event) => setReason(event.target.value)} required minLength={3} maxLength={1000} className="mt-1 block h-9 w-full rounded-sm border border-[#C9CDD3] px-3 text-sm" />
      </label>
      <button type="submit" disabled={busy} className="h-9 rounded-sm bg-[#0866FF] px-3 text-sm font-semibold text-white disabled:opacity-60">
        {busy ? "Saving..." : "Apply"}
      </button>
      {message && <p className="basis-full text-xs text-[#65676B]" role="status">{message}</p>}
      {roles.includes("administrator") && <p className="basis-full text-xs text-[#946200]">Administrator elevation/removal is protected.</p>}
    </form>
  );
}
