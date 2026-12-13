import { requireAdministrator } from "@/lib/auth/guard";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function AdminEnquiriesPage() {
  await requireAdministrator();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("service_enquiries")
    .select("id, reference_number, division, priority, status, follow_up_at, assigned_provider_user_id, assigned_team_member_user_id, created_at, customer_user_id, professional_user_id")
    .order("created_at", { ascending: false })
    .limit(100);

  if (error) return <Notice title="Enquiries unavailable" detail="Service enquiry records could not be loaded." />;

  const [{ data: acceptedQuotations }, { data: quotations }] = await Promise.all([
    supabase.from("crm_quotations").select("id").eq("status","accepted"),
    supabase.from("crm_quotations").select("status,total_minor"),
  ]);
  const acceptedTotal = (quotations ?? [])
    .filter((quotation) => quotation.status === "accepted")
    .reduce((sum, quotation) => sum + (Number(quotation.total_minor) || 0), 0);

  return (
    <section>
      <h1 className="text-2xl font-semibold">Service Enquiries</h1>
      <p className="mt-1 text-sm text-[#65676B]">Platform enquiries visible under administrator database policies.</p>
      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        <Metric label="Total enquiries" value={data?.length ?? 0} />
        <Metric label="Accepted quotations" value={acceptedQuotations?.length ?? 0} />
        <Metric label="Accepted total (minor)" value={acceptedTotal} />
      </div>
      {!data?.length ? (
        <div className="mt-6 border border-[#E4E6EB] bg-white p-6 text-sm text-[#65676B]">No service enquiries have been submitted.</div>
      ) : (
        <div className="mt-6 divide-y divide-[#E4E6EB] border border-[#E4E6EB] bg-white">
          {data.map((enquiry) => (
            <article key={enquiry.id} className="px-5 py-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-sm font-semibold">{enquiry.reference_number ?? enquiry.id}</h2>
                  <p className="mt-1 text-xs text-[#65676B]">
                    {(enquiry.division ?? "Unassigned").toString()} · {enquiry.priority} priority
                  </p>
                </div>
                <span className="rounded-sm bg-[#F2F4F7] px-2 py-1 text-xs font-medium">{enquiry.status}</span>
              </div>
              <p className="mt-2 text-xs text-[#65676B]">
                Assigned provider: {enquiry.assigned_provider_user_id ?? "Unassigned"}
                {enquiry.assigned_team_member_user_id ? ` · Team: ${enquiry.assigned_team_member_user_id}` : ""}
              </p>
              {enquiry.follow_up_at && <p className="mt-1 text-xs text-[#65676B]">Follow-up: {new Date(enquiry.follow_up_at).toLocaleString()}</p>}
              <time className="mt-2 block text-xs text-[#65676B]" dateTime={enquiry.created_at}>{new Date(enquiry.created_at).toLocaleString()}</time>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

function Notice({ title, detail }: { title: string; detail: string }) {
  return <section className="border border-[#E4E6EB] bg-white p-6" role="alert"><h1 className="text-lg font-semibold">{title}</h1><p className="mt-2 text-sm text-[#65676B]">{detail}</p></section>;
}

function Metric({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-md border border-[#E4E6EB] bg-white px-4 py-3">
      <p className="text-xs font-medium text-[#65676B]">{label}</p>
      <p className="mt-1 text-lg font-semibold text-[#171717]">{value}</p>
    </div>
  );
}
