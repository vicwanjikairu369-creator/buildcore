"use client";

import { useEffect, useState, type FormEvent } from "react";

interface Invoice {
  id: string;
  invoiceNumber: string;
  currency: string;
  totalMinor: number;
  paidMinor: number;
  balanceMinor: number;
  status: string;
  dueAt?: string;
  items: readonly { description: string }[];
}

interface Attempt {
  id: string;
  invoiceId: string;
  amountMinor: number;
  currency: string;
  status: string;
  checkoutRequestId?: string;
  receiptReference?: string;
}

export function FinancialWorkspace({ providerView }: { providerView: boolean }) {
  const [invoices, setInvoices] = useState<readonly Invoice[]>([]);
  const [attempts, setAttempts] = useState<readonly Attempt[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function load() {
    setLoading(true);
    setError("");
    try {
      const [invoiceResponse, attemptResponse] = await Promise.all([
        fetch("/api/payments/invoices", { cache: "no-store" }),
        fetch("/api/payments/attempts", { cache: "no-store" }),
      ]);
      const [invoiceResult, attemptResult] = await Promise.all([
        invoiceResponse.json(),
        attemptResponse.json(),
      ]);
      if (!invoiceResponse.ok) throw new Error(invoiceResult.error?.message ?? "Could not load invoices.");
      if (!attemptResponse.ok) throw new Error(attemptResult.error?.message ?? "Could not load payments.");
      setInvoices(invoiceResult.data ?? []);
      setAttempts(attemptResult.data ?? []);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not load financial records.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function initiatePayment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    setError("");
    setMessage("");
    const response = await fetch("/api/payments/attempts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        invoiceId: form.get("invoiceId"),
        amountMinor: Number(form.get("amountMinor")),
        phoneNumber: form.get("phoneNumber"),
        idempotencyKey: crypto.randomUUID(),
        providerCode: "mpesa_daraja",
      }),
    });
    const result = await response.json();
    if (!response.ok) {
      setError(result.error?.message ?? "Could not initiate payment.");
      return;
    }
    setMessage("M-Pesa STK Push initiated. Confirmation is pending.");
    formElement.reset();
    await load();
  }

  async function refundRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    setError("");
    setMessage("");
    const response = await fetch("/api/payments/refunds", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        transactionId: form.get("transactionId"),
        amountMinor: Number(form.get("amountMinor")),
        reason: form.get("reason"),
      }),
    });
    const result = await response.json();
    if (!response.ok) {
      setError(result.error?.message ?? "Could not submit the refund.");
      return;
    }
    setMessage("Refund request submitted.");
    formElement.reset();
  }

  return (
    <section>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Financial operations</h2>
          <p className="mt-1 text-sm text-[#65676B]">Invoices, verified payments and refund requests.</p>
        </div>
        {(error || message) && <p role={error ? "alert" : "status"} className={`text-sm ${error ? "text-red-700" : "text-[#16A36A]"}`}>{error || message}</p>}
      </div>
      {loading ? (
        <p role="status" className="mt-5 text-sm text-[#65676B]">Loading financial records…</p>
      ) : (
        <div className="mt-5 grid gap-6 lg:grid-cols-2">
          <section>
            <h3 className="font-semibold">Invoices</h3>
            {invoices.length === 0 ? (
              <p className="mt-3 rounded-md border border-dashed border-[#D8DDE5] px-4 py-8 text-center text-sm text-[#65676B]">No invoices have been issued.</p>
            ) : (
              <ul className="mt-3 space-y-2">{invoices.map((invoice) => (
                <li key={invoice.id} className="rounded-md border border-[#E4E7EC] p-3">
                  <div className="flex items-start justify-between gap-3"><p className="text-sm font-semibold">{invoice.invoiceNumber}</p><span className="text-xs font-medium text-[#65676B]">{invoice.status}</span></div>
                  <p className="mt-2 text-sm">{invoice.currency} {(invoice.totalMinor / 100).toLocaleString()} total</p>
                  <p className="mt-1 text-xs text-[#65676B]">Paid {(invoice.paidMinor / 100).toLocaleString()} · Balance {(invoice.balanceMinor / 100).toLocaleString()}</p>
                  {invoice.dueAt && <time className="mt-1 block text-xs text-[#65676B]" dateTime={invoice.dueAt}>Due {new Date(invoice.dueAt).toLocaleDateString()}</time>}
                </li>
              ))}</ul>
            )}
          </section>
          <section>
            <h3 className="font-semibold">Payments</h3>
            {!providerView && (
              <form onSubmit={initiatePayment} className="mt-3 grid gap-2 rounded-md border border-[#E4E7EC] p-3">
                <label className="grid gap-1 text-xs font-medium text-[#65676B]">Invoice ID<input name="invoiceId" required pattern="[0-9a-fA-F-]{36}" className="rounded-md border border-[#D8DDE5] px-2 py-1 text-sm" /></label>
                <label className="grid gap-1 text-xs font-medium text-[#65676B]">Amount (minor units)<input name="amountMinor" type="number" required min="1" className="rounded-md border border-[#D8DDE5] px-2 py-1 text-sm" /></label>
                <label className="grid gap-1 text-xs font-medium text-[#65676B]">M-Pesa phone<input name="phoneNumber" required placeholder="2547..." className="rounded-md border border-[#D8DDE5] px-2 py-1 text-sm" /></label>
                <button className="w-fit rounded-md bg-[#0866FF] px-3 py-1 text-xs font-semibold text-white">Initiate M-Pesa</button>
              </form>
            )}
            {attempts.length === 0 ? (
              <p className="mt-3 text-sm text-[#65676B]">No payment attempts have been recorded.</p>
            ) : (
              <ul className="mt-3 space-y-2">{attempts.map((attempt) => (
                <li key={attempt.id} className="rounded-md border border-[#E4E7EC] p-3">
                  <p className="text-sm font-semibold">{attempt.status}</p>
                  <p className="mt-1 text-xs text-[#65676B]">{attempt.currency} {(attempt.amountMinor / 100).toLocaleString()}</p>
                  {attempt.receiptReference && <p className="mt-1 text-xs text-[#16A36A]">Receipt {attempt.receiptReference}</p>}
                </li>
              ))}</ul>
            )}
            {!providerView && (
              <form onSubmit={refundRequest} className="mt-5 grid gap-2 rounded-md border border-[#E4E7EC] p-3">
                <h3 className="text-sm font-semibold">Request refund</h3>
                <label className="grid gap-1 text-xs font-medium text-[#65676B]">Confirmed transaction ID<input name="transactionId" required pattern="[0-9a-fA-F-]{36}" className="rounded-md border border-[#D8DDE5] px-2 py-1 text-sm" /></label>
                <label className="grid gap-1 text-xs font-medium text-[#65676B]">Amount (minor)<input name="amountMinor" type="number" required min="1" className="rounded-md border border-[#D8DDE5] px-2 py-1 text-sm" /></label>
                <label className="grid gap-1 text-xs font-medium text-[#65676B]">Reason<textarea name="reason" required maxLength={3000} rows={2} className="rounded-md border border-[#D8DDE5] px-2 py-1 text-sm" /></label>
                <button className="w-fit rounded-md border border-[#0866FF] px-3 py-1 text-xs font-semibold text-[#0866FF]">Submit refund</button>
              </form>
            )}
          </section>
        </div>
      )}
    </section>
  );
}
