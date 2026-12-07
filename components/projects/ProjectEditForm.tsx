"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import type { Project } from "@/features/projects/types";

export function ProjectEditForm({ project }: { project: Project }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError("");
    const form = new FormData(event.currentTarget);
    const response = await fetch(`/api/projects/${project.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: form.get("title"),
        category: form.get("category"),
        projectType: form.get("projectType"),
        description: form.get("description"),
        objectives: form.get("objectives") || null,
        location: {
          country: String(form.get("country") || "") || undefined,
          region: String(form.get("region") || "") || undefined,
          address: String(form.get("address") || "") || undefined,
        },
        visibility: form.get("visibility"),
      }),
    });
    const result = await response.json();
    setPending(false);
    if (!response.ok) {
      setError(result.error?.message ?? "Could not update the project.");
      return;
    }
    router.refresh();
  }

  return (
    <form onSubmit={submit} className="mt-4 grid gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="grid gap-1 text-sm font-medium">Project title<input name="title" required minLength={3} maxLength={200} defaultValue={project.title} className="rounded-md border border-[#D8DDE5] px-3 py-2" /></label>
        <label className="grid gap-1 text-sm font-medium">Category<input name="category" required maxLength={64} defaultValue={project.category} className="rounded-md border border-[#D8DDE5] px-3 py-2" /></label>
        <label className="grid gap-1 text-sm font-medium">Project type<input name="projectType" required maxLength={64} defaultValue={project.projectType} className="rounded-md border border-[#D8DDE5] px-3 py-2" /></label>
        <label className="grid gap-1 text-sm font-medium">Visibility<select name="visibility" defaultValue={project.visibility} className="rounded-md border border-[#D8DDE5] px-3 py-2"><option value="private">Private</option><option value="team">Team</option><option value="public">Public</option></select></label>
        <label className="grid gap-1 text-sm font-medium">Country<input name="country" maxLength={2} defaultValue={project.location.country ?? ""} className="rounded-md border border-[#D8DDE5] px-3 py-2 uppercase" /></label>
        <label className="grid gap-1 text-sm font-medium">Region<input name="region" maxLength={100} defaultValue={project.location.region ?? ""} className="rounded-md border border-[#D8DDE5] px-3 py-2" /></label>
      </div>
      <label className="grid gap-1 text-sm font-medium">Address<input name="address" maxLength={300} defaultValue={project.location.address ?? ""} className="rounded-md border border-[#D8DDE5] px-3 py-2" /></label>
      <label className="grid gap-1 text-sm font-medium">Description<textarea name="description" required minLength={20} maxLength={5000} rows={5} defaultValue={project.description} className="rounded-md border border-[#D8DDE5] px-3 py-2" /></label>
      <label className="grid gap-1 text-sm font-medium">Objectives<textarea name="objectives" maxLength={3000} rows={3} defaultValue={project.objectives ?? ""} className="rounded-md border border-[#D8DDE5] px-3 py-2" /></label>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <button type="submit" disabled={pending} className="w-fit rounded-md bg-[#0866FF] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">{pending ? "Saving..." : "Save project"}</button>
    </form>
  );
}
