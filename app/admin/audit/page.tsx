import { requireAdministrator } from "@/lib/auth/guard";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function AdminAuditPage() {
  await requireAdministrator();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("admin_audit_events")
    .select("id, action, target_type, target_id, metadata, created_at")
    .order("created_at", { ascending: false })
    .limit(100);

  if (error) {
    return (
      <Notice
        title="Audit logs unavailable"
        detail="Audit records could not be queried. Confirm the admin dashboard migration is deployed and administrator read policies are active."
      />
    );
  }

  return (
    <section>
      <h1 className="text-2xl font-semibold">Audit Logs</h1>
      <p className="mt-1 text-sm text-[#65676B]">Administrative events recorded by trusted platform operations.</p>
      {!data?.length ? (
        <div className="mt-6 border border-[#E4E6EB] bg-white p-6 text-sm text-[#65676B]">
          No administrator audit events have been recorded.
        </div>
      ) : (
        <div className="mt-6 divide-y divide-[#E4E6EB] border border-[#E4E6EB] bg-white">
          {data.map((event) => (
            <article key={event.id} className="flex flex-wrap items-start justify-between gap-3 px-5 py-4">
              <div>
                <h2 className="text-sm font-semibold">{event.action}</h2>
                {event.target_type && <p className="mt-1 text-sm text-[#65676B]">Target type: {event.target_type}</p>}
                {event.target_id && <p className="mt-1 text-xs text-[#65676B]">Target ID: {event.target_id}</p>}
                {event.metadata && typeof event.metadata === "object" && "reason" in event.metadata && (
                  <p className="mt-1 text-xs text-[#65676B]">Reason: {String((event.metadata as Record<string, unknown>).reason)}</p>
                )}
              </div>
              <time className="text-xs text-[#65676B]" dateTime={event.created_at}>
                {new Date(event.created_at).toLocaleString()}
              </time>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

function Notice({ title, detail }: { title: string; detail: string }) {
  return (
    <section className="border border-[#E4E6EB] bg-white p-6" role="alert">
      <h1 className="text-lg font-semibold">{title}</h1>
      <p className="mt-2 text-sm text-[#65676B]">{detail}</p>
    </section>
  );
}
