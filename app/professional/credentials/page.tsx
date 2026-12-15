import { requireRole } from "@/lib/auth/guard";
import { PageHeader } from "@/components/ui/PageHeader";
import { CredentialList } from "@/components/professionals/CredentialList";

export const dynamic = "force-dynamic";

export default async function ProfessionalCredentialsPage() {
  const professional = await requireRole("professional");

  return (
    <div>
      <PageHeader
        eyebrow="Professional workspace"
        title="Credentials"
        description="Submit qualifications and track verification status."
        breadcrumbs={[
          { label: "Professional", href: "/professional" },
          { label: "Credentials", isCurrent: true },
        ]}
      />
      <section className="mt-6">
        <CredentialList userId={professional.userId} ownerUserId={professional.userId} />
      </section>
    </div>
  );
}
