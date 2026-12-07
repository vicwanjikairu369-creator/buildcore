"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function MemberRemoveButton({ projectId, memberId }: { projectId: string; memberId: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function removeMember() {
    setPending(true);
    setError("");
    const response = await fetch(`/api/projects/${projectId}/members?memberId=${encodeURIComponent(memberId)}`, { method: "DELETE" });
    setPending(false);
    if (!response.ok) {
      const result = await response.json();
      setError(result.error?.message ?? "Could not remove the member.");
      return;
    }
    router.refresh();
  }

  return <span className="inline-flex items-center gap-2">{error && <span role="alert" className="text-xs text-red-700">{error}</span>}<button type="button" onClick={removeMember} disabled={pending} className="text-xs font-semibold text-red-700 disabled:opacity-60">{pending ? "Removing..." : "Remove"}</button></span>;
}
