import { requireRole } from "@/lib/auth/guard";
import { PageHeader } from "@/components/ui/PageHeader";
import { ProfessionalServiceEnquiriesSection } from "@/components/professionals/ProfessionalServiceEnquirySection";

export const dynamic = "force-dynamic";

export default async function ProfessionalEnquiriesPage() {
  await requireRole("professional");

  return (
    <div>
      <PageHeader
        eyebrow="Professional workspace"
        title="Enquiries"
        description="Review customer enquiries assigned to your professional account."
        breadcrumbs={[
          { label: "Professional", href: "/professional" },
          { label: "Enquiries", isCurrent: true },
        ]}
      />
      <section className="mt-6">
        <ProfessionalServiceEnquiriesSection showHeading={false} />
      </section>
    </div>
  );
}
