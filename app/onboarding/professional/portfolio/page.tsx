import { redirect } from "next/navigation";
import {
  AuthServiceError,
  EmailVerificationRequiredError,
  MissingProfileError,
  RestrictedAccountError,
  UnauthenticatedError,
  requireAuth,
} from "@/lib/auth/guard";
import { WorkspaceRecovery } from "@/components/auth/WorkspaceRecovery";
import { PageHeader } from "@/components/ui/PageHeader";
import { PortfolioList } from "@/components/professionals/PortfolioList";

export const dynamic = "force-dynamic";

export default async function ApplicantPortfolioPage() {
  let applicant;
  try {
    applicant = await requireAuth();
  } catch (error) {
    if (error instanceof UnauthenticatedError) redirect("/login?next=%2Fonboarding%2Fprofessional%2Fportfolio");
    if (error instanceof EmailVerificationRequiredError) redirect("/verify-email");
    if (error instanceof RestrictedAccountError) redirect("/account/restricted");
    if (error instanceof MissingProfileError) redirect("/account/recovery");
    if (error instanceof AuthServiceError) {
      return <WorkspaceRecovery title="Portfolio unavailable" message="We could not load your account details. Contact support if this continues." />;
    }
    throw error;
  }

  if (!applicant.roles.includes("professional") && applicant.accountPurpose !== "professional") {
    redirect("/onboarding/customer");
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <PageHeader
        eyebrow="Professional application"
        title="Portfolio"
        description="Add work samples for review. Portfolio submissions do not grant professional approval."
        breadcrumbs={[
          { label: "Professional onboarding", href: "/onboarding/professional" },
          { label: "Portfolio", isCurrent: true },
        ]}
      />
      <section className="mt-6">
        <PortfolioList userId={applicant.userId} ownerUserId={applicant.userId} />
      </section>
    </div>
  );
}
