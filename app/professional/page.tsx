import Link from "next/link";
import { requireRole } from "@/lib/auth/guard";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/ui/PageHeader";

export const dynamic = "force-dynamic";

export default async function ProfessionalOverviewPage() {
  const professional = await requireRole("professional");
  const supabase = await createClient();

  const [enquiries, projects, credentials] = await Promise.all([
    supabase
      .from("service_enquiries")
      .select("id,status", { count: "exact", head: false })
      .eq("professional_user_id", professional.userId)
      .limit(20),
    supabase
      .from("projects")
      .select("id,status", { count: "exact", head: false })
      .or(`owner_id.eq.${professional.userId}`)
      .limit(20),
    supabase
      .from("professional_credentials")
      .select("id,verification_status")
      .eq("user_id", professional.userId),
  ]);

  const credentialStatus = credentials.data?.[0]?.verification_status
    ? String(credentials.data[0].verification_status)
    : "unverified";
  const activeProjects = (projects.data ?? []).filter((row) =>
    !["completed", "cancelled", "archived"].includes(String(row.status))
  ).length;

  return (
    <div>
      <PageHeader
        eyebrow="Professional workspace"
        title="Overview"
        description="Review verified credentials, enquiries and active project work."
        breadcrumbs={[
          { label: "Professional", href: "/professional" },
          { label: "Overview", isCurrent: true },
        ]}
      />

      <section className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <SummaryCard title="Credential status" value={credentialStatus} href="/professional/credentials" />
        <SummaryCard title="Open enquiries" value={String(enquiries.error ? "Unavailable" : (enquiries.data ?? []).filter((row) => !["closed", "cancelled", "converted"].includes(String(row.status))).length)} href="/dashboard#enquiries" />
        <SummaryCard title="Active projects" value={projects.error ? "Unavailable" : String(activeProjects)} href="/projects" />
      </section>

      <section className="mt-8 grid gap-4 lg:grid-cols-2">
        <ActionCard title="Manage enquiries" description="Review assigned customer enquiries and move only permitted workflow states." href="/professional/enquiries" action="Open enquiries" />
        <ActionCard title="Manage projects" description="Open project workspaces where you are the owner or an active participant." href="/projects" action="Open projects" />
      </section>
    </div>
  );
}

function SummaryCard({ title, value, href }: { title: string; value: string; href: string }) {
  return (
    <Link href={href} className="border border-[#E4E7EC] bg-white p-5 hover:border-[#0866FF]/50">
      <p className="text-sm text-[#65676B]">{title}</p>
      <p className="mt-2 text-2xl font-semibold text-[#171717]">{value}</p>
    </Link>
  );
}

function ActionCard({ title, description, href, action }: { title: string; description: string; href: string; action: string }) {
  return (
    <section className="border border-[#E4E7EC] bg-white p-5">
      <h2 className="text-lg font-semibold">{title}</h2>
      <p className="mt-2 text-sm text-[#65676B]">{description}</p>
      <Link href={href} className="mt-5 inline-flex h-10 items-center rounded-sm bg-[#0866FF] px-4 text-sm font-medium text-white">
        {action}
      </Link>
    </section>
  );
}
