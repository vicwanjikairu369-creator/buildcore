"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function MarketplaceDetailActions({
  category,
  listingId,
}: {
  category: "suppliers" | "properties";
  listingId: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function addToCart() {
    setBusy(true);
    setError("");
    setMessage("");
    const response = await fetch("/api/marketplace/cart", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ productId: listingId, quantity: 1 }),
    });
    const body = await response.json();
    setBusy(false);
    if (!response.ok) {
      if (response.status === 401) {
        router.push(`/login?next=${encodeURIComponent(window.location.pathname)}`);
        return;
      }
      setError(body.error?.message ?? "Could not add this product to the cart.");
      return;
    }
    setMessage("Added to cart.");
  }

  async function requestViewing() {
    const requestedAt = window.prompt("Preferred viewing date and time (ISO 8601)", new Date(Date.now() + 86400000).toISOString());
    if (!requestedAt) return;
    setBusy(true);
    setError("");
    setMessage("");
    const response = await fetch("/api/marketplace/viewings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        propertyId: listingId,
        requestedAt,
        idempotencyKey: crypto.randomUUID(),
      }),
    });
    const body = await response.json();
    setBusy(false);
    if (!response.ok) {
      if (response.status === 401) {
        router.push(`/login?next=${encodeURIComponent(window.location.pathname)}`);
        return;
      }
      setError(body.error?.message ?? "Could not request a viewing.");
      return;
    }
    setMessage("Viewing request submitted.");
  }

  return (
    <div className="mt-3 space-y-2">
      <button
        type="button"
        onClick={category === "suppliers" ? addToCart : requestViewing}
        disabled={busy}
        className="inline-flex min-h-11 w-full items-center justify-center rounded-sm bg-[#0866FF] px-4 text-sm font-medium text-white disabled:opacity-60"
      >
        {busy ? "Submitting..." : category === "suppliers" ? "Add to cart" : "Request viewing"}
      </button>
      {message && <p role="status" className="text-xs text-[#16A36A]">{message}</p>}
      {error && <p role="alert" className="text-xs text-[#D92D20]">{error}</p>}
    </div>
  );
}
