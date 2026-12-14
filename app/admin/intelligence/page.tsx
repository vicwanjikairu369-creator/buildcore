import { requireAdministrator } from "@/lib/auth/guard";
import { createClient } from "@/lib/supabase/server";
import { OutboxControls } from "@/components/admin/OutboxControls";

export const dynamic = "force-dynamic";

export default async function AdminIntelligencePage() {
  await requireAdministrator();
  const providerStatus = process.env.AI_PROVIDER?.trim() || "groq";
  const hasKey = Boolean(process.env.GROQ_API_KEY?.trim());
  const model = process.env.GROQ_MODEL?.trim();
  const supabase = await createClient();
  const [pending, failed] = await Promise.all([
    supabase.from("ecosystem_outbox").select("id", { count: "exact", head: true }).eq("status", "pending"),
    supabase.from("ecosystem_outbox").select("id", { count: "exact", head: true }).eq("status", "failed"),
  ]);

  return (
    <section>
      <h1 className="text-2xl font-semibold">BuildCore Intelligence</h1>
      <p className="mt-1 text-sm text-[#65676B]">Server-only provider configuration visibility. API keys and private prompts are never rendered.</p>
      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <Metric label="Provider" value={providerStatus} />
        <Metric label="Groq API key" value={hasKey ? "Configured" : "Not configured"} />
        <Metric label="Configured model" value={model && /llama/i.test(model) ? model : "Not available"} />
      </div>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <Metric label="Pending ecosystem events" value={pending.error ? "Unavailable" : String(pending.count ?? 0)} />
        <Metric label="Failed ecosystem events" value={failed.error ? "Unavailable" : String(failed.count ?? 0)} />
      </div>
      <OutboxControls />
      <div className="mt-6 border border-[#E4E6EB] bg-white p-5">
        <h2 className="text-sm font-semibold">Operational diagnostics</h2>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-[#65676B]">
          <li>Live model availability and usage records require provider/database verification.</li>
          <li>Conversation persistence and usage monitoring are not implemented in the current database chain.</li>
          <li>The system remains restricted to the Groq Meta Llama provider architecture.</li>
        </ul>
      </div>
    </section>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return <div className="border border-[#E4E6EB] bg-white px-4 py-4"><p className="text-xs font-medium text-[#65676B]">{label}</p><p className="mt-2 break-words text-sm font-semibold text-[#171717]">{value}</p></div>;
}
