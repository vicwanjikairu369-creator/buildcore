"use client";

import { useEffect, useState, type FormEvent } from "react";

interface QuotationItem {
  description: string;
  quantity: number;
  unit: string;
  unitPriceMinor: number;
  lineTotalMinor: number;
}

interface Quotation {
  id: string;
  enquiryId: string;
  referenceNumber: string;
  currency: string;
  subtotalMinor: number;
  discountMinor: number;
  taxMinor: number;
  totalMinor: number;
  validityDate: string;
  terms?: string;
  status: "draft" | "sent" | "revised" | "accepted" | "rejected" | "expired";
  items: readonly QuotationItem[];
}

export function CrmWorkspace({ providerView }: { providerView: boolean }) {
  const [quotations, setQuotations] = useState<readonly Quotation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function load() {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/crm/quotations", { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error?.message ?? "Could not load quotations.");
      setQuotations(result.data ?? []);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not load quotations.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function createQuotation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    setError("");
    setMessage("");
    const quantity = Number(form.get("quantity"));
    const unitPriceMinor = Number(form.get("unitPriceMinor"));
    const response = await fetch("/api/crm/quotations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        enquiryId: form.get("enquiryId"),
        currency: form.get("currency"),
        validityDate: form.get("validityDate"),
        terms: form.get("terms") || undefined,
        discountMinor: Number(form.get("discountMinor") || 0),
        taxMinor: Number(form.get("taxMinor") || 0),
        items: [{
          description: form.get("description"),
          quantity,
          unit: form.get("unit"),
          unitPriceMinor,
        }],
      }),
    });
    const result = await response.json();
    if (!response.ok) {
      setError(result.error?.message ?? "Could not create the quotation.");
      return;
    }
    setMessage("Quotation created.");
    formElement.reset();
    await load();
  }

  async function action(quotationId: string, quotationAction: "send" | "accept" | "reject") {
    setError("");
    setMessage("");
    const response = await fetch(`/api/crm/quotations/${quotationId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: quotationAction }),
    });
    const result = await response.json();
    if (!response.ok) {
      setError(result.error?.message ?? "Could not update the quotation.");
      return;
    }
    setMessage(`Quotation ${quotationAction === "send" ? "sent" : quotationAction === "accept" ? "accepted" : "rejected"}.`);
    await load();
  }

  async function requestRevision(quotationId: string) {
    const reason = window.prompt("Why should this quotation be revised?");
    if (!reason?.trim()) return;
    setError("");
    setMessage("");
    const response = await fetch(`/api/crm/quotations/${quotationId}/revisions`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason: reason.trim() }),
    });
    const result = await response.json();
    if (!response.ok) {
      setError(result.error?.message ?? "Could not request a revision.");
      return;
    }
    setMessage("Quotation revision requested.");
    await load();
  }

  async function revise(quotation: Quotation) {
    const validityDate = window.prompt("Revision validity date (YYYY-MM-DD)", quotation.validityDate);
    if (!validityDate) return;
    setError("");
    setMessage("");
    const response = await fetch(`/api/crm/quotations/${quotation.id}/revisions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        enquiryId: quotation.enquiryId,
        currency: quotation.currency,
        validityDate,
        terms: quotation.terms,
        discountMinor: quotation.discountMinor,
        taxMinor: quotation.taxMinor,
        items: quotation.items.map((item) => ({
          description: item.description,
          quantity: item.quantity,
          unit: item.unit,
          unitPriceMinor: item.unitPriceMinor,
        })),
      }),
    });
    const result = await response.json();
    if (!response.ok) {
      setError(result.error?.message ?? "Could not revise the quotation.");
      return;
    }
    setMessage("Quotation revision created.");
    await load();
  }

  return (
    <section aria-labelledby="crm-quotations-heading">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="crm-quotations-heading" className="text-lg font-semibold">Quotations</h2>
          <p className="mt-1 text-sm text-[#65676B]">
            {providerView
              ? "Create a draft, send it for customer review, or revise it when the customer requests changes."
              : "Review the price and terms, then accept, reject or request a revision before booking."}
          </p>
        </div>
        {(message || error) && (
          <p role={error ? "alert" : "status"} className={`text-sm ${error ? "text-red-700" : "text-[#16A36A]"}`}>
            {error || message}
          </p>
        )}
      </div>

      {providerView && (
        <form onSubmit={createQuotation} className="mt-5 grid gap-3 rounded-md border border-[#E4E7EC] p-4 sm:grid-cols-2 lg:grid-cols-3">
          <label className="grid gap-1 text-xs font-medium text-[#65676B]">Enquiry ID<input name="enquiryId" required pattern="[0-9a-fA-F-]{36}" className="rounded-md border border-[#D8DDE5] px-3 py-2 text-sm" /></label>
          <label className="grid gap-1 text-xs font-medium text-[#65676B]">Currency<input name="currency" required defaultValue="KES" maxLength={3} className="rounded-md border border-[#D8DDE5] px-3 py-2 text-sm uppercase" /></label>
          <label className="grid gap-1 text-xs font-medium text-[#65676B]">Validity date<input name="validityDate" type="date" required className="rounded-md border border-[#D8DDE5] px-3 py-2 text-sm" /></label>
          <label className="grid gap-1 text-xs font-medium text-[#65676B] sm:col-span-2">Line description<input name="description" required maxLength={1000} className="rounded-md border border-[#D8DDE5] px-3 py-2 text-sm" /></label>
          <label className="grid gap-1 text-xs font-medium text-[#65676B]">Unit<input name="unit" required maxLength={40} defaultValue="item" className="rounded-md border border-[#D8DDE5] px-3 py-2 text-sm" /></label>
          <label className="grid gap-1 text-xs font-medium text-[#65676B]">Quantity<input name="quantity" type="number" required min="0.01" step="0.01" defaultValue="1" className="rounded-md border border-[#D8DDE5] px-3 py-2 text-sm" /></label>
          <label className="grid gap-1 text-xs font-medium text-[#65676B]">Unit price (minor)<input name="unitPriceMinor" type="number" required min="0" step="1" className="rounded-md border border-[#D8DDE5] px-3 py-2 text-sm" /></label>
          <label className="grid gap-1 text-xs font-medium text-[#65676B]">Discount (minor)<input name="discountMinor" type="number" min="0" defaultValue="0" className="rounded-md border border-[#D8DDE5] px-3 py-2 text-sm" /></label>
          <label className="grid gap-1 text-xs font-medium text-[#65676B]">Tax (minor)<input name="taxMinor" type="number" min="0" defaultValue="0" className="rounded-md border border-[#D8DDE5] px-3 py-2 text-sm" /></label>
          <label className="grid gap-1 text-xs font-medium text-[#65676B] sm:col-span-2 lg:col-span-3">Terms<textarea name="terms" maxLength={10000} rows={3} className="rounded-md border border-[#D8DDE5] px-3 py-2 text-sm" /></label>
          <button className="w-fit rounded-md bg-[#0866FF] px-4 py-2 text-sm font-semibold text-white">Create draft quotation</button>
        </form>
      )}

      {loading ? (
        <p role="status" className="mt-5 text-sm text-[#65676B]">Loading quotations…</p>
      ) : quotations.length === 0 ? (
        <p className="mt-5 rounded-md border border-dashed border-[#D8DDE5] px-4 py-8 text-center text-sm text-[#65676B]">No quotations have been created.</p>
      ) : (
        <div className="mt-5 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead><tr className="border-b border-[#E4E7EC] text-xs uppercase text-[#65676B]"><th className="py-2">Reference</th><th className="py-2">Status</th><th className="py-2">Valid until</th><th className="py-2">Total</th><th className="py-2">Action</th></tr></thead>
            <tbody>{quotations.map((quotation) => (
              <tr key={quotation.id} className="border-b border-[#E4E7EC] last:border-0">
                <td className="py-3 pr-3"><p className="font-medium">{quotation.referenceNumber}</p><p className="text-xs text-[#65676B]">{quotation.items.length} item{quotation.items.length === 1 ? "" : "s"}</p></td>
                <td className="py-3 pr-3">{quotation.status}</td>
                <td className="py-3 pr-3">{quotation.validityDate}</td>
                <td className="py-3 pr-3">{quotation.currency} {(quotation.totalMinor / 100).toLocaleString()}</td>
                <td className="py-3">
                  {providerView && (quotation.status === "draft" || quotation.status === "revised") && (
                    <button type="button" onClick={() => action(quotation.id, "send")} className="text-xs font-semibold text-[#0866FF]">Send</button>
                  )}
                  {providerView && (quotation.status === "sent" || quotation.status === "revised") && (
                    <button type="button" onClick={() => revise(quotation)} className="text-xs font-semibold text-[#0866FF]">Revise</button>
                  )}
                  {!providerView && quotation.status === "sent" && (
                    <div className="flex flex-wrap gap-3"><button type="button" onClick={() => action(quotation.id, "accept")} className="text-xs font-semibold text-[#16A36A]">Accept</button><button type="button" onClick={() => action(quotation.id, "reject")} className="text-xs font-semibold text-[#D92D20]">Reject</button><button type="button" onClick={() => requestRevision(quotation.id)} className="text-xs font-semibold text-[#0866FF]">Request revision</button></div>
                  )}
                </td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
    </section>
  );
}
