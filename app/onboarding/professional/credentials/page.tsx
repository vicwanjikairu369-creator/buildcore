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
import { CredentialList } from "@/components/professionals/CredentialList";

export const dynamic = "force-dynamic";

export default async function ApplicantCredentialsPage() {
  let applicant;
  try {
    applicant = await requireAuth();
  } catch (error) {
    if (error instanceof UnauthenticatedError) redirect("/login?next=%2Fonboarding%2Fprofessional%2Fcredentials");
    if (error instanceof EmailVerificationRequiredError) redirect("/verify-email");
    if (error instanceof RestrictedAccountError) redirect("/account/restricted");
    if (error instanceof MissingProfileError) redirect("/account/recovery");
    if (error instanceof AuthServiceError) {
      return <WorkspaceRecovery title="Credentials unavailable" message="We could not load your account details. Contact support if this continues." />;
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
        title="Credentials"
        description="Submit qualifications for review. Submission does not grant professional approval."
        breadcrumbs={[
          { label: "Professional onboarding", href: "/onboarding/professional" },
          { label: "Credentials", isCurrent: true },
        ]}
      />
      <section className="mt-6">
        <CredentialList userId={applicant.userId} ownerUserId={applicant.userId} />
      </section>
    </div>
  );
}
