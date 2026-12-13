import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "BuildCore Solutions privacy policy.",
};

export default function PrivacyPage() {
  return (
    <div className="min-h-[60vh] px-4 py-16 sm:px-6">
      <article className="mx-auto max-w-3xl">
        <p className="text-xs font-semibold uppercase tracking-[0.1em] text-grey-medium">
          BuildCore Solutions
        </p>
        <h1 className="mt-3 text-3xl font-semibold">Privacy Policy</h1>
        <p className="mt-5 text-sm leading-7 text-grey-medium">
          BuildCore handles account and profile information submitted by users.
          A final privacy policy will document collection purposes, retention,
          processor relationships, user rights, and contact procedures.
        </p>
        <p className="mt-4 text-sm leading-7 text-grey-medium">
          Until that policy is published, do not submit sensitive information
          that is not required for an active BuildCore workflow. Account and
          profile details are protected by authentication and database policies.
        </p>
      </article>
    </div>
  );
}
