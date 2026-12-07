import Link from "next/link";
import { requireAdministrator } from "@/lib/auth/guard";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function AdminProjectsPage() {
  await requireAdministrator();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("projects")
    .select("id, title, category, project_type, status, created_at")
    .order("updated_at", { ascending: false })
    .limit(100);

  if (error) return <Notice title="Projects unavailable" detail="Project records could not be loaded." />;

  return (
    <section>
      <h1 className="text-2xl font-semibold">Projects</h1>
      <p className="mt-1 text-sm text-[#65676B]">Project records visible to administrators.</p>
      {!data?.length ? (
        <div className="mt-6 border border-[#E4E6EB] bg-white p-6 text-sm text-[#65676B]">No projects have been created.</div>
      ) : (
        <div className="mt-6 divide-y divide-[#E4E6EB] border border-[#E4E6EB] bg-white">
          {data.map((project) => (
            <Link key={project.id} href={`/projects/${project.id}`} className="block px-5 py-4 hover:bg-[#F8F9FB]">
              <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-sm font-semibold">{project.title}</h2><p className="mt-1 text-sm text-[#65676B]">{project.category} · {project.project_type}</p></div><span className="rounded-sm bg-[#F2F4F7] px-2 py-1 text-xs font-medium">{project.status}</span></div>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}

function Notice({ title, detail }: { title: string; detail: string }) {
  return <section className="border border-[#E4E6EB] bg-white p-6" role="alert"><h1 className="text-lg font-semibold">{title}</h1><p className="mt-2 text-sm text-[#65676B]">{detail}</p></section>;
}
