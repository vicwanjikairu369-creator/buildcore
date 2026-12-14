import { createServerClient } from "@/lib/supabase/server";
import {
  validateMarketplaceCourse,
  validateMarketplaceProperty,
  validateMarketplaceSupplierProduct,
} from "./marketplace-validation";

export type MarketplaceListingCategory = "property" | "course" | "supplier-product";
export type MarketplaceListingResult<T> =
  | { ok: true; data: T }
  | { ok: false; code: "unauthenticated" | "forbidden" | "invalid-data" | "not-found" | "database-error"; message: string; issues?: readonly { path: string; message: string }[] };

async function auth(supabase: Awaited<ReturnType<typeof createServerClient>>) {
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return null;
  return data.user.id;
}

function invalidIssues(code: "invalid-data", message: string, issues?: readonly { path: string; message: string }[]) {
  return { ok: false as const, code, message, issues };
}

export async function createMarketplaceProperty(input: unknown): Promise<MarketplaceListingResult<Record<string, unknown>>> {
  const supabase = await createServerClient();
  const userId = await auth(supabase);
  if (!userId) return { ok: false, code: "unauthenticated", message: "You must be logged in." };
  const { data: roles } = await supabase.from("user_roles").select("role").eq("user_id", userId);
  const roleNames = (roles ?? []).map((row) => String(row.role));
  if (!roleNames.includes("property_owner") && !roleNames.includes("property_agent") && !roleNames.includes("administrator")) {
    return { ok: false, code: "forbidden", message: "A property owner or property agent role is required." };
  }
  const validation = validateMarketplaceProperty(input);
  if (!validation.ok) return invalidIssues("invalid-data", "Please correct the property listing.", validation.issues);
  const data = validation.data;
  const { data: inserted, error } = await supabase.from("marketplace_properties").insert({
    owner_id: userId,
    title: data.title,
    description: data.description,
    property_type: data.propertyType,
    listing_type: data.listingType,
    location: data.location,
    price: data.price ?? null,
    currency: data.currency ?? null,
    bedrooms: data.bedrooms ?? null,
    bathrooms: data.bathrooms ?? null,
    area_sqm: data.areaSqm ?? null,
    media: data.media ?? [],
    status: "draft",
  }).select("*").single();
  if (error || !inserted) return { ok: false, code: "database-error", message: "Could not create the property listing." };
  return { ok: true, data: inserted as Record<string, unknown> };
}

export async function createMarketplaceCourse(input: unknown): Promise<MarketplaceListingResult<Record<string, unknown>>> {
  const supabase = await createServerClient();
  const userId = await auth(supabase);
  if (!userId) return { ok: false, code: "unauthenticated", message: "You must be logged in." };
  const { data: roles } = await supabase.from("user_roles").select("role").eq("user_id", userId);
  const roleNames = (roles ?? []).map((row) => String(row.role));
  if (!roleNames.includes("trainer") && !roleNames.includes("administrator")) {
    return { ok: false, code: "forbidden", message: "A trainer role is required." };
  }
  const validation = validateMarketplaceCourse(input);
  if (!validation.ok) return invalidIssues("invalid-data", "Please correct the course listing.", validation.issues);
  const data = validation.data;
  const { data: inserted, error } = await supabase.from("marketplace_courses").insert({
    instructor_user_id: userId,
    title: data.title,
    description: data.description,
    category: data.category,
    instructor_name: data.instructorName,
    duration_hours: data.durationHours ?? null,
    format: data.format,
    price: data.price ?? null,
    currency: data.currency ?? null,
    enrolment_open: data.enrolmentOpen,
    location: data.location,
    media: data.media ?? [],
    status: "draft",
  }).select("*").single();
  if (error || !inserted) return { ok: false, code: "database-error", message: "Could not create the course listing." };
  return { ok: true, data: inserted as Record<string, unknown> };
}

export async function createMarketplaceSupplierProduct(input: unknown): Promise<MarketplaceListingResult<Record<string, unknown>>> {
  const supabase = await createServerClient();
  const userId = await auth(supabase);
  if (!userId) return { ok: false, code: "unauthenticated", message: "You must be logged in." };
  const { data: roles } = await supabase.from("user_roles").select("role").eq("user_id", userId);
  const roleNames = (roles ?? []).map((row) => String(row.role));
  if (!roleNames.includes("supplier") && !roleNames.includes("administrator")) {
    return { ok: false, code: "forbidden", message: "A supplier role is required." };
  }
  const validation = validateMarketplaceSupplierProduct(input);
  if (!validation.ok) return invalidIssues("invalid-data", "Please correct the supplier listing.", validation.issues);
  const data = validation.data;
  const { data: inserted, error } = await supabase.from("marketplace_supplier_products").insert({
    supplier_user_id: userId,
    title: data.title,
    description: data.description,
    category: data.category,
    subcategory: data.subcategory ?? null,
    unit_of_measure: data.unitOfMeasure ?? null,
    price: data.price ?? null,
    currency: data.currency ?? null,
    stock_status: data.stockStatus,
    stock_quantity: data.stockQuantity ?? null,
    delivers: data.delivers,
    location: data.location,
    media: data.media ?? [],
    status: "draft",
  }).select("*").single();
  if (error || !inserted) return { ok: false, code: "database-error", message: "Could not create the supplier listing." };
  return { ok: true, data: inserted as Record<string, unknown> };
}
