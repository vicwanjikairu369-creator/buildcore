import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "BuildCore Stories",
  description:
    "Verified project showcases, expert insights and demonstrations from BuildCore Solutions.",
};

export default function StoriesPage() {
  return (
    <div className="min-h-[65vh] bg-white px-4 py-16 text-black sm:px-6 lg:py-24">
      <div className="mx-auto max-w-4xl">
        <p className="text-xs font-semibold uppercase tracking-[0.1em] text-grey-medium">
          BuildCore Stories
        </p>
        <h1 className="mt-3 text-3xl font-semibold leading-tight tracking-tight sm:text-5xl">
          Insights and work worth sharing.
        </h1>
        <p className="mt-5 max-w-2xl leading-relaxed text-grey-medium">
          No stories have been published yet. Future project showcases,
          professional insights and demonstrations will be shared here after
          their details are verified.
        </p>
        <Link
          href="/#divisions"
          className="mt-8 inline-flex min-h-11 items-center justify-center rounded-sm bg-blue px-5 text-sm font-medium text-white hover:bg-[#0557DB] hover:no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue focus-visible:ring-offset-2"
        >
          Explore BuildCore divisions
        </Link>
      </div>
    </div>
  );
}
