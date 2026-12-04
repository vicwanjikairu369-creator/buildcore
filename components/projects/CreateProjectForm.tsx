"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

export function CreateProjectForm() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError("");
    const form = new FormData(event.currentTarget);

    const response = await fetch("/api/projects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: form.get("title"),
        category: form.get("category"),
        projectType: form.get("projectType"),
        description: form.get("description"),
        objectives: form.get("objectives") || undefined,
        location: {
          country: form.get("country") || undefined,
          region: form.get("region") || undefined,
        },
        requiredExpertise: String(form.get("requiredExpertise") || "")
          .split(",")
          .map((item) => item.trim())
          .filter(Boolean),
      }),
    });

    const result = await response.json();
    setPending(false);
    if (!response.ok) {
      setError(result.error?.message ?? "Could not create the project.");
      return;
    }
    router.push(`/projects/${result.data.id}`);
    router.refresh();
  }

  return (
    <form onSubmit={submit} className="grid gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="grid gap-1 text-sm font-medium">
          Project title
          <input name="title" required minLength={3} maxLength={200} className="rounded-md border border-[#D8DDE5] px-3 py-2" />
        </label>
        <label className="grid gap-1 text-sm font-medium">
          Category
          <input name="category" required maxLength={64} placeholder="Construction" className="rounded-md border border-[#D8DDE5] px-3 py-2" />
        </label>
        <label className="grid gap-1 text-sm font-medium">
          Project type
          <input name="projectType" required maxLength={64} placeholder="Residential construction" className="rounded-md border border-[#D8DDE5] px-3 py-2" />
        </label>
        <label className="grid gap-1 text-sm font-medium">
          Country
          <input name="country" maxLength={2} placeholder="KE" className="rounded-md border border-[#D8DDE5] px-3 py-2 uppercase" />
        </label>
        <label className="grid gap-1 text-sm font-medium">
          Region
          <input name="region" maxLength={100} className="rounded-md border border-[#D8DDE5] px-3 py-2" />
        </label>
        <label className="grid gap-1 text-sm font-medium">
          Required expertise
          <input name="requiredExpertise" maxLength={300} placeholder="Architecture, structural engineering" className="rounded-md border border-[#D8DDE5] px-3 py-2" />
        </label>
      </div>
      <label className="grid gap-1 text-sm font-medium">
        Description
        <textarea name="description" required minLength={20} maxLength={5000} rows={5} className="rounded-md border border-[#D8DDE5] px-3 py-2" />
      </label>
      <label className="grid gap-1 text-sm font-medium">
        Objectives
        <textarea name="objectives" maxLength={3000} rows={3} className="rounded-md border border-[#D8DDE5] px-3 py-2" />
      </label>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <button type="submit" disabled={pending} className="w-fit rounded-md bg-[#0866FF] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">
        {pending ? "Creating..." : "Create project"}
      </button>
    </form>
  );
}
