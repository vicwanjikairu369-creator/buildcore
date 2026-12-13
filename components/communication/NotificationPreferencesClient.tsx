"use client";

import { useEffect, useState, type FormEvent } from "react";

const preferences = [
  ["inAppEnabled", "In-app notifications"],
  ["messageEnabled", "Messages"],
  ["enquiryEnabled", "Enquiries"],
  ["projectEnabled", "Project updates"],
  ["announcementEnabled", "Announcements"],
  ["documentEnabled", "Documents"],
  ["quotationEnabled", "Quotations"],
  ["adminEnabled", "Administrative announcements"],
] as const;

export function NotificationPreferencesClient() {
  const [values, setValues] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    void (async () => {
      setLoading(true);
      try {
        const response = await fetch("/api/messages/preferences", { cache: "no-store" });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error?.message ?? "Could not load preferences.");
        setValues(result.data);
      } catch (loadError) {
        setError(loadError instanceof Error ? loadError.message : "Could not load preferences.");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    const response = await fetch("/api/messages/preferences", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(values),
    });
    const result = await response.json();
    if (!response.ok) {
      setError(result.error?.message ?? "Could not update preferences.");
      return;
    }
    setValues(result.data);
    setMessage("Notification preferences saved.");
  }

  if (loading) return <p role="status" className="text-sm text-[#65676B]">Loading preferences…</p>;

  return (
    <form onSubmit={submit} className="space-y-4">
      {preferences.map(([key, label]) => (
        <label key={key} className="flex items-center justify-between gap-4 rounded-md border border-[#E4E7EC] px-4 py-3">
          <span className="text-sm font-medium">{label}</span>
          <input type="checkbox" checked={values[key] !== false} onChange={(event) => setValues((current) => ({ ...current, [key]: event.target.checked }))} className="h-4 w-4" />
        </label>
      ))}
      {error && <p role="alert" className="text-sm text-[#D92D20]">{error}</p>}
      {message && <p role="status" className="text-sm text-[#16A36A]">{message}</p>}
      <button className="rounded-md bg-[#0866FF] px-4 py-2 text-sm font-semibold text-white">Save preferences</button>
    </form>
  );
}
