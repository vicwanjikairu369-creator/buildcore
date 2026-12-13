import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Terms of Service",
  description: "BuildCore Solutions terms of service.",
};

export default function TermsPage() {
  return (
    <div className="min-h-[60vh] px-4 py-16 sm:px-6">
      <article className="mx-auto max-w-3xl">
        <p className="text-xs font-semibold uppercase tracking-[0.1em] text-grey-medium">
          BuildCore Solutions
        </p>
        <h1 className="mt-3 text-3xl font-semibold">Terms of Service</h1>
        <p className="mt-5 text-sm leading-7 text-grey-medium">
          These terms establish the conditions for using BuildCore Services.
          Final published terms will define account eligibility, acceptable use,
          professional-services responsibilities, payments, disputes, and
          acceptable communication practices.
        </p>
        <p className="mt-4 text-sm leading-7 text-grey-medium">
          This page is currently a public placeholder and does not create a
          contractual agreement. Operational use is governed by the currently
          displayed application experience and applicable law.
        </p>
      </article>
    </div>
  );
}
