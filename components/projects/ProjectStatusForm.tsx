"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import type { ProjectStatus } from "@/features/projects/types";

const statuses: readonly ProjectStatus[] = [
  "draft", "awaiting-professional-selection", "planning", "active",
  "on-hold", "completed", "cancelled", "archived",
];

export function ProjectStatusForm({ projectId, status }: { projectId: string; status: ProjectStatus }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError("");
    const form = new FormData(event.currentTarget);
    const response = await fetch(`/api/projects/${projectId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: form.get("status") }),
    });
    const result = await response.json();
    setPending(false);
    if (!response.ok) {
      setError(result.error?.message ?? "Could not update the project status.");
      return;
    }
    router.refresh();
  }

  return (
    <form onSubmit={submit} className="flex flex-wrap items-end gap-3">
      <label className="grid gap-1 text-sm font-medium">
        Project status
        <select name="status" defaultValue={status} className="rounded-md border border-[#D8DDE5] px-3 py-2">
          {statuses.map((item) => <option key={item} value={item}>{item}</option>)}
        </select>
      </label>
      <button disabled={pending} className="rounded-md border border-[#0866FF] px-3 py-2 text-sm font-semibold text-[#0866FF] disabled:opacity-60">
        {pending ? "Updating..." : "Update status"}
      </button>
      {error && <p role="alert" className="basis-full text-sm text-red-700">{error}</p>}
    </form>
  );
}
