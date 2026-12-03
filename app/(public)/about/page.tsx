import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "About BuildCore Solutions",
  description:
    "Learn about BuildCore Solutions, a connected professional-services ecosystem originating in Kenya.",
};

const JOURNEY = [
  {
    title: "Discover",
    description:
      "Explore professional expertise and services across the BuildCore ecosystem.",
  },
  {
    title: "Connect",
    description:
      "Bring clients, qualified professionals and businesses into a clearer conversation.",
  },
  {
    title: "Solve",
    description:
      "Coordinate practical next steps around real project and service needs.",
  },
  {
    title: "Grow",
    description:
      "Create opportunities for people and organisations to build capability and lasting partnerships.",
  },
] as const;

export default function AboutPage() {
  return (
    <div className="bg-white text-black">
      <section className="border-b border-[#E4E7EC] bg-grey-light px-4 py-16 sm:px-6 lg:py-24">
        <div className="mx-auto max-w-5xl">
          <p className="text-xs font-semibold uppercase tracking-[0.1em] text-grey-medium">
            About BuildCore
          </p>
          <h1 className="mt-3 max-w-4xl text-3xl font-semibold leading-tight tracking-tight sm:text-5xl">
            One connected ecosystem for expertise, services and possibility.
          </h1>
          <p className="mt-6 max-w-3xl text-base leading-relaxed text-grey-medium sm:text-lg">
            BUILDCORE SOLUTIONS is a digital ecosystem originating in Kenya,
            designed to connect customers, professionals, suppliers, property
            specialists, learners and businesses across related industries.
          </p>
          <p className="mt-4 text-sm font-medium text-black">
            Your Vision. Our Expertise. One Solution.
          </p>
        </div>
      </section>

      <section id="vision" className="px-4 py-14 sm:px-6 lg:py-20">
        <div className="mx-auto grid max-w-5xl gap-10 md:grid-cols-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.1em] text-grey-medium">
              Our vision
            </p>
            <h2 className="mt-3 text-2xl font-semibold leading-tight">
              Connecting Expertise. Building Possibilities.
            </h2>
          </div>
          <p className="leading-relaxed text-grey-medium">
            BuildCore brings multiple specialist divisions into one connected
            experience. It is being developed to make it easier to find
            appropriate expertise and coordinate a next step, while respecting
            professional standards, privacy and verified information.
          </p>
        </div>
      </section>

      <section className="border-y border-[#E4E7EC] bg-grey-light px-4 py-14 sm:px-6 lg:py-20">
        <div className="mx-auto max-w-5xl">
          <h2 className="text-2xl font-semibold">Discover. Connect. Solve. Grow.</h2>
          <ol className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {JOURNEY.map((step, index) => (
              <li key={step.title} className="rounded-md border border-[#E4E7EC] bg-white p-5">
                <span className="text-xs font-semibold text-blue">
                  0{index + 1}
                </span>
                <h3 className="mt-3 text-base font-semibold">{step.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-grey-medium">
                  {step.description}
                </p>
              </li>
            ))}
          </ol>
          <div className="mt-8">
            <Link
              href="/#divisions"
              className="text-sm font-medium text-blue hover:underline"
            >
              Explore the eight divisions
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
