import { requireAdministrator } from "@/lib/auth/guard";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function AdminEnquiriesPage() {
  await requireAdministrator();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("service_enquiries")
    .select("id, subject, status, created_at, customer_user_id, professional_user_id")
    .order("created_at", { ascending: false })
    .limit(100);

  if (error) return <Notice title="Enquiries unavailable" detail="Service enquiry records could not be loaded." />;

  return (
    <section>
      <h1 className="text-2xl font-semibold">Service Enquiries</h1>
      <p className="mt-1 text-sm text-[#65676B]">Platform enquiries visible under administrator database policies.</p>
      {!data?.length ? (
        <div className="mt-6 border border-[#E4E6EB] bg-white p-6 text-sm text-[#65676B]">No service enquiries have been submitted.</div>
      ) : (
        <div className="mt-6 divide-y divide-[#E4E6EB] border border-[#E4E6EB] bg-white">
          {data.map((enquiry) => (
            <article key={enquiry.id} className="px-5 py-4"><div className="flex flex-wrap items-start justify-between gap-3"><h2 className="text-sm font-semibold">{enquiry.subject}</h2><span className="rounded-sm bg-[#F2F4F7] px-2 py-1 text-xs font-medium">{enquiry.status}</span></div><time className="mt-2 block text-xs text-[#65676B]" dateTime={enquiry.created_at}>{new Date(enquiry.created_at).toLocaleString()}</time></article>
          ))}
        </div>
      )}
    </section>
  );
}

function Notice({ title, detail }: { title: string; detail: string }) {
  return <section className="border border-[#E4E6EB] bg-white p-6" role="alert"><h1 className="text-lg font-semibold">{title}</h1><p className="mt-2 text-sm text-[#65676B]">{detail}</p></section>;
}
