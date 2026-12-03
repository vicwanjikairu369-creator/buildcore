import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ServiceEnquiryForm } from "@/components/professionals/ServiceEnquiryForm";
import {
  getServiceOffering,
} from "@/features/professionals/service-offering-service";
import type {
  PublicServiceOffering,
  ServicePricing,
} from "@/features/professionals/service-offering-types";
import { acceptsEnquiries } from "@/features/professionals/service-offering-types";

export const dynamic = "force-dynamic";

interface ServiceOfferingPageProps {
  params: Promise<{ offeringId: string }>;
}

export async function generateMetadata({
  params,
}: ServiceOfferingPageProps): Promise<Metadata> {
  const { offeringId } = await params;
  const result = await getServiceOffering(offeringId);
  return {
    title:
      result.ok && result.data.publicationStatus !== "draft"
        ? `${result.data.title} | BuildCore`
        : "Service offering | BuildCore",
  };
}

export default async function ServiceOfferingPage({
  params,
}: ServiceOfferingPageProps) {
  const { offeringId } = await params;
  const result = await getServiceOffering(offeringId);

  if (!result.ok) {
    if (result.code === "not-found") notFound();
    return (
      <main className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
        <div role="alert" className="rounded-md border border-[#E4E7EC] bg-white p-6">
          <h1 className="text-xl font-semibold text-[#171717]">
            Service temporarily unavailable
          </h1>
          <p className="mt-2 text-sm text-[#65676B]">{result.message}</p>
        </div>
      </main>
    );
  }

  const offering = result.data;
  if (offering.publicationStatus && offering.publicationStatus !== "published") {
    return (
      <main className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
        <div className="rounded-md border border-[#E4E7EC] bg-white p-6">
          <h1 className="text-xl font-semibold text-[#171717]">
            This offering is not public
          </h1>
          <p className="mt-2 text-sm text-[#65676B]">
            Only published offerings can be viewed or enquired about here.
          </p>
          <Link
            href="/dashboard"
            className="mt-4 inline-flex text-sm font-medium text-[#0866FF] hover:underline"
          >
            Return to your dashboard
          </Link>
        </div>
      </main>
    );
  }

  const publicOffering = offering;
  const canEnquire = acceptsEnquiries(publicOffering);

  return (
    <main className="min-h-[65vh] bg-[#F2F4F7] px-4 py-10 sm:px-6 lg:py-14">
      <div className="mx-auto grid max-w-6xl gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <article className="rounded-md border border-[#E4E7EC] bg-white p-6 sm:p-8">
          <Link
            href={`/discover/professionals/${encodeURIComponent(publicOffering.professionalUserId)}`}
            className="text-sm font-medium text-[#0866FF] hover:underline"
          >
            {publicOffering.professionalDisplayName}
          </Link>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight text-[#171717]">
            {publicOffering.title}
          </h1>
          <p className="mt-3 text-sm text-[#65676B]">
            {publicOffering.category.replaceAll("-", " ")} ·{" "}
            {publicOffering.deliveryMethod}
          </p>
          <div className="mt-7 whitespace-pre-wrap text-sm leading-7 text-[#45484D]">
            {publicOffering.description}
          </div>

          <section className="mt-8 border-t border-[#E4E7EC] pt-6">
            <h2 className="text-lg font-semibold text-[#171717]">
              Service details
            </h2>
            <dl className="mt-4 grid gap-4 sm:grid-cols-2">
              <Detail label="Availability" value={availabilityLabel(publicOffering.availability)} />
              <Detail label="Pricing" value={pricingLabel(publicOffering.pricing)} />
              <Detail
                label="Service coverage"
                value={
                  publicOffering.serviceAreas.length
                    ? publicOffering.serviceAreas
                        .map((area) =>
                          [area.country, ...(area.regions ?? [])].join(", ")
                        )
                        .join("; ")
                    : "Not specified"
                }
              />
            </dl>
            <p className="mt-4 text-xs leading-5 text-[#65676B]">
              Pricing is indicative only and is not a formal quotation.
            </p>
          </section>
        </article>

        <aside className="h-fit rounded-md border border-[#E4E7EC] bg-white p-5 sm:p-6">
          <h2 className="text-lg font-semibold text-[#171717]">
            Interested in this service?
          </h2>
          <p className="mt-2 text-sm leading-6 text-[#65676B]">
            Send a private enquiry to the professional. Your contact details
            are not shown in public discovery.
          </p>
          {canEnquire ? (
            <Link
              href="#send-enquiry"
              className="mt-5 inline-flex min-h-11 w-full items-center justify-center rounded-sm bg-[#0866FF] px-4 text-sm font-medium text-white hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0866FF] focus-visible:ring-offset-2"
            >
              Send an enquiry
            </Link>
          ) : (
            <p className="mt-5 rounded-sm border border-[#E6A23C]/40 bg-[#E6A23C]/10 p-3 text-sm text-[#171717]">
              This professional is not currently accepting enquiries for this
              service.
            </p>
          )}
        </aside>
      </div>
      {canEnquire && (
        <section
          id="send-enquiry"
          className="mx-auto mt-8 max-w-6xl scroll-mt-8 rounded-md border border-[#E4E7EC] bg-white p-5 sm:p-8"
          aria-label="Send a service enquiry"
        >
          <ServiceEnquiryForm
            offeringId={publicOffering.id}
            offeringTitle={publicOffering.title}
            professionalDisplayName={publicOffering.professionalDisplayName}
          />
        </section>
      )}
    </main>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs font-medium uppercase tracking-wide text-[#65676B]">
        {label}
      </dt>
      <dd className="mt-1 text-sm text-[#171717]">{value}</dd>
    </div>
  );
}

function availabilityLabel(value: PublicServiceOffering["availability"]): string {
  switch (value) {
    case "accepting-work":
      return "Accepting work";
    case "limited-availability":
      return "Limited availability";
    case "paused":
      return "Paused";
    case "not-accepting":
      return "Not accepting";
  }
}

function pricingLabel(pricing: ServicePricing): string {
  switch (pricing.model) {
    case "fixed":
      return `${pricing.currency} ${pricing.amount.toLocaleString()}${pricing.unit ? ` ${pricing.unit}` : ""}`;
    case "hourly":
      return `${pricing.currency} ${pricing.amountPerHour.toLocaleString()} per hour`;
    case "consultation":
      return `${pricing.currency} ${pricing.amount.toLocaleString()} per consultation`;
    case "quotation-required":
      return pricing.minBudgetHint
        ? `Quotation required; from ${pricing.minBudgetHint.currency} ${pricing.minBudgetHint.amount.toLocaleString()}`
        : "Quotation required";
    case "free":
      return "Free";
    case "not-published":
      return "Not published";
  }
}
