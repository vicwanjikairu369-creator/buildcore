import { requireAdministrator } from "@/lib/auth/guard";

export const dynamic = "force-dynamic";

export default async function AdminDisputesPage() {
  await requireAdministrator();
  return (
    <section>
      <h1 className="text-2xl font-semibold">Disputes & Complaints</h1>
      <div className="mt-6 border border-[#E6A23C]/40 bg-[#E6A23C]/5 p-6">
        <h2 className="text-sm font-semibold">No dispute model is available</h2>
        <p className="mt-2 text-sm text-[#65676B]">The current migrations do not define a dispute or complaint entity. Enquiries, projects, bookings and service records exist separately, but no authoritative complaint workflow is wired to this interface.</p>
      </div>
    </section>
  );
}
