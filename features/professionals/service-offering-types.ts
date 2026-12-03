// =============================================================================
// BUILDCORE SOLUTIONS — Professional Service Offering Types
//
// The domain model for professional service offerings in EngiConnect.
// These types define how a professional describes what they sell, to whom,
// where, and how — and they connect professional profiles to the discovery
// engine, client enquiries, and quotation workflows.
//
// RELATIONSHIP TO OTHER FILES:
//   * features/professionals/types.ts    — professional identity, ServiceArea
//   * features/discovery/types.ts        — DiscoveryItem (services category)
//   * This file                          — offering-specific model
//
// DATA INTEGRITY RULES:
//   1. Public types MUST NOT expose private owner metadata (internal notes,
//      draft state, unpublished pricing variants).
//   2. Pricing is descriptive only — it is NOT a binding quote.
//   3. No fake prices, no fake ratings, no fake availability. All fields
//      are optional unless they are structurally required.
//   4. Discovery coupling is documented via a public adapter — the type
//      itself does not pretend to BE a DiscoveryItem.
// =============================================================================

import type { ServiceArea } from "./types";

// =============================================================================
// 1. CATEGORY & SUBCATEGORY
// =============================================================================

/**
 * Category of a service offering. Deliberately aligned with the
 * `ProfessionalCategory` union in `types.ts` where possible, but kept as a
 * separate union because service categories are broader — a professional
 * qualified in civil engineering may offer "structural inspection" services
 * that don't map 1:1 to the qualification.
 *
 * Extensible via `(string & {})` so new categories (e.g., "marine-engineering")
 * don't require code changes.
 */
export type ServiceCategory =
  | "engineering-design"
  | "construction-management"
  | "project-management"
  | "site-inspection"
  | "quantity-surveying"
  | "architecture-design"
  | "structural-analysis"
  | "surveying"
  | "consultation"
  | "training"
  | "other"
  | (string & {});

/**
 * Optional subcategory for finer-grained filtering. Free-form because
 * category-specific taxonomies (e.g., "structural" vs. "geotechnical"
 * under engineering-design) are best maintained in data, not code.
 */
export interface ServiceSubcategory {
  readonly key: string;   // e.g., "structural"
  readonly label: string; // e.g., "Structural Engineering"
}

// =============================================================================
// 2. DELIVERY METHOD
// =============================================================================

/**
 * How the service is delivered. Discriminated because remote services may
 * have different availability/scoping than on-site services.
 */
export type ServiceDeliveryMethod = "remote" | "on-site" | "hybrid";

// =============================================================================
// 3. PRICING MODEL
// =============================================================================

/**
 * Pricing model — a discriminated union because each variant carries
 * different metadata. This is deliberately structured rather than a flat
 * `{ price: number, currency: string }` so a quotation-required service
 * cannot accidentally be rendered with a "$0" price.
 *
 * IMPORTANT: None of these fields constitute a binding quotation. They are
 * indicative pricing information the professional optionally publishes.
 */
export type ServicePricing =
  | {
      readonly model: "fixed";
      /** ISO 4217 currency code (e.g., "KES", "USD", "EUR"). */
      readonly currency: string;
      /** Whole-currency amount (major units — e.g., 50000 for 50,000 KES). */
      readonly amount: number;
      /** Optional human-readable unit label, e.g., "per project". */
      readonly unit?: string;
    }
  | {
      readonly model: "hourly";
      readonly currency: string;
      readonly amountPerHour: number;
    }
  | {
      readonly model: "consultation";
      readonly currency: string;
      /** Cost per consultation slot. */
      readonly amount: number;
      /** Typical duration of one consultation, in minutes. */
      readonly durationMinutes?: number;
    }
  | {
      readonly model: "quotation-required";
      /**
       * Optional minimum budget hint. Helps clients filter for offerings
       * in their range without committing to a fixed number.
       */
      readonly minBudgetHint?: {
        readonly currency: string;
        readonly amount: number;
      };
    }
  | {
      readonly model: "free";
    }
  | {
      readonly model: "not-published";
      // The professional has not chosen to publish pricing.
    };

// =============================================================================
// 4. PUBLICATION & AVAILABILITY
// =============================================================================

/**
 * Publication status of a service offering.
 *
 * IMPORTANT: "published" does NOT mean "verified". It means the professional
 * has made the offering publicly discoverable. BuildCore does not verify
 * service offerings — only credentials (see credential-types.ts).
 */
export type ServicePublicationStatus = "draft" | "published" | "archived";

/**
 * Availability signal. Deliberately coarse — a professional's calendar is
 * not managed by BuildCore at this stage, so we do not model "slots" or
 * "booking windows". This is an honest disclosure, not a scheduling system.
 */
export type ServiceAvailability =
  | "accepting-work"
  | "limited-availability"
  | "paused"
  | "not-accepting";

// =============================================================================
// 5. PUBLIC SERVICE OFFERING
// =============================================================================

/**
 * PUBLIC service offering — the shape returned by public listings and
 * discovery results. Never exposes owner-only metadata (internal notes,
 * draft variants, unpublished pricing).
 */
export interface PublicServiceOffering {
  readonly id: string;
  /** Present on owner views; public listings are already filtered by publication. */
  readonly publicationStatus?: ServicePublicationStatus;

  // --- Ownership (public) ---
  /** The professional (user) offering the service. */
  readonly professionalUserId: string;
  /** Human-readable display name, denormalised for listing performance. */
  readonly professionalDisplayName: string;
  /** Optional company affiliation if the service is offered via a business. */
  readonly companyId?: string;
  readonly companyName?: string;

  // --- Core content ---
  readonly title: string;
  readonly description: string;
  readonly category: ServiceCategory;
  readonly subcategories: readonly ServiceSubcategory[];

  // --- Delivery & coverage ---
  readonly deliveryMethod: ServiceDeliveryMethod;
  readonly serviceAreas: readonly ServiceArea[];

  // --- Pricing (indicative only) ---
  readonly pricing: ServicePricing;

  // --- Availability ---
  readonly availability: ServiceAvailability;

  // --- Enquiry signals ---
  readonly acceptsEnquiries: boolean;

  // --- Metadata ---
  readonly publishedAt: string;    // ISO 8601
  readonly updatedAt: string;      // ISO 8601
}

// =============================================================================
// 6. PRIVATE SERVICE OFFERING (owner + admin view)
// =============================================================================

/**
 * PRIVATE service offering — the owner's management view. Adds internal
 * state that is never exposed publicly.
 */
export interface PrivateServiceOffering extends PublicServiceOffering {
  readonly ownerUserId: string;
  readonly publicationStatus: ServicePublicationStatus;
  /** Optional internal notes for the owner. */
  readonly internalNotes?: string;
  /** Timestamp of the most recent state transition (draft→published, etc.). */
  readonly statusChangedAt: string;
  readonly createdAt: string;
}

// =============================================================================
// 7. INPUT TYPES
// =============================================================================

/**
 * Input for creating a service offering.
 *
 * NOTE: `professionalUserId` is NOT accepted from the client. The service
 * layer derives it from the session.
 */
export interface CreateServiceOfferingInput {
  readonly title: string;
  readonly description: string;
  readonly category: ServiceCategory;
  readonly subcategories?: readonly ServiceSubcategory[];
  readonly deliveryMethod: ServiceDeliveryMethod;
  readonly serviceAreas?: readonly ServiceArea[];
  readonly pricing: ServicePricing;
  readonly availability: ServiceAvailability;
  readonly acceptsEnquiries: boolean;
  /** Defaults to "draft" if omitted — new offerings must be explicitly published. */
  readonly publicationStatus?: ServicePublicationStatus;
  readonly internalNotes?: string;
  /** Optional company affiliation. Must be verified server-side. */
  readonly companyId?: string;
}

/**
 * Input for updating a service offering. All fields optional. The service
 * layer enforces which fields may change based on current state (e.g., an
 * archived offering may require reactivation before editing).
 */
export type UpdateServiceOfferingInput = Partial<CreateServiceOfferingInput>;

// =============================================================================
// 8. DISCOVERY ADAPTER
// =============================================================================

/**
 * Map a public service offering to the minimal DiscoveryItem shape.
 *
 * This adapter exists so the discovery engine (features/discovery/types.ts)
 * can consume service offering rows WITHOUT the discovery layer needing to
 * know about the offering model. The reverse direction (DiscoveryItem →
 * service offering) is intentionally not provided — DiscoveryItem is a
 * projection, not a reconstruction source.
 *
 * The `DiscoveryItem` shape is not directly imported here because the
 * discovery `services` category item requires fields (like `id` and
 * `category: "services"`) that we can produce without importing the union.
 * If the discovery schema evolves, this adapter must be updated — the
 * dependency is one-directional and shallow.
 */
export function toDiscoveryServiceItem(offering: PublicServiceOffering): {
  readonly id: string;
  readonly category: "services";
  readonly title: string;
  readonly description: string;
  readonly providerName: string;
  readonly companyName?: string;
  readonly location: string | null;
  readonly priceLabel: string | null;
  readonly publishedAt: string;
} {
  return {
    id: offering.id,
    category: "services",
    title: offering.title,
    description: offering.description,
    providerName: offering.professionalDisplayName,
    companyName: offering.companyName,
    location: offering.serviceAreas[0]?.country ?? null,
    priceLabel: renderPriceLabel(offering.pricing),
    publishedAt: offering.publishedAt,
  };
}

/**
 * Produce a short price label for use in discovery cards. Returns null when
 * no pricing is published — the discovery card should not imply a price.
 */
function renderPriceLabel(pricing: ServicePricing): string | null {
  switch (pricing.model) {
    case "fixed":
      return `${pricing.currency} ${pricing.amount.toLocaleString()}${
        pricing.unit ? ` ${pricing.unit}` : ""
      }`;
    case "hourly":
      return `${pricing.currency} ${pricing.amountPerHour.toLocaleString()}/hr`;
    case "consultation":
      return `${pricing.currency} ${pricing.amount.toLocaleString()}/consultation`;
    case "quotation-required":
      if (pricing.minBudgetHint) {
        return `From ${pricing.minBudgetHint.currency} ${pricing.minBudgetHint.amount.toLocaleString()}`;
      }
      return "Quotation required";
    case "free":
      return "Free";
    case "not-published":
      return null;
    default: {
      const _exhaustive: never = pricing;
      void _exhaustive;
      return null;
    }
  }
}

// =============================================================================
// 9. TYPE GUARDS
// =============================================================================

/** True if the offering is published and visible to the discovery engine. */
export function isPubliclyVisible(o: {
  readonly publicationStatus: ServicePublicationStatus;
}): boolean {
  return o.publicationStatus === "published";
}

/** True if the offering currently accepts enquiries. */
export function acceptsEnquiries(o: {
  readonly acceptsEnquiries: boolean;
  readonly availability: ServiceAvailability;
}): boolean {
  // Enquiries are only meaningful when the offering is not paused.
  if (!o.acceptsEnquiries) return false;
  if (o.availability === "paused" || o.availability === "not-accepting") {
    return false;
  }
  return true;
}

/** True if pricing is publicly disclosed (not "not-published"). */
export function hasPublishedPricing(pricing: ServicePricing): boolean {
  return pricing.model !== "not-published";
}