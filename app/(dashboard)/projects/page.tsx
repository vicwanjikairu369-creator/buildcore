import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { listMyProjects } from "@/features/projects/service";
import { CreateProjectForm } from "@/components/projects/CreateProjectForm";

export const dynamic = "force-dynamic";

export default async function ProjectsPage() {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/login?next=%2Fprojects");

  const result = await listMyProjects();

  return (
    <main className="min-h-[65vh] bg-[#F2F4F7] px-4 py-10 sm:px-6 lg:py-14">
      <div className="mx-auto max-w-6xl">
        <div className="mb-8">
          <p className="text-xs font-semibold uppercase tracking-[0.1em] text-[#65676B]">ProjectOS</p>
          <h1 className="mt-2 text-3xl font-semibold">Projects</h1>
        </div>

        <section className="mb-8 rounded-md border border-[#E4E7EC] bg-white p-5 sm:p-6">
          <h2 className="text-lg font-semibold">Create a project</h2>
          <div className="mt-5"><CreateProjectForm /></div>
        </section>

        <section className="rounded-md border border-[#E4E7EC] bg-white p-5 sm:p-6">
          <h2 className="text-lg font-semibold">Your projects</h2>
          {!result.ok ? (
            <p className="mt-3 text-sm text-[#65676B]">{result.message}</p>
          ) : result.data.length === 0 ? (
            <p className="mt-3 text-sm text-[#65676B]">No projects have been created for this account.</p>
          ) : (
            <div className="mt-4 divide-y divide-[#E4E7EC]">
              {result.data.map((project) => (
                <Link key={project.id} href={`/projects/${project.id}`} className="block py-4 hover:bg-[#F8F9FB]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="font-semibold">{project.title}</h3>
                      <p className="mt-1 text-sm text-[#65676B]">{project.category} · {project.projectType}</p>
                    </div>
                    <span className="rounded-sm bg-[#F2F4F7] px-2.5 py-1 text-xs font-medium">{project.status}</span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
