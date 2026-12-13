import { createServerClient } from "@/lib/supabase/server";

const CATEGORIES = ["services", "professionals", "suppliers", "properties", "projects", "courses", "digital-solutions"] as const;
export type SavedListingCategory = (typeof CATEGORIES)[number];

export interface SavedListing {
  readonly id: string;
  readonly listingCategory: SavedListingCategory;
  readonly listingId: string;
  readonly createdAt: string;
}

export type SavedListingResult<T> =
  | { readonly ok: true; readonly data: T }
  | { readonly ok: false; readonly code: "unauthenticated" | "invalid-data" | "not-found" | "database-error"; readonly message: string };

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

async function authenticated(supabase: Awaited<ReturnType<typeof createServerClient>>) {
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return null;
  return data.user.id;
}

export async function saveListing(
  listingCategory: unknown,
  listingId: unknown
): Promise<SavedListingResult<SavedListing>> {
  if (typeof listingCategory !== "string" || !(CATEGORIES as readonly string[]).includes(listingCategory)) {
    return { ok: false, code: "invalid-data", message: "Invalid listing category." };
  }
  if (typeof listingId !== "string" || !isUuid(listingId)) {
    return { ok: false, code: "invalid-data", message: "Invalid listing ID." };
  }
  const supabase = await createServerClient();
  const userId = await authenticated(supabase);
  if (!userId) return { ok: false, code: "unauthenticated", message: "You must be logged in to save listings." };

  const tableByCategory: Partial<Record<SavedListingCategory, string>> = {
    services: "public_professional_service_offerings",
    professionals: "public_professional_profiles",
    suppliers: "marketplace_supplier_products",
    properties: "marketplace_properties",
    courses: "marketplace_courses",
  };
  const table = tableByCategory[listingCategory as SavedListingCategory];
  if (!table) return { ok: false, code: "invalid-data", message: "Saved listings are not available for this category." };
  let listingQuery = supabase.from(table).select("id").eq("id", listingId);
  if (table !== "public_professional_profiles" && table !== "public_professional_service_offerings") {
    listingQuery = listingQuery.eq("status", "published");
  }
  const { data: listing, error: listingError } = await listingQuery.maybeSingle();
  if (listingError) return { ok: false, code: "database-error", message: "Could not verify the listing." };
  if (!listing) return { ok: false, code: "not-found", message: "Listing not found or not public." };

  const { data, error } = await supabase
    .from("marketplace_saved_listings")
    .insert({ user_id: userId, listing_category: listingCategory, listing_id: listingId })
    .select("id,listing_category,listing_id,created_at")
    .maybeSingle();
  if (error) {
    if (String(error.message).includes("duplicate")) {
      return { ok: false, code: "invalid-data", message: "This listing is already saved." };
    }
    return { ok: false, code: "database-error", message: "Could not save the listing." };
  }
  if (!data) return { ok: false, code: "database-error", message: "Could not save the listing." };
  return {
    ok: true,
    data: {
      id: String(data.id),
      listingCategory: data.listing_category as SavedListingCategory,
      listingId: String(data.listing_id),
      createdAt: String(data.created_at),
    },
  };
}

export async function unsaveListing(
  listingCategory: unknown,
  listingId: unknown
): Promise<SavedListingResult<null>> {
  if (typeof listingCategory !== "string" || !(CATEGORIES as readonly string[]).includes(listingCategory)) {
    return { ok: false, code: "invalid-data", message: "Invalid listing category." };
  }
  if (typeof listingId !== "string" || !isUuid(listingId)) {
    return { ok: false, code: "invalid-data", message: "Invalid listing ID." };
  }
  const supabase = await createServerClient();
  const userId = await authenticated(supabase);
  if (!userId) return { ok: false, code: "unauthenticated", message: "You must be logged in to manage saved listings." };
  const { error } = await supabase
    .from("marketplace_saved_listings")
    .delete()
    .eq("user_id", userId)
    .eq("listing_category", listingCategory)
    .eq("listing_id", listingId);
  if (error) return { ok: false, code: "database-error", message: "Could not remove the saved listing." };
  return { ok: true, data: null };
}

export async function listSavedListings(): Promise<SavedListingResult<readonly SavedListing[]>> {
  const supabase = await createServerClient();
  const userId = await authenticated(supabase);
  if (!userId) return { ok: false, code: "unauthenticated", message: "You must be logged in to view saved listings." };
  const { data, error } = await supabase
    .from("marketplace_saved_listings")
    .select("id,listing_category,listing_id,created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  if (error) return { ok: false, code: "database-error", message: "Could not load saved listings." };
  return {
    ok: true,
    data: (data ?? []).map((row) => ({
      id: String(row.id),
      listingCategory: row.listing_category as SavedListingCategory,
      listingId: String(row.listing_id),
      createdAt: String(row.created_at),
    })),
  };
}
