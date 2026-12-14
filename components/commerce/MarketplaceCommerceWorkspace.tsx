"use client";

import { useEffect, useState, type FormEvent } from "react";

export function MarketplaceCommerceWorkspace({ supplierView }: { supplierView: boolean }) {
  const [cart, setCart] = useState<readonly Record<string, unknown>[]>([]);
  const [orders, setOrders] = useState<readonly Record<string, unknown>[]>([]);
  const [viewings, setViewings] = useState<readonly Record<string, unknown>[]>([]);
  const [supplier, setSupplier] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function load() {
    setLoading(true);
    setError("");
    try {
      const responses = await Promise.all([
        fetch("/api/marketplace/cart", { cache: "no-store" }),
        fetch("/api/marketplace/orders", { cache: "no-store" }),
        fetch("/api/marketplace/viewings", { cache: "no-store" }),
        supplierView ? fetch("/api/marketplace/suppliers", { cache: "no-store" }) : Promise.resolve(null),
      ]);
      const [cartResponse, ordersResponse, viewingsResponse, supplierResponse] = responses;
      const [cartBody, ordersBody, viewingsBody, supplierBody] = await Promise.all([
        cartResponse?.json(),
        ordersResponse.json(),
        viewingsResponse.json(),
        supplierResponse ? supplierResponse.json() : Promise.resolve(null),
      ]);
      if (!cartResponse?.ok) throw new Error(cartBody?.error?.message ?? "Could not load the cart.");
      if (!ordersResponse.ok) throw new Error(ordersBody?.error?.message ?? "Could not load purchase orders.");
      if (!viewingsResponse.ok) throw new Error(viewingsBody?.error?.message ?? "Could not load viewing requests.");
      if (supplierResponse && !supplierResponse.ok) throw new Error(supplierBody?.error?.message ?? "Could not load supplier profile.");
      setCart(cartBody.data ?? []);
      setOrders(ordersBody.data ?? []);
      setViewings(viewingsBody.data ?? []);
      setSupplier(supplierBody?.data ?? null);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Marketplace data could not be loaded.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, [supplierView]);

  async function saveSupplier(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setError("");
    setMessage("");
    const response = await fetch("/api/marketplace/suppliers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        companyName: form.get("companyName"),
        description: form.get("description") || undefined,
        country: form.get("country") || undefined,
        city: form.get("city") || undefined,
      }),
    });
    const body = await response.json();
    if (!response.ok) {
      setError(body.error?.message ?? "Could not save supplier profile.");
      return;
    }
    setMessage("Supplier profile saved.");
    await load();
  }

  async function createListing(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setError("");
    setMessage("");
    const type = String(form.get("type"));
    const listing = type === "property"
      ? {
          title: form.get("title"),
          description: form.get("description"),
          propertyType: form.get("propertyType"),
          listingType: form.get("listingType"),
          location: { country: form.get("country") || undefined, city: form.get("city") || undefined },
          price: form.get("price") ? Number(form.get("price")) : undefined,
          currency: form.get("currency") || undefined,
          status: "draft",
        }
      : {
          title: form.get("title"),
          description: form.get("description"),
          category: form.get("category"),
          unitOfMeasure: form.get("unit") || undefined,
          price: form.get("price") ? Number(form.get("price")) : undefined,
          currency: form.get("currency") || undefined,
          stockStatus: "in-stock",
          stockQuantity: form.get("stockQuantity") ? Number(form.get("stockQuantity")) : undefined,
          delivers: form.get("delivers") === "on",
          location: { country: form.get("country") || undefined, city: form.get("city") || undefined },
          status: "draft",
        };
    const response = await fetch("/api/discovery/listings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: type === "property" ? "property" : "supplier-product", listing }),
    });
    const body = await response.json();
    if (!response.ok) {
      setError(body.error?.message ?? "Could not create listing.");
      return;
    }
    setMessage("Listing created as draft. It requires publication or moderation.");
  }

  async function adjustStock(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setError("");
    setMessage("");
    const productId = String(form.get("productId"));
    const response = await fetch(`/api/marketplace/products/${encodeURIComponent(productId)}/stock`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ stockQuantity: Number(form.get("stockQuantity")) }),
    });
    const body = await response.json();
    if (!response.ok) {
      setError(body.error?.message ?? "Could not adjust stock.");
      return;
    }
    setMessage("Stock updated.");
  }

  async function checkout() {
    setError("");
    setMessage("");
    const response = await fetch("/api/marketplace/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ currency: "KES", idempotencyKey: crypto.randomUUID() }),
    });
    const body = await response.json();
    if (!response.ok) {
      setError(body.error?.message ?? "Could not prepare the purchase order.");
      return;
    }
    setMessage(`Purchase order ${body.data.reference_number} prepared.`);
    await load();
  }

  async function viewingAction(requestId: string, action: "confirm" | "decline" | "complete" | "cancel") {
    setError("");
    setMessage("");
    const response = await fetch(`/api/marketplace/viewings/${requestId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    const body = await response.json();
    if (!response.ok) {
      setError(body.error?.message ?? "Could not update viewing.");
      return;
    }
    setMessage("Viewing request updated.");
    await load();
  }

  return (
    <section>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Marketplace</h2>
          <p className="mt-1 text-sm text-[#65676B]">
            {supplierView ? "Manage supplier and property listing drafts, stock-backed orders and viewing requests." : "Manage your cart, purchase orders and property viewing requests."}
          </p>
        </div>
        {(message || error) && <p role={error ? "alert" : "status"} className={`text-sm ${error ? "text-red-700" : "text-[#16A36A]"}`}>{error || message}</p>}
      </div>

      {loading ? (
        <p role="status" className="mt-5 text-sm text-[#65676B]">Loading marketplace…</p>
      ) : (
        <div className="mt-5 grid gap-6 lg:grid-cols-2">
          {supplierView && (
            <section className="space-y-5">
              <form onSubmit={saveSupplier} className="grid gap-2 rounded-md border border-[#E4E7EC] p-4">
                <h3 className="font-semibold">Supplier profile</h3>
                <label className="grid gap-1 text-xs font-medium text-[#65676B]">Company name<input name="companyName" required defaultValue={typeof supplier?.company_name === "string" ? supplier.company_name : ""} className="rounded-md border border-[#D8DDE5] px-2 py-2 text-sm" /></label>
                <label className="grid gap-1 text-xs font-medium text-[#65676B]">Description<textarea name="description" maxLength={5000} defaultValue={typeof supplier?.description === "string" ? supplier.description : ""} className="rounded-md border border-[#D8DDE5] px-2 py-2 text-sm" /></label>
                <div className="grid gap-2 sm:grid-cols-2">
                  <label className="grid gap-1 text-xs font-medium text-[#65676B]">Country<input name="country" maxLength={2} defaultValue={typeof supplier?.country === "string" ? supplier.country : ""} className="rounded-md border border-[#D8DDE5] px-2 py-2 text-sm" /></label>
                  <label className="grid gap-1 text-xs font-medium text-[#65676B]">City<input name="city" maxLength={120} defaultValue={typeof supplier?.city === "string" ? supplier.city : ""} className="rounded-md border border-[#D8DDE5] px-2 py-2 text-sm" /></label>
                </div>
                <button className="w-fit rounded-md bg-[#0866FF] px-3 py-2 text-sm font-semibold text-white">Save supplier profile</button>
              </form>

              <form onSubmit={createListing} className="grid gap-2 rounded-md border border-[#E4E7EC] p-4 sm:grid-cols-2">
                <h3 className="font-semibold sm:col-span-2">Create marketplace draft</h3>
                <label className="grid gap-1 text-xs font-medium text-[#65676B]">Type<select name="type" defaultValue="supplier-product" className="rounded-md border border-[#D8DDE5] px-2 py-2 text-sm"><option value="supplier-product">Supply product</option><option value="property">Property listing</option></select></label>
                <label className="grid gap-1 text-xs font-medium text-[#65676B]">Title<input name="title" required maxLength={200} className="rounded-md border border-[#D8DDE5] px-2 py-2 text-sm" /></label>
                <label className="grid gap-1 text-xs font-medium text-[#65676B] sm:col-span-2">Description<textarea name="description" required minLength={10} maxLength={5000} rows={3} className="rounded-md border border-[#D8DDE5] px-2 py-2 text-sm" /></label>
                <label className="grid gap-1 text-xs font-medium text-[#65676B]">Category / property type<input name="category" defaultValue="cement" className="rounded-md border border-[#D8DDE5] px-2 py-2 text-sm" /></label>
                <label className="grid gap-1 text-xs font-medium text-[#65676B]">Property type<select name="propertyType" defaultValue="residential" className="rounded-md border border-[#D8DDE5] px-2 py-2 text-sm"><option value="residential">Residential</option><option value="commercial">Commercial</option><option value="land">Land</option></select></label>
                <label className="grid gap-1 text-xs font-medium text-[#65676B]">Listing type<select name="listingType" defaultValue="sale" className="rounded-md border border-[#D8DDE5] px-2 py-2 text-sm"><option value="sale">Sale</option><option value="rent">Rent</option></select></label>
                <label className="grid gap-1 text-xs font-medium text-[#65676B]">Unit<input name="unit" defaultValue="item" className="rounded-md border border-[#D8DDE5] px-2 py-2 text-sm" /></label>
                <label className="grid gap-1 text-xs font-medium text-[#65676B]">Price (minor)<input name="price" type="number" min="0" className="rounded-md border border-[#D8DDE5] px-2 py-2 text-sm" /></label>
                <label className="grid gap-1 text-xs font-medium text-[#65676B]">Currency<input name="currency" maxLength={3} defaultValue="KES" className="rounded-md border border-[#D8DDE5] px-2 py-2 text-sm" /></label>
                <label className="grid gap-1 text-xs font-medium text-[#65676B]">Stock quantity<input name="stockQuantity" type="number" min="0" defaultValue="0" className="rounded-md border border-[#D8DDE5] px-2 py-2 text-sm" /></label>
                <label className="flex items-center gap-2 text-xs font-medium text-[#65676B]"><input type="checkbox" name="delivers" /> Delivers</label>
                <label className="grid gap-1 text-xs font-medium text-[#65676B]">Country<input name="country" maxLength={2} defaultValue="KE" className="rounded-md border border-[#D8DDE5] px-2 py-2 text-sm" /></label>
                <label className="grid gap-1 text-xs font-medium text-[#65676B]">City<input name="city" maxLength={120} className="rounded-md border border-[#D8DDE5] px-2 py-2 text-sm" /></label>
                <button className="w-fit rounded-md bg-[#0866FF] px-3 py-2 text-sm font-semibold text-white">Create draft</button>
              </form>

              <form onSubmit={adjustStock} className="grid gap-2 rounded-md border border-[#E4E7EC] p-4 sm:grid-cols-2">
                <h3 className="font-semibold sm:col-span-2">Adjust product stock</h3>
                <label className="grid gap-1 text-xs font-medium text-[#65676B]">Product ID<input name="productId" required pattern="[0-9a-fA-F-]{36}" className="rounded-md border border-[#D8DDE5] px-2 py-2 text-sm" /></label>
                <label className="grid gap-1 text-xs font-medium text-[#65676B]">Stock quantity<input name="stockQuantity" type="number" required min="0" className="rounded-md border border-[#D8DDE5] px-2 py-2 text-sm" /></label>
                <button className="w-fit rounded-md bg-[#0866FF] px-3 py-2 text-sm font-semibold text-white">Update stock</button>
              </form>
            </section>
          )}

          <section className="space-y-6">
            {!supplierView && (
              <div>
                <h3 className="font-semibold">Cart</h3>
                {cart.length === 0 ? (
                  <p className="mt-3 text-sm text-[#65676B]">Your cart is empty.</p>
                ) : (
                  <>
                    <ul className="mt-3 space-y-2">{cart.map((item) => <li key={String(item.id)} className="rounded-md border border-[#E4E7EC] p-3 text-sm"><span className="font-medium">Product</span> · Quantity {String(item.quantity)}</li>)}</ul>
                    <button type="button" onClick={checkout} className="mt-3 rounded-md bg-[#0866FF] px-3 py-2 text-sm font-semibold text-white">Prepare purchase order</button>
                  </>
                )}
              </div>
            )}

            <div>
              <h3 className="font-semibold">Purchase orders</h3>
              {orders.length === 0 ? <p className="mt-3 text-sm text-[#65676B]">No purchase orders.</p> : (
                <ul className="mt-3 space-y-2">{orders.map((order) => <li key={String(order.id)} className="rounded-md border border-[#E4E7EC] p-3"><p className="text-sm font-semibold">{String(order.reference_number)}</p><p className="mt-1 text-xs text-[#65676B]">{String(order.status)} · {String(order.currency)} {Number(order.subtotal_minor) / 100}</p></li>)}</ul>
              )}
            </div>

            <div>
              <h3 className="font-semibold">Property viewings</h3>
              {viewings.length === 0 ? <p className="mt-3 text-sm text-[#65676B]">No viewing requests.</p> : (
                <ul className="mt-3 space-y-2">{viewings.map((viewing) => <li key={String(viewing.id)} className="rounded-md border border-[#E4E7EC] p-3"><p className="text-sm font-semibold">{new Date(String(viewing.requested_at)).toLocaleString()}</p><p className="mt-1 text-xs text-[#65676B]">{String(viewing.status)}</p>{supplierView && ["requested","confirmed"].includes(String(viewing.status)) && <div className="mt-3 flex gap-3">{viewing.status === "requested" && <button type="button" onClick={() => viewingAction(String(viewing.id), "confirm")} className="text-xs font-semibold text-[#16A36A]">Confirm</button>}<button type="button" onClick={() => viewingAction(String(viewing.id), "cancel")} className="text-xs font-semibold text-[#D92D20]">Cancel</button></div>}</li>)}</ul>
              )}
            </div>
          </section>
        </div>
      )}
    </section>
  );
}
