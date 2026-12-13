"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function SaveListingButton({
  category,
  listingId,
}: {
  category: string;
  listingId: string;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");

  async function save() {
    setPending(true);
    setError("");
    const response = await fetch("/api/discovery/saved", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ category, listingId }),
    });
    const result = await response.json();
    setPending(false);
    if (!response.ok) {
      if (response.status === 401) {
        router.push(`/login?next=${encodeURIComponent(window.location.pathname)}`);
        return;
      }
      setError(result.error?.message ?? "Could not save this listing.");
      return;
    }
    setSaved(true);
  }

  async function unsave() {
    setPending(true);
    setError("");
    const params = new URLSearchParams({ category, listingId });
    const response = await fetch(`/api/discovery/saved?${params}`, { method: "DELETE" });
    setPending(false);
    if (!response.ok) {
      const result = await response.json();
      setError(result.error?.message ?? "Could not remove this listing.");
      return;
    }
    setSaved(false);
  }

  return (
    <div>
      <button
        type="button"
        onClick={saved ? unsave : save}
        disabled={pending}
        className="inline-flex min-h-11 w-full items-center justify-center rounded-sm border border-[#0866FF] px-4 text-sm font-medium text-[#0866FF] hover:bg-[#0866FF]/5 disabled:opacity-60"
      >
        {pending ? "Saving..." : saved ? "Saved" : "Save listing"}
      </button>
      {error && <p role="alert" className="mt-2 text-xs text-red-700">{error}</p>}
    </div>
  );
}
