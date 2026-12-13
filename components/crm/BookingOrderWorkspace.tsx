"use client";

import { useEffect, useState, type FormEvent } from "react";

interface Booking {
  id: string;
  referenceNumber: string;
  bookingType: string;
  title: string;
  startsAt: string;
  endsAt: string;
  timezone: string;
  status: string;
}

interface ServiceOrder {
  id: string;
  referenceNumber: string;
  serviceCategory: string;
  description: string;
  currency: string;
  agreedTotalMinor: number;
  status: string;
}

export function BookingOrderWorkspace({ providerView }: { providerView: boolean }) {
  const [bookings, setBookings] = useState<readonly Booking[]>([]);
  const [orders, setOrders] = useState<readonly ServiceOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function load() {
    setLoading(true);
    setError("");
    try {
      const [bookingResponse, orderResponse] = await Promise.all([
        fetch("/api/crm/bookings", { cache: "no-store" }),
        fetch("/api/crm/orders", { cache: "no-store" }),
      ]);
      const [bookingResult, orderResult] = await Promise.all([
        bookingResponse.json(),
        orderResponse.json(),
      ]);
      if (!bookingResponse.ok) throw new Error(bookingResult.error?.message ?? "Could not load bookings.");
      if (!orderResponse.ok) throw new Error(orderResult.error?.message ?? "Could not load service orders.");
      setBookings(bookingResult.data ?? []);
      setOrders(orderResult.data ?? []);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not load workflow records.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function createAvailability(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    setError("");
    setMessage("");
    const response = await fetch("/api/crm/availability", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        startsAt: new Date(String(form.get("startsAt"))).toISOString(),
        endsAt: new Date(String(form.get("endsAt"))).toISOString(),
        timezone: form.get("timezone") || "UTC",
      }),
    });
    const result = await response.json();
    if (!response.ok) {
      setError(result.error?.message ?? "Could not save availability.");
      return;
    }
    setMessage("Availability saved.");
    formElement.reset();
  }

  async function createBooking(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    setError("");
    setMessage("");
    const startsAt = String(form.get("startsAt") ?? "");
    const endsAt = String(form.get("endsAt") ?? "");
    const response = await fetch("/api/crm/bookings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        providerUserId: form.get("providerUserId"),
        enquiryId: form.get("enquiryId") || undefined,
        quotationId: form.get("quotationId") || undefined,
        bookingType: form.get("bookingType"),
        title: form.get("title"),
        description: form.get("description") || undefined,
        startsAt: new Date(startsAt).toISOString(),
        endsAt: new Date(endsAt).toISOString(),
        timezone: form.get("timezone") || "UTC",
        customerNotes: form.get("customerNotes") || undefined,
        idempotencyKey: crypto.randomUUID(),
      }),
    });
    const result = await response.json();
    if (!response.ok) {
      setError(result.error?.message ?? "Could not create the booking.");
      return;
    }
    setMessage("Booking request submitted.");
    formElement.reset();
    await load();
  }

  async function createOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    setError("");
    setMessage("");
    const response = await fetch("/api/crm/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        providerUserId: form.get("providerUserId"),
        customerUserId: form.get("customerUserId"),
        quotationId: form.get("quotationId") || undefined,
        enquiryId: form.get("enquiryId") || undefined,
        serviceCategory: form.get("serviceCategory"),
        description: form.get("description"),
        currency: form.get("currency"),
        agreedTotalMinor: Number(form.get("agreedTotalMinor")),
        timezone: form.get("timezone") || "UTC",
        idempotencyKey: crypto.randomUUID(),
      }),
    });
    const result = await response.json();
    if (!response.ok) {
      setError(result.error?.message ?? "Could not create the service order.");
      return;
    }
    setMessage("Service order created.");
    formElement.reset();
    await load();
  }

  async function bookingAction(bookingId: string, action: "confirm" | "reject" | "cancel" | "complete") {
    setError("");
    setMessage("");
    const response = await fetch(`/api/crm/bookings/${bookingId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    const result = await response.json();
    if (!response.ok) {
      setError(result.error?.message ?? "Could not update the booking.");
      return;
    }
    setMessage("Booking updated.");
    await load();
  }

  async function orderAction(orderId: string, status: "confirmed" | "scheduled" | "in_progress" | "awaiting_customer_approval" | "completed" | "cancelled" | "disputed") {
    setError("");
    setMessage("");
    const response = await fetch(`/api/crm/orders/${orderId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    const result = await response.json();
    if (!response.ok) {
      setError(result.error?.message ?? "Could not update the service order.");
      return;
    }
    setMessage("Service order updated.");
    await load();
  }

  return (
    <section>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Bookings & service orders</h2>
          <p className="mt-1 text-sm text-[#65676B]">Confirm appointments and track real service delivery.</p>
        </div>
        {(error || message) && <p role={error ? "alert" : "status"} className={`text-sm ${error ? "text-red-700" : "text-[#16A36A]"}`}>{error || message}</p>}
      </div>

      {providerView && (
        <form onSubmit={createAvailability} className="mt-4 grid gap-2 rounded-md border border-[#E4E7EC] p-3 sm:grid-cols-4">
          <label className="grid gap-1 text-xs font-medium text-[#65676B]">Available from<input name="startsAt" type="datetime-local" required className="rounded-md border border-[#D8DDE5] px-2 py-1 text-sm" /></label>
          <label className="grid gap-1 text-xs font-medium text-[#65676B]">Available until<input name="endsAt" type="datetime-local" required className="rounded-md border border-[#D8DDE5] px-2 py-1 text-sm" /></label>
          <label className="grid gap-1 text-xs font-medium text-[#65676B]">Timezone<input name="timezone" defaultValue="UTC" maxLength={100} className="rounded-md border border-[#D8DDE5] px-2 py-1 text-sm" /></label>
          <button className="w-fit self-end rounded-md bg-[#0866FF] px-3 py-2 text-xs font-semibold text-white">Add availability</button>
        </form>
      )}

      {loading ? (
        <p role="status" className="mt-5 text-sm text-[#65676B]">Loading workflows…</p>
      ) : (
        <div className="mt-5 grid gap-6 lg:grid-cols-2">
          <section>
            <h3 className="font-semibold">Bookings</h3>
            {!providerView && (
              <form onSubmit={createBooking} className="mt-3 grid gap-2 rounded-md border border-[#E4E7EC] p-3 sm:grid-cols-2">
                <label className="grid gap-1 text-xs font-medium text-[#65676B]">Provider user ID<input name="providerUserId" required pattern="[0-9a-fA-F-]{36}" className="rounded-md border border-[#D8DDE5] px-2 py-1 text-sm" /></label>
                <label className="grid gap-1 text-xs font-medium text-[#65676B]">Type<select name="bookingType" defaultValue="consultation" className="rounded-md border border-[#D8DDE5] px-2 py-1 text-sm"><option value="consultation">Consultation</option><option value="site_visit">Site visit</option><option value="property_viewing">Property viewing</option><option value="training">Training</option><option value="other">Other</option></select></label>
                <label className="grid gap-1 text-xs font-medium text-[#65676B] sm:col-span-2">Title<input name="title" required maxLength={200} className="rounded-md border border-[#D8DDE5] px-2 py-1 text-sm" /></label>
                <label className="grid gap-1 text-xs font-medium text-[#65676B]">Start<input name="startsAt" type="datetime-local" required className="rounded-md border border-[#D8DDE5] px-2 py-1 text-sm" /></label>
                <label className="grid gap-1 text-xs font-medium text-[#65676B]">End<input name="endsAt" type="datetime-local" required className="rounded-md border border-[#D8DDE5] px-2 py-1 text-sm" /></label>
                <label className="grid gap-1 text-xs font-medium text-[#65676B]">Timezone<input name="timezone" defaultValue="UTC" maxLength={100} className="rounded-md border border-[#D8DDE5] px-2 py-1 text-sm" /></label>
                <label className="grid gap-1 text-xs font-medium text-[#65676B]">Enquiry ID (optional)<input name="enquiryId" pattern="[0-9a-fA-F-]*" className="rounded-md border border-[#D8DDE5] px-2 py-1 text-sm" /></label>
                <label className="grid gap-1 text-xs font-medium text-[#65676B] sm:col-span-2">Notes<textarea name="customerNotes" maxLength={3000} rows={2} className="rounded-md border border-[#D8DDE5] px-2 py-1 text-sm" /></label>
                <button className="w-fit rounded-md bg-[#0866FF] px-3 py-1 text-xs font-semibold text-white">Request booking</button>
              </form>
            )}
            {bookings.length === 0 ? (
              <p className="mt-3 rounded-md border border-dashed border-[#D8DDE5] px-4 py-8 text-center text-sm text-[#65676B]">No bookings have been created.</p>
            ) : (
              <ul className="mt-3 space-y-2">{bookings.map((booking) => (
                <li key={booking.id} className="rounded-md border border-[#E4E7EC] p-3">
                  <div className="flex items-start justify-between gap-3"><div><p className="text-sm font-semibold">{booking.title}</p><p className="mt-1 text-xs text-[#65676B]">{booking.referenceNumber} · {booking.bookingType} · {booking.status}</p></div></div>
                  <time className="mt-2 block text-xs text-[#65676B]" dateTime={booking.startsAt}>{new Date(booking.startsAt).toLocaleString()}–{new Date(booking.endsAt).toLocaleString()} ({booking.timezone})</time>
                  {providerView && (
                    <div className="mt-3 flex gap-3">
                      {booking.status === "requested" && <button type="button" onClick={() => void bookingAction(booking.id, "confirm")} className="text-xs font-semibold text-[#16A36A]">Confirm</button>}
                      {booking.status === "requested" && <button type="button" onClick={() => void bookingAction(booking.id, "reject")} className="text-xs font-semibold text-[#D92D20]">Reject</button>}
                      {booking.status === "confirmed" && <button type="button" onClick={() => void bookingAction(booking.id, "complete")} className="text-xs font-semibold text-[#0866FF]">Complete</button>}
                    </div>
                  )}
                  {!providerView && ["requested","confirmed","rescheduled"].includes(booking.status) && (
                    <button type="button" onClick={() => void bookingAction(booking.id, "cancel")} className="mt-3 text-xs font-semibold text-[#D92D20]">Cancel</button>
                  )}
                </li>
              ))}</ul>
            )}
          </section>
          <section>
            <h3 className="font-semibold">Service orders</h3>
            {providerView && (
              <form onSubmit={createOrder} className="mt-3 grid gap-2 rounded-md border border-[#E4E7EC] p-3 sm:grid-cols-2">
                <label className="grid gap-1 text-xs font-medium text-[#65676B]">Provider user ID<input name="providerUserId" required pattern="[0-9a-fA-F-]{36}" className="rounded-md border border-[#D8DDE5] px-2 py-1 text-sm" /></label>
                <label className="grid gap-1 text-xs font-medium text-[#65676B]">Customer user ID<input name="customerUserId" required pattern="[0-9a-fA-F-]{36}" className="rounded-md border border-[#D8DDE5] px-2 py-1 text-sm" /></label>
                <label className="grid gap-1 text-xs font-medium text-[#65676B]">Quotation ID (optional)<input name="quotationId" pattern="[0-9a-fA-F-]*" className="rounded-md border border-[#D8DDE5] px-2 py-1 text-sm" /></label>
                <label className="grid gap-1 text-xs font-medium text-[#65676B]">Category<input name="serviceCategory" required maxLength={64} defaultValue="engineering" className="rounded-md border border-[#D8DDE5] px-2 py-1 text-sm" /></label>
                <label className="grid gap-1 text-xs font-medium text-[#65676B] sm:col-span-2">Description<textarea name="description" required maxLength={5000} rows={2} className="rounded-md border border-[#D8DDE5] px-2 py-1 text-sm" /></label>
                <label className="grid gap-1 text-xs font-medium text-[#65676B]">Currency<input name="currency" required defaultValue="KES" maxLength={3} className="rounded-md border border-[#D8DDE5] px-2 py-1 text-sm" /></label>
                <label className="grid gap-1 text-xs font-medium text-[#65676B]">Agreed total (minor)<input name="agreedTotalMinor" type="number" required min="0" className="rounded-md border border-[#D8DDE5] px-2 py-1 text-sm" /></label>
                <button className="w-fit rounded-md bg-[#0866FF] px-3 py-1 text-xs font-semibold text-white">Create order</button>
              </form>
            )}
            {orders.length === 0 ? (
              <p className="mt-3 rounded-md border border-dashed border-[#D8DDE5] px-4 py-8 text-center text-sm text-[#65676B]">No service orders have been created.</p>
            ) : (
              <ul className="mt-3 space-y-2">{orders.map((order) => (
                <li key={order.id} className="rounded-md border border-[#E4E7EC] p-3">
                  <p className="text-sm font-semibold">{order.referenceNumber}</p>
                  <p className="mt-1 text-xs text-[#65676B]">{order.serviceCategory} · {order.status}</p>
                  <p className="mt-2 text-sm text-[#65676B]">{order.description}</p>
                  <p className="mt-2 text-xs font-medium">{order.currency} {(order.agreedTotalMinor / 100).toLocaleString()}</p>
                  {providerView && (
                    <div className="mt-3 flex flex-wrap gap-3">
                      {order.status === "awaiting_confirmation" && <button type="button" onClick={() => void orderAction(order.id, "confirmed")} className="text-xs font-semibold text-[#16A36A]">Confirm</button>}
                      {order.status === "confirmed" && <button type="button" onClick={() => void orderAction(order.id, "scheduled")} className="text-xs font-semibold text-[#0866FF]">Mark scheduled</button>}
                      {order.status === "scheduled" && <button type="button" onClick={() => void orderAction(order.id, "in_progress")} className="text-xs font-semibold text-[#0866FF]">Start work</button>}
                      {order.status === "in_progress" && <button type="button" onClick={() => void orderAction(order.id, "awaiting_customer_approval")} className="text-xs font-semibold text-[#0866FF]">Request approval</button>}
                    </div>
                  )}
                  {!providerView && order.status === "awaiting_customer_approval" && (
                    <button type="button" onClick={() => void orderAction(order.id, "completed")} className="mt-3 text-xs font-semibold text-[#16A36A]">Approve completion</button>
                  )}
                </li>
              ))}</ul>
            )}
          </section>
        </div>
      )}
    </section>
  );
}
