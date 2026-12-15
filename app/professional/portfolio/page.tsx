import { requireRole } from "@/lib/auth/guard";
import { PageHeader } from "@/components/ui/PageHeader";
import { PortfolioList } from "@/components/professionals/PortfolioList";

export const dynamic = "force-dynamic";

export default async function ProfessionalPortfolioPage() {
  const professional = await requireRole("professional");

  return (
    <div>
      <PageHeader
        eyebrow="Professional workspace"
        title="Portfolio"
        description="Manage completed and ongoing project work."
        breadcrumbs={[
          { label: "Professional", href: "/professional" },
          { label: "Portfolio", isCurrent: true },
        ]}
      />
      <section className="mt-6">
        <PortfolioList userId={professional.userId} ownerUserId={professional.userId} />
      </section>
    </div>
  );
}
