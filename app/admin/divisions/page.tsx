import { requireAdministrator } from "@/lib/auth/guard";

export const dynamic = "force-dynamic";

const divisions = [
  ["Engineering, Architecture & Consultancy", "EngiConnect and professional service foundations"],
  ["Construction & Project Management", "ProjectOS phases A-D implemented at source level"],
  ["BuildCore Supply", "Marketplace supplier-product foundation"],
  ["BuildCore Properties", "Marketplace property foundation"],
  ["Legal & Contract Consultancy", "Not operationally implemented"],
  ["BuildCore Digital Solutions", "Not operationally implemented"],
  ["BuildCore Academy", "Marketplace course foundation only"],
  ["EngiConnect", "Profiles, credentials, evidence and portfolio foundations"],
];

export default async function AdminDivisionsPage() {
  await requireAdministrator();
  return (
    <section>
      <h1 className="text-2xl font-semibold">Division Management</h1>
      <p className="mt-1 text-sm text-[#65676B]">Honest source-level status for the eight divisions. Unsupported workflows are not represented as live.</p>
      <div className="mt-6 grid gap-3 md:grid-cols-2">
        {divisions.map(([name, status]) => (
          <article key={name} className="border border-[#E4E6EB] bg-white p-5">
            <h2 className="text-sm font-semibold">{name}</h2>
            <p className="mt-2 text-sm text-[#65676B]">{status}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
