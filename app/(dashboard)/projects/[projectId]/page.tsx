import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getProject, listProjectActivity, listProjectInvitations, listProjectMembers } from "@/features/projects/service";
import { ProjectStatusForm } from "@/components/projects/ProjectStatusForm";
import { ProjectEditForm } from "@/components/projects/ProjectEditForm";
import { TeamManagementForm } from "@/components/projects/TeamManagementForm";
import { MemberRemoveButton } from "@/components/projects/MemberRemoveButton";

export const dynamic = "force-dynamic";

export default async function ProjectWorkspacePage({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect(`/login?next=%2Fprojects%2F${projectId}`);

  const [projectResult, membersResult, activityResult, invitationsResult] = await Promise.all([
    getProject(projectId),
    listProjectMembers(projectId),
    listProjectActivity(projectId),
    listProjectInvitations(projectId),
  ]);

  if (!projectResult.ok) {
    if (projectResult.code === "not-found") notFound();
    return <WorkspaceNotice message={projectResult.message} />;
  }

  const project = projectResult.data;
  const members = membersResult.ok ? membersResult.data : [];
  const activity = activityResult.ok ? activityResult.data : [];
  const invitations = invitationsResult.ok ? invitationsResult.data : [];

  return (
    <main className="min-h-[65vh] bg-[#F2F4F7] px-4 py-10 sm:px-6 lg:py-14">
      <div className="mx-auto max-w-6xl">
        <Link href="/projects" className="text-sm font-medium text-[#0866FF] hover:underline">← Back to projects</Link>

        <header className="mt-5 flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.1em] text-[#65676B]">Project workspace</p>
            <h1 className="mt-2 text-3xl font-semibold">{project.title}</h1>
            <p className="mt-2 text-sm text-[#65676B]">{project.category} · {project.projectType}</p>
          </div>
          {project.ownerId === auth.user.id && <ProjectStatusForm projectId={project.id} status={project.status} />}
        </header>

        <nav className="mt-8 flex gap-2 overflow-x-auto border-b border-[#D8DDE5] text-sm">
          {["Overview", "Team", "Planning", "Documents", "Activity"].map((item) => (
            <span key={item} className="whitespace-nowrap px-3 py-3 text-[#65676B]">{item}</span>
          ))}
        </nav>

        <div className="mt-6 grid gap-6 lg:grid-cols-[2fr_1fr]">
          <section className="rounded-md border border-[#E4E7EC] bg-white p-5 sm:p-6">
            <h2 className="text-lg font-semibold">Overview</h2>
            <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-[#65676B]">{project.description}</p>
            {project.objectives && <p className="mt-5 text-sm"><strong>Objectives:</strong> {project.objectives}</p>}
            <dl className="mt-6 grid gap-4 sm:grid-cols-2">
              <DataItem label="Status" value={project.status} />
              <DataItem label="Visibility" value={project.visibility} />
              <DataItem label="Country" value={project.location.country ?? "Not set"} />
              <DataItem label="Region" value={project.location.region ?? "Not set"} />
              <DataItem label="Expected start" value={project.expectedStartDate ?? "Not set"} />
              <DataItem label="Target completion" value={project.targetCompletionDate ?? "Not set"} />
            </dl>
          </section>

          <aside className="space-y-6">
            <section className="rounded-md border border-[#E4E7EC] bg-white p-5 sm:p-6">
              <h2 className="text-lg font-semibold">Team</h2>
              {members.length === 0 ? <p className="mt-3 text-sm text-[#65676B]">No active members recorded.</p> : (
                <ul className="mt-3 space-y-3">{members.map((member) => (
                  <li key={member.id} className="text-sm">
                    <strong>{member.projectRole}</strong><br />
                    <span className="text-[#65676B]">{member.status}</span>
                    {project.ownerId === auth.user.id && member.projectRole !== "project-owner" && (
                      <span className="ml-2"><MemberRemoveButton projectId={project.id} memberId={member.id} /></span>
                    )}
                  </li>
                ))}</ul>
              )}
              {project.ownerId === auth.user.id && <TeamManagementForm projectId={project.id} />}
              {project.ownerId === auth.user.id && invitations.length > 0 && (
                <div className="mt-5 border-t border-[#E4E7EC] pt-4">
                  <h3 className="text-sm font-semibold">Invitations</h3>
                  <ul className="mt-2 space-y-2">{invitations.map((invitation) => (
                    <li key={invitation.id} className="text-xs text-[#65676B]">{invitation.projectRole} · {invitation.status}</li>
                  ))}</ul>
                </div>
              )}
            </section>

            <section className="rounded-md border border-[#E4E7EC] bg-white p-5 sm:p-6">
              <h2 className="text-lg font-semibold">Recent activity</h2>
              {activity.length === 0 ? <p className="mt-3 text-sm text-[#65676B]">No project activity has been recorded.</p> : (
                <ul className="mt-3 space-y-3">{activity.map((event) => (
                  <li key={event.id} className="text-sm"><p>{event.message}</p><time className="text-xs text-[#65676B]">{new Date(event.createdAt).toLocaleString()}</time></li>
                ))}</ul>
              )}
            </section>
          </aside>
        </div>

        {project.ownerId === auth.user.id && (
          <section className="mt-6 rounded-md border border-[#E4E7EC] bg-white p-5 sm:p-6">
            <h2 className="text-lg font-semibold">Edit project</h2>
            <ProjectEditForm project={project} />
          </section>
        )}

        <section className="mt-6 rounded-md border border-[#E4E7EC] bg-white p-5 sm:p-6">
          <h2 className="text-lg font-semibold">Planning</h2>
          <p className="mt-3 text-sm text-[#65676B]">Phases, tasks, milestones, and timelines are prepared for the next ProjectOS phase. No planning records are fabricated here.</p>
        </section>
      </div>
    </main>
  );
}

function DataItem({ label, value }: { label: string; value: string }) {
  return <div><dt className="text-xs font-semibold uppercase text-[#65676B]">{label}</dt><dd className="mt-1 text-sm">{value}</dd></div>;
}

function WorkspaceNotice({ message }: { message: string }) {
  return <main className="min-h-[65vh] bg-[#F2F4F7] px-4 py-10"><div className="mx-auto max-w-6xl rounded-md border border-[#E4E7EC] bg-white p-6"><p className="text-sm text-[#65676B]">{message}</p></div></main>;
}
