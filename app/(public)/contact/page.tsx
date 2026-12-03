import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Contact BuildCore Solutions",
  description:
    "Choose the right BuildCore entry point for professional services, directory access or account support.",
};

const ENTRY_POINTS = [
  {
    title: "Find a professional",
    description:
      "Browse the professional directory. Public listings are being connected to live discovery data.",
    href: "/search?category=professionals",
    action: "Open professional search",
  },
  {
    title: "Explore services",
    description:
      "Review service categories and offerings as the live directory becomes available.",
    href: "/search?category=services",
    action: "Open service search",
  },
  {
    title: "Account access",
    description:
      "Sign in or create an account to access the platform's supported account features.",
    href: "/login",
    action: "Sign in",
  },
] as const;

export default function ContactPage() {
  return (
    <div className="min-h-[65vh] bg-white px-4 py-16 text-black sm:px-6 lg:py-24">
      <div className="mx-auto max-w-5xl">
        <p className="text-xs font-semibold uppercase tracking-[0.1em] text-grey-medium">
          Contact and next steps
        </p>
        <h1 className="mt-3 text-3xl font-semibold leading-tight tracking-tight sm:text-5xl">
          How can BuildCore help?
        </h1>
        <p className="mt-5 max-w-3xl leading-relaxed text-grey-medium">
          Official email and phone details are still being confirmed. In the
          meantime, use the available platform entry points below. We do not
          accept a general enquiry submission until a verified contact workflow
          is available.
        </p>
        <ul className="mt-10 grid gap-4 md:grid-cols-3">
          {ENTRY_POINTS.map((point) => (
            <li
              key={point.title}
              className="flex flex-col rounded-md border border-[#E4E7EC] p-5"
            >
              <h2 className="text-lg font-semibold">{point.title}</h2>
              <p className="mt-3 flex-1 text-sm leading-relaxed text-grey-medium">
                {point.description}
              </p>
              <Link
                href={point.href}
                className="mt-5 inline-flex min-h-11 items-center justify-center rounded-sm border border-[#C9CDD3] px-4 text-sm font-medium text-black hover:bg-grey-light hover:no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue"
              >
                {point.action}
              </Link>
            </li>
          ))}
        </ul>
        <p className="mt-8 text-sm text-grey-medium">
          Looking for a specific capability?{" "}
          <Link href="/#divisions" className="font-medium text-blue hover:underline">
            View all eight divisions
          </Link>
          .
        </p>
      </div>
    </div>
  );
}
