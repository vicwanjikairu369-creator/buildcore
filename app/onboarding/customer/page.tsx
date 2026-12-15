import Link from "next/link";
import { requireAuth } from "@/lib/auth/guard";

export const dynamic = "force-dynamic";

export default async function CustomerOnboardingPage() {
  await requireAuth();

  return (
    <main className="min-h-[65vh] bg-[#F2F4F7] px-4 py-12">
      <section className="mx-auto max-w-2xl border border-[#E4E7EC] bg-white p-6 sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#65676B]">Account onboarding</p>
        <h1 className="mt-2 text-2xl font-semibold text-[#171717]">Complete your customer profile</h1>
        <p className="mt-3 text-sm leading-6 text-[#65676B]">
          Your account is authenticated, but customer access has not yet been provisioned. Complete the profile setup below before continuing.
        </p>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <Link href="/settings/profile" className="inline-flex h-11 items-center justify-center rounded-sm bg-[#0866FF] px-5 text-sm font-medium text-white">
            Complete profile
          </Link>
          <Link href="/search" className="inline-flex h-11 items-center justify-center rounded-sm border border-[#C9CDD3] px-5 text-sm font-medium text-[#171717]">
            Browse services
          </Link>
        </div>
        <p className="mt-5 text-xs leading-5 text-[#946200]">
          Customer role provisioning is server-controlled and is not enabled by this page.
        </p>
      </section>
    </main>
  );
}
