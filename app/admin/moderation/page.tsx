import { requireAdministrator } from "@/lib/auth/guard";
import { createClient } from "@/lib/supabase/server";
import { ModerationControls } from "@/components/admin/ModerationControls";

export const dynamic = "force-dynamic";

export default async function AdminModerationPage() {
  await requireAdministrator();
  const supabase = await createClient();
  const [properties, courses, suppliers, supplierProfiles, offerings] = await Promise.all([
    supabase.from("marketplace_properties").select("id,title,status,updated_at").order("updated_at", { ascending: false }).limit(50),
    supabase.from("marketplace_courses").select("id,title,status,updated_at").order("updated_at", { ascending: false }).limit(50),
    supabase.from("marketplace_supplier_products").select("id,title,status,updated_at").order("updated_at", { ascending: false }).limit(50),
    supabase.from("marketplace_suppliers").select("id,company_name,status,verification_status,updated_at").order("updated_at", { ascending: false }).limit(50),
    supabase.from("professional_service_offerings").select("id,title,publication_status,updated_at").order("updated_at", { ascending: false }).limit(50),
  ]);

  const sections = [
    { title: "Properties", entity: "property" as const, data: properties.data ?? [], error: properties.error, statusKey: "status", allowSuspend: true },
    { title: "Courses", entity: "course" as const, data: courses.data ?? [], error: courses.error, statusKey: "status", allowSuspend: true },
    { title: "Supplier products", entity: "supplier-product" as const, data: suppliers.data ?? [], error: suppliers.error, statusKey: "status", allowSuspend: true },
    { title: "Supplier profiles", entity: "supplier" as const, data: (supplierProfiles.data ?? []).map((row) => ({ ...row, title: row.company_name })), error: supplierProfiles.error, statusKey: "status", allowSuspend: true },
    { title: "Professional service offerings", entity: "service-offering" as const, data: offerings.data ?? [], error: offerings.error, statusKey: "publication_status", allowSuspend: false },
  ];

  return (
    <section>
      <h1 className="text-2xl font-semibold">Marketplace & Moderation</h1>
      <p className="mt-1 text-sm text-[#65676B]">Publish, suspend, archive or restore records supported by the existing marketplace schemas.</p>
      <div className="mt-6 space-y-6">
        {sections.map((section) => (
          <div key={section.title} className="border border-[#E4E6EB] bg-white">
            <h2 className="border-b border-[#E4E6EB] px-5 py-4 text-base font-semibold">{section.title}</h2>
            {section.error ? (
              <p className="px-5 py-6 text-sm text-[#65676B]" role="status">This section could not be loaded. The table or migration may not be available yet.</p>
            ) : section.data.length === 0 ? (
              <p className="px-5 py-6 text-sm text-[#65676B]">No records are available.</p>
            ) : (
              <div className="divide-y divide-[#E4E6EB]">
                {section.data.map((record) => (
                  <article key={String(record.id)} className="px-5 py-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h3 className="text-sm font-semibold">{String(record.title)}</h3>
                        <p className="mt-1 text-xs text-[#65676B]">Status: {getRecordStatus(record, section.statusKey)}</p>
                      </div>
                      <time className="text-xs text-[#65676B]" dateTime={String(record.updated_at)}>{new Date(String(record.updated_at)).toLocaleString()}</time>
                    </div>
                    <ModerationControls entity={section.entity} entityId={String(record.id)} allowSuspend={section.allowSuspend} />
                  </article>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}

function getRecordStatus(record: unknown, key: string): string {
  if (typeof record !== "object" || record === null) return "unknown";
  const value = (record as Record<string, unknown>)[key];
  return typeof value === "string" ? value : "unknown";
}
