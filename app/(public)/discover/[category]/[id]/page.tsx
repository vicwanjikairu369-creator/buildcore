import { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, ServerCrash, ShieldAlert, MapPin, Tag, CheckCircle2, Building2 } from "lucide-react";

import { 
  DISCOVERY_CATEGORIES, 
  DISCOVERY_CATEGORY_LABELS, 
  type DiscoveryCategory,
  type DiscoveryItem
} from "@/features/discovery/types";
import {
  discover,
  discoverProfessionalById,
} from "@/features/discovery/discovery-service";
import type { DiscoveryExecutionContext } from "@/features/discovery/data-access-types";
import { Button } from "@/components/ui/Button";
import { SaveListingButton } from "@/components/discovery/SaveListingButton";

// =============================================================================
// PAGE CONFIGURATION
// =============================================================================

export const dynamic = "force-dynamic";

interface DetailPageProps {
  params: Promise<{
    category: string;
    id: string;
  }>;
}

// Generate dynamic metadata based on the ID (in a real app, you'd fetch the title here)
export async function generateMetadata({ params }: DetailPageProps): Promise<Metadata> {
  const resolvedParams = await params;
  return {
    title: `Details | BuildCore`,
    description: `View details for this ${resolvedParams.category.replace("-", " ")} on BuildCore.`,
  };
}

// =============================================================================
// MAIN COMPONENT
// =============================================================================

export default async function DiscoveryDetailPage({ params }: DetailPageProps) {
  const resolvedParams = await params;
  const { category, id } = resolvedParams;

  // 1. Validate Category
  if (!isValidCategory(category)) {
    notFound();
  }

  // 2. Validate ID format (Basic UUID check - adjust if your IDs are slugs)
  if (!id || id.length < 5) {
    notFound();
  }
  if (category === "services") {
    redirect(`/services/${encodeURIComponent(id)}`);
  }

  const context: DiscoveryExecutionContext = { visibility: "public" };
  let record: DiscoveryItem | undefined;

  if (category === "professionals") {
    const result = await discoverProfessionalById(id, context);
    if (result.data.kind === "error") {
      return <RecordErrorState message={result.data.message} />;
    }
    if (result.data.kind === "success") {
      record = result.data.items[0];
    }
  } else {
    const result = await discover(
      {
        category,
        filters: {},
        pagination: { limit: 50 },
      },
      context
    );
    if (!result.ok) {
      if (result.kind === "unavailable") {
        return (
          <RecordUnavailableState
            category={category}
            id={id}
            message={result.message}
          />
        );
      }
      return <RecordErrorState message={result.message} />;
    }
    if (result.result.kind === "success") {
      record = result.result.items.find((item) => item.id === id);
    }
  }

  if (!record) {
    // If the repository is implemented but the record isn't found (or isn't public)
    return <RecordNotFoundState category={category} />;
  }

  // 6. Render the record
  return (
    <div className="min-h-screen bg-[#FFFFFF] text-[#171717] pb-24">
      <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 mt-8">
        
        {/* Breadcrumbs / Back Navigation */}
        <nav className="mb-6 flex items-center text-sm text-[#65676B]">
          <Link 
            href={`/search?category=${category}`} 
            className="flex items-center hover:text-[#171717] transition-colors"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to {DISCOVERY_CATEGORY_LABELS[category]}
          </Link>
        </nav>

        {/* Header Area */}
        <header className="mb-8">
          <div className="flex flex-wrap items-center gap-3 mb-4">
            <span className="bg-[#F2F4F7] text-[#65676B] text-xs font-medium px-2.5 py-1 rounded-sm uppercase tracking-wide">
              {DISCOVERY_CATEGORY_LABELS[category]}
            </span>
            {record.category === "professionals" && record.verified === true && (
              <span className="flex items-center text-[#16A36A] text-xs font-medium bg-[#16A36A]/10 px-2.5 py-1 rounded-sm">
                <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
                Verified
              </span>
            )}
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#171717] mb-4">
            {record.title || "Untitled Record"}
          </h1>
        </header>

        {/* Main Content Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-10">
          
          {/* Left Column: Details */}
          <div className="lg:col-span-2 space-y-8">
            
            {/* Primary Image */}
            {record.imageUrl ? (
              <div className="aspect-video w-full bg-[#F2F4F7] rounded-md overflow-hidden border border-[#E4E6EB]">
                <img
                  src={record.imageUrl}
                  alt={record.title}
                  className="object-cover w-full h-full"
                />
              </div>
            ) : (
               <div className="aspect-video w-full bg-[#F2F4F7] rounded-md flex items-center justify-center border border-[#E4E6EB]">
                  <Building2 className="w-12 h-12 text-[#65676B] opacity-40" />
               </div>
            )}

            {/* Description */}
            <section>
              <h2 className="text-xl font-semibold mb-4 border-b border-[#E4E6EB] pb-2">About</h2>
              <div className="prose prose-sm sm:prose-base text-[#65676B] max-w-none whitespace-pre-wrap">
                {record.description || "No detailed description available."}
              </div>
            </section>

            {/* Category-Specific Attributes */}
            <section>
              <h2 className="text-xl font-semibold mb-4 border-b border-[#E4E6EB] pb-2">Details</h2>
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <DetailItem label="Category" value={DISCOVERY_CATEGORY_LABELS[category]} icon={<Tag />} />
                {extractLocation(record) && (
                  <DetailItem label="Location" value={extractLocation(record)!} icon={<MapPin />} />
                )}
                {extractCompanyName(record) && (
                  <DetailItem label="Provided by" value={extractCompanyName(record)!} icon={<Building2 />} />
                )}
                {extractPrice(record) && (
                  <DetailItem label="Price" value={extractPrice(record)!} icon={<Tag />} />
                )}
              </dl>
            </section>
          </div>

          {/* Right Column: Actions / Contact */}
          <aside className="lg:col-span-1">
            <div className="bg-[#F2F4F7] p-6 rounded-md border border-[#E4E6EB] sticky top-24">
              <h3 className="font-semibold text-[#171717] mb-2">Interested?</h3>
              <p className="text-sm text-[#65676B] mb-6">
                Contact the provider or learn more about this listing.
              </p>
              
              <SaveListingButton category={category} listingId={record.id} />
              <div className="mt-3" />
              <Button 
                disabled 
                className="w-full mb-3 opacity-50 cursor-not-allowed"
                title="Messaging system coming soon"
              >
                Send Enquiry
              </Button>
              <Button 
                variant="outline" 
                disabled
                className="w-full opacity-50 cursor-not-allowed"
                title="Booking system coming soon"
              >
                Book / Schedule
              </Button>
              
              <div className="mt-6 pt-6 border-t border-[#E4E6EB] text-xs text-[#65676B]">
                <p>Record ID: {record.id}</p>
                <p className="mt-1">Listed on BuildCore Solutions</p>
              </div>
            </div>
          </aside>

        </div>
      </main>
    </div>
  );
}

// =============================================================================
// SUB-COMPONENTS & STATES
// =============================================================================

function DetailItem({ label, value, icon }: { label: string; value: string; icon: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3 bg-[#FFFFFF] p-3 rounded-sm border border-[#E4E6EB]">
      <div className="text-[#65676B] mt-0.5 w-5 h-5 flex-shrink-0 [&>svg]:w-5 [&>svg]:h-5">
        {icon}
      </div>
      <div>
        <dt className="text-xs font-medium text-[#65676B] mb-0.5">{label}</dt>
        <dd className="text-sm font-medium text-[#171717]">{value}</dd>
      </div>
    </div>
  );
}

function RecordUnavailableState({ category, id, message }: { category: DiscoveryCategory; id: string; message: string }) {
  return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center px-4 text-center">
      <ServerCrash className="h-12 w-12 text-[#E6A23C] mb-4" />
      <h1 className="text-2xl font-semibold mb-2">Record data unavailable</h1>
      <p className="text-[#65676B] max-w-md mb-8">{message}</p>
      <p className="text-xs text-[#65676B] mb-8">ID: {id}</p>
      <Link
        href={`/search?category=${category}`}
        className="inline-flex h-10 items-center justify-center rounded-[4px] bg-blue px-4 text-[14px] font-medium text-white hover:bg-[#0557DB] hover:no-underline"
      >
        Back to Search
      </Link>
    </div>
  );
}

function RecordNotFoundState({ category }: { category: DiscoveryCategory }) {
  return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center px-4 text-center">
      <ShieldAlert className="h-12 w-12 text-[#65676B] mb-4" />
      <h1 className="text-2xl font-semibold mb-2">Record not found</h1>
      <p className="text-[#65676B] max-w-md mb-8">
        This {DISCOVERY_CATEGORY_LABELS[category].toLowerCase()} may have been removed, or you may not have permission to view it.
      </p>
      <Link
        href={`/search?category=${category}`}
        className="inline-flex h-10 items-center justify-center rounded-[4px] bg-blue px-4 text-[14px] font-medium text-white hover:bg-[#0557DB] hover:no-underline"
      >
        Back to Search
      </Link>
    </div>
  );
}

function RecordErrorState({ message }: { message: string }) {
  return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center px-4 text-center">
      <ShieldAlert className="h-12 w-12 text-red-500 mb-4" />
      <h1 className="text-2xl font-semibold mb-2">Error loading record</h1>
      <p className="text-[#65676B] max-w-md mb-8">{message}</p>
      <Link
        href="/search"
        className="inline-flex h-10 items-center justify-center rounded-[4px] bg-blue px-4 text-[14px] font-medium text-white hover:bg-[#0557DB] hover:no-underline"
      >
        Return to Search
      </Link>
    </div>
  );
}

// =============================================================================
// UTILITIES
// =============================================================================

function isValidCategory(cat: string): cat is DiscoveryCategory {
  return (DISCOVERY_CATEGORIES as readonly string[]).includes(cat);
}

// Reused from DiscoveryResultCard logic
function extractLocation(item: DiscoveryItem): string | null {
  const loc = item.location;
  if (!loc) return null;
  return loc.city ?? loc.country ?? null;
}

function extractCompanyName(item: DiscoveryItem): string | null {
  if (item.category === "suppliers") return item.companyName;
  return null;
}

function extractPrice(item: DiscoveryItem): string | null {
  if (item.category === "properties") {
    if (item.price == null || item.priceCurrency == null) return null;
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: item.priceCurrency,
      maximumFractionDigits: 0,
    }).format(item.price);
  }
  if (item.category === "courses" && item.price != null) {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: item.priceCurrency ?? "USD",
      maximumFractionDigits: 0,
    }).format(item.price);
  }
  return null;
}