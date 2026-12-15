import Link from "next/link";
import { redirect } from "next/navigation";
import { requireAuth, AuthServiceError, EmailVerificationRequiredError, MissingProfileError, RestrictedAccountError, UnauthenticatedError } from "@/lib/auth/guard";
import { WorkspaceRecovery } from "@/components/auth/WorkspaceRecovery";

export const dynamic = "force-dynamic";

export default async function CustomerOnboardingPage() {
  try {
    await requireAuth();
  } catch (error) {
    if (error instanceof UnauthenticatedError) redirect("/login?next=%2Fonboarding%2Fcustomer");
    if (error instanceof EmailVerificationRequiredError) redirect("/verify-email");
    if (error instanceof RestrictedAccountError) redirect("/account/restricted");
    if (error instanceof MissingProfileError) redirect("/account/recovery");
    if (error instanceof AuthServiceError) {
      return <WorkspaceRecovery title="Account setup unavailable" message="We could not load your account details. Contact support if this continues." />;
    }
    throw error;
  }

  return (
    <main className="min-h-[65vh] bg-[#F2F4F7] px-4 py-12">
      <section className="mx-auto max-w-2xl border border-[#E4E7EC] bg-white p-6 sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#65676B]">Account onboarding</p>
        <h1 className="mt-2 text-2xl font-semibold text-[#171717]">Complete your customer profile</h1>
        <p className="mt-3 text-sm leading-6 text-[#65676B]">
          Complete your profile details before continuing to your customer workspace.
        </p>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <Link href="/settings/profile" className="inline-flex h-11 items-center justify-center rounded-sm bg-[#0866FF] px-5 text-sm font-medium text-white">
            Complete profile
          </Link>
          <Link href="/search" className="inline-flex h-11 items-center justify-center rounded-sm border border-[#C9CDD3] px-5 text-sm font-medium text-[#171717]">
            Browse services
          </Link>
        </div>
      </section>
    </main>
  );
}
