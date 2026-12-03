import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

const DIVISIONS = {
  engineering: {
    title: "Engineering, Architecture & Consultancy",
    summary:
      "Technical planning and professional coordination, from feasibility and design through engineering review and inspection.",
    capabilities: [
      "Structural and civil engineering coordination",
      "Architectural planning and design coordination",
      "Feasibility studies, inspections and technical advice",
    ],
    category: "services",
    status: "Professional service listings are not yet available in the live directory.",
  },
  construction: {
    title: "Construction & Project Management",
    summary:
      "Project planning, coordination and delivery support for clients and qualified construction professionals.",
    capabilities: [
      "Project planning and scheduling",
      "Contractor coordination and selection support",
      "Site supervision and handover coordination",
    ],
    category: "services",
    status: "Professional service listings are not yet available in the live directory.",
  },
  supply: {
    title: "BuildCore Supply",
    summary:
      "A connected supply network for construction materials, equipment and procurement support.",
    capabilities: [
      "Building materials and aggregates",
      "Plumbing and electrical supplies",
      "Tools, equipment and personal protective equipment",
    ],
    category: "suppliers",
    status: "Supplier listings are not yet available in the live directory.",
  },
  properties: {
    title: "BuildCore Properties",
    summary:
      "Property services designed to connect owners, clients and qualified property professionals.",
    capabilities: [
      "Residential and commercial property",
      "Sales and rentals",
      "Property management and marketing",
    ],
    category: "properties",
    status: "Property listings are not yet available in the live directory.",
  },
  legal: {
    title: "Legal & Contract Consultancy",
    summary:
      "Support for construction and property agreements, claims and due diligence through appropriately qualified advocates.",
    capabilities: [
      "Construction contract drafting and review",
      "Claims and dispute coordination",
      "Property and project due diligence",
    ],
    category: "services",
    status: "Professional service listings are not yet available in the live directory.",
  },
  digital: {
    title: "BuildCore Digital Solutions",
    summary:
      "Digital products and business systems for organisations working across the built environment and beyond.",
    capabilities: [
      "Websites and application development",
      "Business process automation",
      "Hosting, search optimisation and digital support",
    ],
    category: "services",
    status: "Professional service listings are not yet available in the live directory.",
  },
  academy: {
    title: "BuildCore Academy",
    summary:
      "Practical learning for technical workflows and careers across the built environment.",
    capabilities: [
      "CAD and BIM learning pathways",
      "Drawing interpretation and documentation",
      "Quantity preparation and construction coordination",
    ],
    category: "courses",
    status: "Course listings are not yet available in the live directory.",
  },
  engiconnect: {
    title: "EngiConnect",
    summary:
      "A professional network intended to help clients discover appropriately qualified engineers, architects and built-environment specialists.",
    capabilities: [
      "Professional profiles and areas of expertise",
      "Credential verification information",
      "A clear path from discovery to a service enquiry",
    ],
    category: "professionals",
    status: "Public professional discovery is being connected to the live directory.",
  },
} as const;

type DivisionSlug = keyof typeof DIVISIONS;

interface DivisionPageProps {
  params: Promise<{ division: string }>;
}

export async function generateStaticParams() {
  return Object.keys(DIVISIONS).map((division) => ({ division }));
}

export async function generateMetadata({
  params,
}: DivisionPageProps): Promise<Metadata> {
  const { division } = await params;
  const content = getDivision(division);
  return content
    ? {
        title: `${content.title} | BuildCore Solutions`,
        description: content.summary,
      }
    : { title: "Division not found | BuildCore Solutions" };
}

export default async function DivisionPage({ params }: DivisionPageProps) {
  const { division } = await params;
  const content = getDivision(division);
  if (!content) notFound();

  const searchHref = `/search?category=${encodeURIComponent(content.category)}`;

  return (
    <div className="min-h-[65vh] bg-white text-black">
      <section className="border-b border-[#E4E7EC] bg-grey-light px-4 py-16 sm:px-6 lg:py-24">
        <div className="mx-auto max-w-5xl">
          <Link
            href="/#divisions"
            className="text-sm font-medium text-blue hover:underline"
          >
            All divisions
          </Link>
          <p className="mt-8 text-xs font-semibold uppercase tracking-[0.1em] text-grey-medium">
            BuildCore Solutions · Division
          </p>
          <h1 className="mt-3 max-w-4xl text-3xl font-semibold leading-tight tracking-tight sm:text-5xl">
            {content.title}
          </h1>
          <p className="mt-5 max-w-3xl text-base leading-relaxed text-grey-medium sm:text-lg">
            {content.summary}
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link
              href={searchHref}
              className="inline-flex min-h-11 items-center justify-center rounded-sm bg-blue px-5 text-sm font-medium text-white hover:bg-[#0557DB] hover:no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue focus-visible:ring-offset-2"
            >
              Explore directory
            </Link>
            <Link
              href="/contact"
              className="inline-flex min-h-11 items-center justify-center rounded-sm border border-[#C9CDD3] bg-white px-5 text-sm font-medium text-black hover:bg-grey-light hover:no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue"
            >
              Contact BuildCore
            </Link>
          </div>
        </div>
      </section>

      <section className="px-4 py-14 sm:px-6 lg:py-20">
        <div className="mx-auto grid max-w-5xl gap-10 md:grid-cols-[minmax(0,1fr)_18rem]">
          <div>
            <h2 className="text-2xl font-semibold">How this division helps</h2>
            <p className="mt-3 max-w-2xl leading-relaxed text-grey-medium">
              BuildCore connects specialist capabilities so clients can find
              the right next step while professionals and businesses can
              participate in one coordinated ecosystem.
            </p>
            <ul className="mt-7 space-y-3">
              {content.capabilities.map((capability) => (
                <li key={capability} className="flex gap-3 text-sm leading-relaxed">
                  <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-blue" aria-hidden="true" />
                  <span>{capability}</span>
                </li>
              ))}
            </ul>
          </div>
          <aside className="h-fit rounded-md border border-[#E4E7EC] bg-grey-light p-5">
            <h2 className="text-base font-semibold">Directory status</h2>
            <p className="mt-2 text-sm leading-relaxed text-grey-medium">
              {content.status}
            </p>
            <Link
              href="/register"
              className="mt-4 inline-block text-sm font-medium text-blue hover:underline"
            >
              Create an account
            </Link>
          </aside>
        </div>
      </section>
    </div>
  );
}

function getDivision(division: string) {
  return isDivisionSlug(division) ? DIVISIONS[division] : null;
}

function isDivisionSlug(division: string): division is DivisionSlug {
  return Object.hasOwn(DIVISIONS, division);
}
