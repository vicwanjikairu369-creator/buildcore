import { requirePermission } from "@/lib/auth/guard";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function AdminPaymentsPage() {
  await requirePermission("orders.manage");
  const supabase = await createClient();
  const [invoices, attempts, transactions, refunds, settlements] = await Promise.all([
    supabase.from("financial_invoices").select("id,invoice_number,status,total_minor,currency,issued_at").order("issued_at", { ascending: false }).limit(100),
    supabase.from("financial_payment_attempts").select("id,status,amount_minor,currency,checkout_request_id,receipt_reference,created_at").order("created_at", { ascending: false }).limit(100),
    supabase.from("financial_transactions").select("id,reference,status,transaction_type,amount_minor,currency,created_at").order("created_at", { ascending: false }).limit(100),
    supabase.from("financial_refunds").select("id,status,amount_minor,currency,reason,created_at").order("created_at", { ascending: false }).limit(100),
    supabase.from("financial_settlements").select("id,status,gross_minor,commission_minor,payable_minor,currency,created_at").order("created_at", { ascending: false }).limit(100),
  ]);

  const unavailable = [invoices, attempts, transactions, refunds, settlements].some((result) => result.error);

  return (
    <section>
      <h1 className="text-2xl font-semibold">Payments & Finance</h1>
      <p className="mt-1 text-sm text-[#65676B]">Read-only operational overview. The system does not create receipts or mark payments successful manually.</p>
      {unavailable && (
        <div className="mt-5 border border-[#E6A23C]/40 bg-[#E6A23C]/5 p-4 text-sm text-[#946200]" role="status">
          One or more financial migrations or administrator read policies are unavailable. Do not infer that missing sections are empty.
        </div>
      )}
      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <DataTable title="Invoices" rows={(invoices.data ?? []).map((row) => ({ id: String(row.id), primary: String(row.invoice_number), status: String(row.status), detail: `${row.currency} ${row.total_minor}`, date: String(row.issued_at) }))} empty="No invoices available." />
        <DataTable title="Payment attempts" rows={(attempts.data ?? []).map((row) => ({ id: String(row.id), primary: row.receipt_reference ? String(row.receipt_reference) : row.checkout_request_id ? String(row.checkout_request_id) : String(row.id), status: String(row.status), detail: `${row.currency} ${row.amount_minor}`, date: String(row.created_at) }))} empty="No payment attempts available." />
        <DataTable title="Transactions" rows={(transactions.data ?? []).map((row) => ({ id: String(row.id), primary: String(row.reference), status: String(row.status), detail: `${row.transaction_type} · ${row.currency} ${row.amount_minor}`, date: String(row.created_at) }))} empty="No transactions available." />
        <DataTable title="Refunds" rows={(refunds.data ?? []).map((row) => ({ id: String(row.id), primary: String(row.reason), status: String(row.status), detail: `${row.currency} ${row.amount_minor}`, date: String(row.created_at) }))} empty="No refunds available." />
      </div>
      <div className="mt-4">
        <DataTable title="Settlements" rows={(settlements.data ?? []).map((row) => ({ id: String(row.id), primary: String(row.id), status: String(row.status), detail: `Gross ${row.currency} ${row.gross_minor} · Payable ${row.payable_minor}`, date: String(row.created_at) }))} empty="No settlements available." />
      </div>
    </section>
  );
}

function DataTable({ title, rows, empty }: { title: string; rows: { id: string; primary: string; status: string; detail: string; date: string }[]; empty: string }) {
  return (
    <section className="border border-[#E4E6EB] bg-white">
      <h2 className="border-b border-[#E4E6EB] px-5 py-4 text-sm font-semibold">{title}</h2>
      {rows.length === 0 ? <p className="px-5 py-6 text-sm text-[#65676B]">{empty}</p> : (
        <ul className="divide-y divide-[#E4E6EB]">
          {rows.map((row) => (
            <li key={row.id} className="px-5 py-3">
              <div className="flex items-start justify-between gap-3"><p className="max-w-[18rem] truncate text-sm font-semibold">{row.primary}</p><span className="rounded-sm bg-[#F2F4F7] px-2 py-1 text-xs">{row.status}</span></div>
              <p className="mt-1 text-xs text-[#65676B]">{row.detail}</p>
              <time className="mt-1 block text-xs text-[#65676B]" dateTime={row.date}>{new Date(row.date).toLocaleString()}</time>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
