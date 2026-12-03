import { MapPin, CheckCircle2, Tag, Briefcase, GraduationCap, Building2, Wrench } from "lucide-react";
import type { DiscoveryItem } from "@/features/discovery/types";
import { Button } from "@/components/ui/Button";

// =============================================================================
// TYPES
// =============================================================================

interface DiscoveryResultCardProps {
  item: DiscoveryItem;
}

// =============================================================================
// COMPONENT
// =============================================================================

export function DiscoveryResultCard({ item }: DiscoveryResultCardProps) {
  // The `item` is a discriminated union. We use the `category` field to
  // safely narrow down which specific fields are available.
  
  // Defensive extraction: We use optional chaining and fallbacks so the card 
  // NEVER crashes if a field is missing in the database response.
  const title = item.title || "Untitled Record";
  const description = item.description || "No description provided.";
  
  // Check for image (assuming a common 'imageUrl' field exists across categories)
  const imageUrl = item.imageUrl;
  
  // Check for location (may be a string or object depending on the category)
  const locationText = extractLocation(item);

  return (
    <article 
      className="flex flex-col bg-[#FFFFFF] border border-[#E4E6EB] rounded-md overflow-hidden transition-shadow hover:shadow-md"
      aria-labelledby={`result-title-${item.id}`}
    >
      {/* --- Image Section --- */}
      {/* Using standard img tag for now. If next/image is configured, replace this. */}
      {imageUrl ? (
        <div className="aspect-video w-full bg-[#F2F4F7] relative">
          <img
            src={imageUrl}
            alt={`${title} - ${item.category}`}
            className="object-cover w-full h-full"
            loading="lazy"
          />
        </div>
      ) : (
        <div className="aspect-video w-full bg-[#F2F4F7] flex items-center justify-center border-b border-[#E4E6EB]">
          {renderCategoryIcon(item.category)}
        </div>
      )}

      {/* --- Content Section --- */}
      <div className="flex flex-col flex-grow p-5">
        <div className="flex justify-between items-start gap-2 mb-2">
          <h3 
            id={`result-title-${item.id}`}
            className="text-lg font-semibold text-[#171717] line-clamp-2 leading-tight"
          >
            {title}
          </h3>
          
          {/* Verified Badge (only render if explicitly true) */}
          {item.category === "professionals" && item.verified === true && (
            <span className="flex items-center text-[#16A36A] text-xs font-medium bg-[#16A36A]/10 px-2 py-1 rounded-sm whitespace-nowrap" title="Verified">
              <CheckCircle2 className="w-3 h-3 mr-1" />
              Verified
            </span>
          )}
        </div>

        {/* Category & Location Meta */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-[#65676B] mb-3">
          <span className="flex items-center">
            <Tag className="w-4 h-4 mr-1" />
            <span className="capitalize">{item.category.replace("-", " ")}</span>
          </span>
          
          {locationText && (
            <span className="flex items-center">
              <MapPin className="w-4 h-4 mr-1" />
              {locationText}
            </span>
          )}
        </div>

        {/* Description */}
        <p className="text-sm text-[#65676B] line-clamp-3 mb-4 flex-grow">
          {description}
        </p>

        {/* Category-Specific Fields (Price, etc.) */}
        <div className="mb-4">
          {renderCategorySpecifics(item)}
        </div>

        {/* --- Footer / Action --- */}
        <div className="mt-auto pt-4 border-t border-[#E4E6EB] flex items-center justify-between">
          <span className="text-xs text-[#65676B]">
            ID: {item.id.substring(0, 8)}...
          </span>
          
          {/* 
            BLOCKER: Detail routes do not exist yet. 
            Do not link to a broken route. Render a disabled state.
          */}
          <Button 
            variant="outline" 
            size="sm" 
            disabled 
            title="Detail page coming soon"
            className="opacity-50 cursor-not-allowed"
          >
            View Details
          </Button>
        </div>
      </div>
    </article>
  );
}

// =============================================================================
// HELPERS
// =============================================================================

function renderCategoryIcon(category: DiscoveryItem["category"]) {
  const iconProps = { className: "w-10 h-10 text-[#65676B] opacity-40" };
  switch (category) {
    case "services": return <Wrench {...iconProps} />;
    case "professionals": return <Briefcase {...iconProps} />;
    case "suppliers": return <Building2 {...iconProps} />;
    case "properties": return <Building2 {...iconProps} />;
    case "projects": return <Building2 {...iconProps} />;
    case "courses": return <GraduationCap {...iconProps} />;
    case "digital-solutions": return <Wrench {...iconProps} />;
    default: return <Tag {...iconProps} />;
  }
}

function extractLocation(item: DiscoveryItem): string | null {
  if (!item.location) return null;
  return item.location.city ?? item.location.country ?? null;
}

function renderCategorySpecifics(item: DiscoveryItem) {
  // Extract potential category-specific fields.
  // We use type assertions here because the exact shape is defined in types.ts,
  // but we safely check for undefined.
  
  switch (item.category) {
    case "services":
      if (item.priceFrom != null) {
        return (
          <div className="text-sm font-medium text-[#171717]">
            {new Intl.NumberFormat("en-US", {
              style: "currency",
              currency: item.priceCurrency ?? "USD",
              maximumFractionDigits: 0,
            }).format(item.priceFrom)}
          </div>
        );
      }
      break;
    case "digital-solutions":
      if (item.priceFrom != null) {
        return (
          <div className="text-sm font-medium text-[#171717]">
            {new Intl.NumberFormat("en-US", {
              style: "currency",
              currency: item.priceCurrency ?? "USD",
              maximumFractionDigits: 0,
            }).format(item.priceFrom)}
          </div>
        );
      }
      break;
    case "courses":
      if (item.price != null) {
        return (
          <div className="text-sm font-medium text-[#171717]">
            {new Intl.NumberFormat("en-US", {
              style: "currency",
              currency: item.priceCurrency ?? "USD",
              maximumFractionDigits: 0,
            }).format(item.price)}
          </div>
        );
      }
      break;
      
    case "properties":
      return (
        <div className="text-sm font-medium text-[#171717]">
          {new Intl.NumberFormat("en-US", {
            style: "currency",
            currency: item.priceCurrency,
            maximumFractionDigits: 0,
          }).format(item.price)}
        </div>
      );
      break;
      
    case "suppliers":
      if (item.companyName) {
        return (
          <div className="text-sm font-medium text-[#171717] flex items-center">
            <Briefcase className="w-4 h-4 mr-2 text-[#65676B]" />
            {item.companyName}
          </div>
        );
      }
      break;
  }

  return null;
}