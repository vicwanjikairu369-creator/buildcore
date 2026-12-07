"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

const roles = [
  "project-manager", "architect", "engineer", "contractor", "consultant",
  "site-supervisor", "procurement-officer", "finance-viewer", "client", "collaborator",
];

export function TeamManagementForm({ projectId }: { projectId: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError("");
    setSuccess("");
    const form = new FormData(event.currentTarget);
    const response = await fetch(`/api/projects/${projectId}/invitations`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ invitedUserId: form.get("invitedUserId"), projectRole: form.get("projectRole") }),
    });
    const result = await response.json();
    setPending(false);
    if (!response.ok) {
      setError(result.error?.message ?? "Could not create the invitation.");
      return;
    }
    setSuccess("Invitation created.");
    event.currentTarget.reset();
    router.refresh();
  }

  return (
    <form onSubmit={submit} className="mt-4 grid gap-3">
      <label className="grid gap-1 text-xs font-semibold text-[#65676B]">User ID<input name="invitedUserId" required pattern="[0-9a-fA-F-]{36}" className="rounded-md border border-[#D8DDE5] px-3 py-2 text-sm font-normal" /></label>
      <label className="grid gap-1 text-xs font-semibold text-[#65676B]">Project role<select name="projectRole" className="rounded-md border border-[#D8DDE5] px-3 py-2 text-sm font-normal">{roles.map((role) => <option key={role} value={role}>{role}</option>)}</select></label>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      {success && <p role="status" className="text-sm text-[#16A36A]">{success}</p>}
      <button type="submit" disabled={pending} className="rounded-md border border-[#0866FF] px-3 py-2 text-sm font-semibold text-[#0866FF] disabled:opacity-60">{pending ? "Inviting..." : "Invite member"}</button>
    </form>
  );
}
