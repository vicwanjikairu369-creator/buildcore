import Link from "next/link";
import { requireAuth } from "@/lib/auth/guard";

export const dynamic = "force-dynamic";

export default async function ProfessionalOnboardingPage() {
  await requireAuth();

  return (
    <main className="min-h-[65vh] bg-[#F2F4F7] px-4 py-12">
      <section className="mx-auto max-w-2xl rounded-[6px] border border-[#E4E7EC] bg-white p-6 sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#65676B]">
          Professional onboarding
        </p>
        <h1 className="mt-2 text-2xl font-semibold text-[#171717]">
          Tell us how you provide expertise
        </h1>
        <p className="mt-3 text-sm leading-6 text-[#65676B]">
          Registration does not grant professional approval or verified status.
          Complete your profile, submit credentials, and wait for authorised review.
        </p>

        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          <Link href="/settings/profile" className="rounded-[6px] border border-[#E4E7EC] p-4 text-sm font-medium text-[#171717] hover:border-[#0866FF]">
            Complete professional profile
          </Link>
          <Link href="/professional/credentials" className="rounded-[6px] border border-[#E4E7EC] p-4 text-sm font-medium text-[#171717] hover:border-[#0866FF]">
            Submit credentials
          </Link>
          <Link href="/professional/portfolio" className="rounded-[6px] border border-[#E4E7EC] p-4 text-sm font-medium text-[#171717] hover:border-[#0866FF]">
            Add portfolio work
          </Link>
          <Link href="/professional" className="rounded-[6px] border border-[#E4E7EC] p-4 text-sm font-medium text-[#171717] hover:border-[#0866FF]">
            View professional workspace
          </Link>
        </div>

        <p className="mt-6 text-xs leading-5 text-[#946200]">
          Professional role and verification status must be granted through a trusted server-side review workflow.
        </p>
      </section>
    </main>
  );
}
