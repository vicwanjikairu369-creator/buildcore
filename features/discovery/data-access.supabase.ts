import { createClient } from "@/lib/supabase/server";
import type {
  DiscoveryCategory,
  DiscoveryEmpty,
  DiscoveryError,
  DiscoveryItem,
  ServiceDiscoveryItem,
  ProfessionalDiscoveryItem,
  DiscoverySuccess,
  PropertyDiscoveryItem,
  SupplierDiscoveryItem,
  CourseDiscoveryItem,
  ProjectDiscoveryItem,
  DigitalSolutionDiscoveryItem,
} from "./types";
import type {
  DiscoveryCountResult,
  DiscoveryDataResult,
  DiscoveryExecutionContext,
} from "./data-access-types";
import type { DiscoveryQuery } from "./query-builder";
import type { DiscoveryRepository } from "./repository";

interface PublicProfessionalProfileRow {
  id: string;
  display_name: string;
  bio: string | null;
  country: string | null;
  city: string | null;
  created_at: string;
  updated_at: string;
}

const PROFILE_COLUMNS =
  "id,display_name,bio,country,city,created_at,updated_at";
const SERVICE_OFFERING_COLUMNS =
  "id,user_id,title,description,category,service_areas,pricing,availability,accepts_enquiries,published_at,created_at,updated_at";
const MAX_CURSOR_OFFSET = 10_000;

interface PublicServiceOfferingRow {
  id: string;
  user_id: string;
  title: string;
  description: string;
  category: string;
  service_areas: unknown;
  pricing: unknown;
  availability: string;
  accepts_enquiries: boolean;
  published_at: string;
  created_at: string;
  updated_at: string;
}

interface PublicPropertyRow {
  id: string;
  title: string;
  description: string;
  property_type: "residential" | "commercial" | "land";
  listing_type: "sale" | "rent";
  location: unknown;
  price: number | null;
  currency: string | null;
  bedrooms: number | null;
  bathrooms: number | null;
  area_sqm: number | null;
  media: unknown;
  created_at: string;
  updated_at: string;
}

interface PublicCourseRow {
  id: string;
  title: string;
  description: string;
  category: string;
  instructor_name: string;
  duration_hours: number | null;
  format: "online" | "physical" | "hybrid";
  price: number | null;
  currency: string | null;
  enrolment_open: boolean;
  location: unknown;
  media: unknown;
  created_at: string;
  updated_at: string;
}

interface PublicSupplierProductRow {
  id: string;
  title: string;
  description: string;
  category: string;
  subcategory: string | null;
  unit_of_measure: string | null;
  price: number | null;
  currency: string | null;
  stock_status: "in-stock" | "limited" | "out-of-stock" | "unknown";
  location: unknown;
  media: unknown;
  delivers: boolean;
  created_at: string;
  updated_at: string;
}

interface PublicProjectRow {
  id: string;
  title: string;
  description: string;
  location: unknown;
  project_type: string;
  required_expertise: unknown;
  category: string;
  created_at: string;
  updated_at: string;
}

export class SupabaseDiscoveryRepository implements DiscoveryRepository {
  async professionalById(
    id: string,
    _context: DiscoveryExecutionContext
  ): Promise<DiscoveryDataResult> {
    if (!isUuid(id)) {
      return {
        data: {
          kind: "error",
          code: "invalid-query",
          message: "The professional profile link is invalid.",
        },
      };
    }

    try {
      const supabase = await createClient();
      const { data, error } = await supabase
        .from("public_professional_profiles")
        .select(PROFILE_COLUMNS)
        .eq("id", id)
        .neq("display_name", "")
        .maybeSingle();

      if (error) {
        return this.error(
          "Professional discovery is temporarily unavailable.",
          error
        );
      }
      if (!data) {
        return {
          data: {
            kind: "empty",
            pagination: {
              nextCursor: null,
              isLastPage: true,
              totalCount: 0,
              appliedLimit: 1,
            },
            appliedFilters: {},
            appliedSort: "newest",
            reason: "no-results",
          },
        };
      }

      if (!isPublicProfessionalProfileRow(data)) {
        return this.error("Professional profile data is invalid.");
      }
      const item = mapProfile(data);
      return {
        data: {
          kind: "success",
          items: [item],
          pagination: {
            nextCursor: null,
            isLastPage: true,
            totalCount: 1,
            appliedLimit: 1,
          },
          appliedFilters: {},
          appliedSort: "newest",
        },
      };
    } catch (error) {
      return this.error(
        "Professional discovery is temporarily unavailable.",
        error
      );
    }
  }

  async professionals(
    query: DiscoveryQuery,
    _context: DiscoveryExecutionContext
  ): Promise<DiscoveryDataResult> {
    if (query.category !== "professionals") {
      return this.unavailable(query.category);
    }

    if (query.filters.verified !== undefined) {
      return this.error(
        "Credential verification is not available in the public profile data."
      );
    }
    if (
      query.location?.radiusKm !== undefined ||
      query.location?.latitude !== undefined ||
      query.location?.longitude !== undefined
    ) {
      return this.error(
        "Radius-based professional search is not available yet. Filter by country or city instead."
      );
    }

    const roles = query.filters.roles;
    if (
      Array.isArray(roles) &&
      roles.every((role): role is string => typeof role === "string") &&
      roles.length > 0 &&
      !roles.includes("professional")
    ) {
      return this.empty(query);
    }

    const offset = parseCursor(query.pagination.cursor);
    if (offset === null) {
      return this.invalidCursor();
    }

    try {
      const supabase = await createClient();
      let request = supabase
        .from("public_professional_profiles")
        .select(PROFILE_COLUMNS, { count: "exact" })
        .neq("display_name", "")
        .order(
          query.sort.field === "newest" || query.sort.field === "oldest"
            ? "created_at"
            : "display_name",
          {
            ascending:
              query.sort.field === "oldest" ||
              query.sort.field === "alphabetical" ||
              query.sort.field === "relevance",
          }
        );

      if (query.query) {
        request = request.ilike(
          "display_name",
          `%${escapeLikePattern(query.query)}%`
        );
      }
      if (query.location?.country) {
        request = request.eq("country", query.location.country);
      }
      if (query.location?.city) {
        request = request.ilike(
          "city",
          `%${escapeLikePattern(query.location.city)}%`
        );
      }
      if (query.createdAfter) {
        request = request.gte("created_at", query.createdAfter);
      }

      const { data, error, count } = await request.range(
        offset,
        offset + query.pagination.limit - 1
      );
      if (error) {
        return this.error(
          "Professional discovery is temporarily unavailable.",
          error
        );
      }

      const rows: unknown = data ?? [];
      if (
        !Array.isArray(rows) ||
        !rows.every(isPublicProfessionalProfileRow)
      ) {
        return this.error("Professional profile data is invalid.");
      }
      const items = rows.map(mapProfile);
      const hasMore =
        count !== null && count > offset + items.length;
      const pagination = {
        nextCursor: hasMore
          ? String(offset + query.pagination.limit)
          : null,
        isLastPage: !hasMore,
        totalCount: count,
        appliedLimit: query.pagination.limit,
      };

      if (items.length === 0) {
        const result: DiscoveryEmpty = {
          kind: "empty",
          pagination,
          appliedFilters: {
            ...(query.query ? { query: query.query } : {}),
            ...(query.location ? { location: query.location } : {}),
            ...(query.createdAfter ? { createdAfter: query.createdAfter } : {}),
          },
          appliedSort: query.sort.field,
          reason: "no-results",
        };
        return { data: result };
      }

      const result: DiscoverySuccess = {
        kind: "success",
        items,
        pagination,
        appliedFilters: {
          ...(query.query ? { query: query.query } : {}),
          ...(query.location ? { location: query.location } : {}),
          ...(query.createdAfter ? { createdAfter: query.createdAfter } : {}),
        },
        appliedSort: query.sort.field,
      };
      return {
        data: result,
        ...(query.sort.field === "relevance"
          ? {
              warnings: [
                {
                  code: "sort-fallback" as const,
                  field: "sort",
                  message:
                    "Relevance ranking is not available yet. Results are ordered by name.",
                },
              ],
            }
          : {}),
      };
    } catch (error) {
      return this.error(
        "Professional discovery is temporarily unavailable.",
        error
      );
    }
  }

  async services(
    query: DiscoveryQuery,
    _context: DiscoveryExecutionContext
  ): Promise<DiscoveryDataResult> {
    if (query.category !== "services") {
      return this.unavailable(query.category);
    }
    if (query.filters.division !== undefined) {
      return this.error(
        "Division filtering is not available because offerings store service categories, not divisions."
      );
    }
    if (query.filters.maxPrice !== undefined) {
      return this.error(
        "Price filtering is not available across the multiple currencies and pricing models used by offerings."
      );
    }
    if (
      query.location?.radiusKm !== undefined ||
      query.location?.latitude !== undefined ||
      query.location?.longitude !== undefined
    ) {
      return this.error(
        "Radius-based service search is not available. Filter by country or region instead."
      );
    }
    if (
      query.filters.acceptsEnquiries !== undefined &&
      typeof query.filters.acceptsEnquiries !== "boolean"
    ) {
      return this.error("The enquiry availability filter is invalid.");
    }
    if (query.sort.field === "price-asc" || query.sort.field === "price-desc") {
      return this.error(
        "Price sorting is not available across the multiple currencies and pricing models used by offerings."
      );
    }

    const offset = parseCursor(query.pagination.cursor);
    if (offset === null) return this.invalidCursor();

    try {
      const supabase = await createClient();
      const orderBy =
        query.sort.field === "newest" ? "created_at" : "title";
      let request = supabase
        .from("public_professional_service_offerings")
        .select(SERVICE_OFFERING_COLUMNS, { count: "exact" })
        .order(orderBy, {
          ascending: query.sort.field !== "newest",
        });

      if (query.query) {
        request = request.ilike(
          "title",
          `%${escapeLikePattern(query.query)}%`
        );
      }
      if (query.location?.country && query.location.city) {
        request = request.contains("service_areas", [
          {
            country: query.location.country,
            regions: [query.location.city],
          },
        ]);
      } else if (query.location?.country) {
        request = request.contains("service_areas", [
          { country: query.location.country },
        ]);
      } else if (query.location?.city) {
        request = request.contains("service_areas", [
          { regions: [query.location.city] },
        ]);
      }
      if (typeof query.filters.acceptsEnquiries === "boolean") {
        request = request.eq(
          "accepts_enquiries",
          query.filters.acceptsEnquiries
        );
      }
      if (query.createdAfter) {
        request = request.gte("created_at", query.createdAfter);
      }

      const { data, error, count } = await request.range(
        offset,
        offset + query.pagination.limit - 1
      );
      if (error) {
        return this.error(
          "Service discovery is temporarily unavailable.",
          error
        );
      }

      const rows: unknown = data ?? [];
      if (!Array.isArray(rows) || !rows.every(isPublicServiceOfferingRow)) {
        return this.error("Service offering data is invalid.");
      }
      const items = rows.map(mapServiceOffering);
      const hasMore = count !== null && count > offset + items.length;
      const pagination = {
        nextCursor: hasMore
          ? String(offset + query.pagination.limit)
          : null,
        isLastPage: !hasMore,
        totalCount: count,
        appliedLimit: query.pagination.limit,
      };
      const appliedFilters = {
        ...(query.query ? { query: query.query } : {}),
        ...(query.location ? { location: query.location } : {}),
        ...(query.createdAfter ? { createdAfter: query.createdAfter } : {}),
      };

      if (items.length === 0) {
        const result: DiscoveryEmpty = {
          kind: "empty",
          pagination,
          appliedFilters,
          appliedSort: query.sort.field,
          reason: "no-results",
        };
        return { data: result };
      }

      const result: DiscoverySuccess = {
        kind: "success",
        items,
        pagination,
        appliedFilters,
        appliedSort: query.sort.field,
      };
      return {
        data: result,
        ...(query.sort.field === "relevance"
          ? {
              warnings: [
                {
                  code: "sort-fallback" as const,
                  field: "sort",
                  message:
                    "Relevance ranking is not available yet. Results are ordered by title.",
                },
              ],
            }
          : {}),
      };
    } catch (error) {
      return this.error("Service discovery is temporarily unavailable.", error);
    }
  }
  async suppliers(
    query: DiscoveryQuery,
    _context: DiscoveryExecutionContext
  ): Promise<DiscoveryDataResult> {
    if (query.category !== "suppliers") return this.unavailable(query.category);
    const offset = parseCursor(query.pagination.cursor);
    if (offset === null) return this.invalidCursor();
    try {
      const supabase = await createClient();
      let request = supabase
        .from("marketplace_supplier_products")
        .select("id,title,description,category,subcategory,unit_of_measure,price,currency,stock_status,location,media,delivers,created_at,updated_at", { count: "exact" })
        .eq("status", "published")
        .order(query.sort.field === "alphabetical" ? "title" : "created_at", {
          ascending: query.sort.field === "alphabetical",
        });
      if (query.query) request = request.ilike("title", `%${escapeLikePattern(query.query)}%`);
      if (query.location?.country) request = request.contains("location", { country: query.location.country });
      if (query.location?.city) request = request.contains("location", { city: query.location.city });
      if (typeof query.filters.delivers === "boolean") request = request.eq("delivers", query.filters.delivers);
      if (query.createdAfter) request = request.gte("created_at", query.createdAfter);
      const { data, error, count } = await request.range(offset, offset + query.pagination.limit - 1);
      if (error) return this.error("Supplier discovery is temporarily unavailable.", error);
      const rows = (data ?? []) as unknown[];
      if (!rows.every(isPublicSupplierProductRow)) return this.error("Supplier product data is invalid.");
      const items = rows.map(mapSupplierProduct);
      return this.paginatedResult(query, items, count, offset);
    } catch (error) {
      return this.error("Supplier discovery is temporarily unavailable.", error);
    }
  }
  async properties(
    query: DiscoveryQuery,
    _context: DiscoveryExecutionContext
  ): Promise<DiscoveryDataResult> {
    if (query.category !== "properties") return this.unavailable(query.category);
    const offset = parseCursor(query.pagination.cursor);
    if (offset === null) return this.invalidCursor();
    try {
      const supabase = await createClient();
      let request = supabase
        .from("marketplace_properties")
        .select("id,title,description,property_type,listing_type,location,price,currency,bedrooms,bathrooms,area_sqm,media,created_at,updated_at", { count: "exact" })
        .eq("status", "published")
        .order(query.sort.field === "price-asc" ? "price" : query.sort.field === "price-desc" ? "price" : "created_at", {
          ascending: query.sort.field === "price-asc" || query.sort.field === "oldest",
        });
      if (query.query) request = request.ilike("title", `%${escapeLikePattern(query.query)}%`);
      if (query.location?.country) request = request.contains("location", { country: query.location.country });
      if (query.location?.city) request = request.contains("location", { city: query.location.city });
      if (query.filters.propertyType) request = request.eq("property_type", query.filters.propertyType);
      if (query.filters.listingType) request = request.eq("listing_type", query.filters.listingType);
      if (typeof query.filters.minPrice === "number") request = request.gte("price", query.filters.minPrice);
      if (typeof query.filters.maxPrice === "number") request = request.lte("price", query.filters.maxPrice);
      if (typeof query.filters.minBedrooms === "number") request = request.gte("bedrooms", query.filters.minBedrooms);
      if (typeof query.filters.minBathrooms === "number") request = request.gte("bathrooms", query.filters.minBathrooms);
      if (typeof query.filters.minAreaSqm === "number") request = request.gte("area_sqm", query.filters.minAreaSqm);
      if (query.createdAfter) request = request.gte("created_at", query.createdAfter);
      const { data, error, count } = await request.range(offset, offset + query.pagination.limit - 1);
      if (error) return this.error("Property discovery is temporarily unavailable.", error);
      const rows = (data ?? []) as unknown[];
      if (!rows.every(isPublicPropertyRow)) return this.error("Property listing data is invalid.");
      const items = rows.map(mapProperty);
      return this.paginatedResult(query, items, count, offset);
    } catch (error) {
      return this.error("Property discovery is temporarily unavailable.", error);
    }
  }
  async projects(
    query: DiscoveryQuery,
    _context: DiscoveryExecutionContext
  ): Promise<DiscoveryDataResult> {
    if (query.category !== "projects") return this.unavailable(query.category);
    const offset = parseCursor(query.pagination.cursor);
    if (offset === null) return this.invalidCursor();
    try {
      const supabase = await createClient();
      let request = supabase
        .from("projects")
        .select("id,title,description,location,project_type,required_expertise,category,created_at,updated_at", { count: "exact" })
        .eq("visibility", "public")
        .order(query.sort.field === "oldest" ? "created_at" : "created_at", {
          ascending: query.sort.field === "oldest",
        });
      if (query.query) request = request.ilike("title", `%${escapeLikePattern(query.query)}%`);
      if (query.location?.country) request = request.contains("location", { country: query.location.country });
      if (query.location?.city) request = request.contains("location", { city: query.location.city });
      if (query.createdAfter) request = request.gte("created_at", query.createdAfter);
      const { data, error, count } = await request.range(offset, offset + query.pagination.limit - 1);
      if (error) return this.error("Project discovery is temporarily unavailable.", error);
      const rows = (data ?? []) as unknown[];
      if (!rows.every(isPublicProjectRow)) return this.error("Project listing data is invalid.");
      const items = rows.map(mapProject);
      return this.paginatedResult(query, items, count, offset);
    } catch (error) {
      return this.error("Project discovery is temporarily unavailable.", error);
    }
  }
  async courses(
    query: DiscoveryQuery,
    _context: DiscoveryExecutionContext
  ): Promise<DiscoveryDataResult> {
    if (query.category !== "courses") return this.unavailable(query.category);
    const offset = parseCursor(query.pagination.cursor);
    if (offset === null) return this.invalidCursor();
    try {
      const supabase = await createClient();
      let request = supabase
        .from("marketplace_courses")
        .select("id,title,description,category,instructor_name,duration_hours,format,price,currency,enrolment_open,location,media,created_at,updated_at", { count: "exact" })
        .eq("status", "published")
        .order(query.sort.field === "duration-asc" ? "duration_hours" : "created_at", {
          ascending: query.sort.field === "duration-asc",
        });
      if (query.query) request = request.ilike("title", `%${escapeLikePattern(query.query)}%`);
      if (query.location?.country) request = request.contains("location", { country: query.location.country });
      if (query.location?.city) request = request.contains("location", { city: query.location.city });
      if (query.filters.format) request = request.eq("format", query.filters.format);
      if (typeof query.filters.enrolmentOpen === "boolean") request = request.eq("enrolment_open", query.filters.enrolmentOpen);
      if (typeof query.filters.maxPrice === "number") request = request.lte("price", query.filters.maxPrice);
      if (query.createdAfter) request = request.gte("created_at", query.createdAfter);
      const { data, error, count } = await request.range(offset, offset + query.pagination.limit - 1);
      if (error) return this.error("Course discovery is temporarily unavailable.", error);
      const rows = (data ?? []) as unknown[];
      if (!rows.every(isPublicCourseRow)) return this.error("Course listing data is invalid.");
      const items = rows.map(mapCourse);
      return this.paginatedResult(query, items, count, offset);
    } catch (error) {
      return this.error("Course discovery is temporarily unavailable.", error);
    }
  }
  async digitalSolutions(
    query: DiscoveryQuery,
    _context: DiscoveryExecutionContext
  ): Promise<DiscoveryDataResult> {
    if (query.category !== "digital-solutions") return this.unavailable(query.category);
    const offset = parseCursor(query.pagination.cursor);
    if (offset === null) return this.invalidCursor();
    try {
      const supabase = await createClient();
      let request = supabase
        .from("public_professional_service_offerings")
        .select("id,title,description,category,subcategories,service_areas,pricing,availability,accepts_enquiries,published_at,created_at,updated_at", { count: "exact" })
        .or("category.eq.digital-solutions,category.ilike.%digital%")
        .order(query.sort.field === "oldest" ? "created_at" : "title", {
          ascending: query.sort.field === "oldest",
        });
      if (query.query) request = request.ilike("title", `%${escapeLikePattern(query.query)}%`);
      if (query.location?.country) request = request.contains("service_areas", [{ country: query.location.country }]);
      if (query.location?.city) request = request.contains("service_areas", [{ regions: [query.location.city] }]);
      if (query.createdAfter) request = request.gte("created_at", query.createdAfter);
      const { data, error, count } = await request.range(offset, offset + query.pagination.limit - 1);
      if (error) return this.error("Digital service discovery is temporarily unavailable.", error);
      const rows = (data ?? []) as unknown[];
      if (!rows.every(isPublicServiceOfferingRow)) return this.error("Digital service data is invalid.");
      const items = rows.map(mapDigitalSolution);
      return this.paginatedResult(query, items, count, offset);
    } catch (error) {
      return this.error("Digital service discovery is temporarily unavailable.", error);
    }
  }

  private paginatedResult(
    query: DiscoveryQuery,
    items: readonly DiscoveryItem[],
    count: number | null,
    offset: number
  ): DiscoveryDataResult {
    const hasMore = count !== null && count > offset + items.length;
    const pagination = {
      nextCursor: hasMore ? String(offset + query.pagination.limit) : null,
      isLastPage: !hasMore,
      totalCount: count,
      appliedLimit: query.pagination.limit,
    };
    const appliedFilters = {
      ...(query.query ? { query: query.query } : {}),
      ...(query.location ? { location: query.location } : {}),
      ...(query.createdAfter ? { createdAfter: query.createdAfter } : {}),
    };
    if (items.length === 0) {
      const result: DiscoveryEmpty = {
        kind: "empty",
        pagination,
        appliedFilters,
        appliedSort: query.sort.field,
        reason: "no-results",
      };
      return { data: result };
    }
    const result: DiscoverySuccess = {
      kind: "success",
      items,
      pagination,
      appliedFilters,
      appliedSort: query.sort.field,
    };
    return { data: result };
  }

  async count(category: DiscoveryCategory): Promise<DiscoveryCountResult> {
    return {
      kind: "error",
      totalCount: null,
      error: {
        kind: "error",
        code: "unsupported-category",
        message: `Counting ${category} records is not available.`,
        retryable: false,
      },
    };
  }

  private unavailable(category: DiscoveryCategory): DiscoveryDataResult {
    const result: DiscoveryError = {
      kind: "error",
      code: "service-error",
      message: `The ${category} directory is not available yet.`,
    };
    return {
      data: result,
      warnings: [
        {
          code: "partial-results",
          message: `No verified data source is connected for ${category}.`,
        },
      ],
    };
  }

  private empty(query: DiscoveryQuery): DiscoveryDataResult {
    const result: DiscoveryEmpty = {
      kind: "empty",
      pagination: {
        nextCursor: null,
        isLastPage: true,
        totalCount: 0,
        appliedLimit: query.pagination.limit,
      },
      appliedFilters: {},
      appliedSort: query.sort.field,
      reason: "no-results",
    };
    return { data: result };
  }

  private invalidCursor(): DiscoveryDataResult {
    const result: DiscoveryError = {
      kind: "error",
      code: "invalid-query",
      message: "The search page cursor is invalid. Restart your search.",
    };
    return { data: result };
  }

  private error(message: string, internal?: unknown): DiscoveryDataResult {
    if (internal !== undefined) {
      console.error("Discovery query failed", {
        error: internal instanceof Error ? internal.message : String(internal),
      });
    }
    const result: DiscoveryError = {
      kind: "error",
      code: "service-error",
      message,
    };
    return { data: result };
  }
}

function parseCursor(cursor: string | null): number | null {
  if (cursor === null) return 0;
  if (!/^(0|[1-9]\d*)$/.test(cursor)) return null;
  const offset = Number(cursor);
  return Number.isSafeInteger(offset) && offset <= MAX_CURSOR_OFFSET
    ? offset
    : null;
}

function isUuid(value: string): boolean {
  return /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(value);
}

function escapeLikePattern(value: string): string {
  return value.replace(/[\\%_]/g, "\\$&");
}

function locationFromJson(value: unknown): { country: string; city: string | null; latitude: null; longitude: null } | null {
  if (typeof value !== "object" || value === null) return null;
  const country = Reflect.get(value, "country");
  const city = Reflect.get(value, "city");
  if (typeof country !== "string" || country.length === 0) return null;
  return {
    country,
    city: typeof city === "string" && city.length > 0 ? city : null,
    latitude: null,
    longitude: null,
  };
}

function imageFromMedia(value: unknown): string | null {
  if (!Array.isArray(value)) return null;
  const first = value.find((item) =>
    typeof item === "string" ||
    (typeof item === "object" && item !== null && typeof Reflect.get(item, "url") === "string")
  );
  if (typeof first === "string") return first;
  if (typeof first === "object" && first !== null) {
    const url = Reflect.get(first, "url");
    return typeof url === "string" ? url : null;
  }
  return null;
}

function isPublicPropertyRow(value: unknown): value is PublicPropertyRow {
  if (typeof value !== "object" || value === null) return false;
  return (
    typeof Reflect.get(value, "id") === "string"
    && typeof Reflect.get(value, "title") === "string"
    && typeof Reflect.get(value, "description") === "string"
    && ["residential","commercial","land"].includes(String(Reflect.get(value, "property_type")))
    && ["sale","rent"].includes(String(Reflect.get(value, "listing_type")))
    && typeof Reflect.get(value, "created_at") === "string"
  );
}

function mapProperty(row: PublicPropertyRow): PropertyDiscoveryItem {
  return {
    id: row.id,
    category: "properties",
    title: row.title,
    description: row.description,
    imageUrl: imageFromMedia(row.media),
    location: locationFromJson(row.location),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    propertyType: row.property_type,
    listingType: row.listing_type,
    price: row.price,
    priceCurrency: row.currency,
    bedrooms: row.bedrooms,
    bathrooms: row.bathrooms,
    areaSqm: row.area_sqm,
  };
}

function isPublicCourseRow(value: unknown): value is PublicCourseRow {
  if (typeof value !== "object" || value === null) return false;
  return (
    typeof Reflect.get(value, "id") === "string"
    && typeof Reflect.get(value, "title") === "string"
    && typeof Reflect.get(value, "description") === "string"
    && typeof Reflect.get(value, "instructor_name") === "string"
    && ["online","physical","hybrid"].includes(String(Reflect.get(value, "format")))
    && typeof Reflect.get(value, "enrolment_open") === "boolean"
    && typeof Reflect.get(value, "created_at") === "string"
  );
}

function mapCourse(row: PublicCourseRow): CourseDiscoveryItem {
  return {
    id: row.id,
    category: "courses",
    title: row.title,
    description: row.description,
    imageUrl: imageFromMedia(row.media),
    location: locationFromJson(row.location),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    instructor: row.instructor_name,
    format: row.format,
    durationHours: row.duration_hours,
    enrolmentOpen: row.enrolment_open,
    price: row.price,
    priceCurrency: row.currency,
  };
}

function isPublicSupplierProductRow(value: unknown): value is PublicSupplierProductRow {
  if (typeof value !== "object" || value === null) return false;
  return (
    typeof Reflect.get(value, "id") === "string"
    && typeof Reflect.get(value, "title") === "string"
    && typeof Reflect.get(value, "description") === "string"
    && typeof Reflect.get(value, "category") === "string"
    && typeof Reflect.get(value, "delivers") === "boolean"
    && typeof Reflect.get(value, "created_at") === "string"
  );
}

function mapSupplierProduct(row: PublicSupplierProductRow): SupplierDiscoveryItem {
  return {
    id: row.id,
    category: "suppliers",
    title: row.title,
    description: row.description,
    imageUrl: imageFromMedia(row.media),
    location: locationFromJson(row.location),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    companyName: row.category,
    supplyCategories: [
      row.category,
      ...(row.subcategory ? [row.subcategory] : []),
    ],
    delivers: row.delivers,
  };
}

function isPublicProjectRow(value: unknown): value is PublicProjectRow {
  if (typeof value !== "object" || value === null) return false;
  return (
    typeof Reflect.get(value, "id") === "string"
    && typeof Reflect.get(value, "title") === "string"
    && typeof Reflect.get(value, "description") === "string"
    && typeof Reflect.get(value, "created_at") === "string"
  );
}

function mapProject(row: PublicProjectRow): ProjectDiscoveryItem {
  const expertise = Array.isArray(row.required_expertise)
    ? row.required_expertise.filter((value): value is string => typeof value === "string")
    : [];
  const category = row.category.toLowerCase();
  const division: ProjectDiscoveryItem["division"] =
    category.includes("digital") ? "digital-solutions"
      : category.includes("construction") ? "construction"
        : "engineering";
  return {
    id: row.id,
    category: "projects",
    title: row.title,
    description: row.description,
    imageUrl: null,
    location: locationFromJson(row.location),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    client: null,
    division,
    yearCompleted: null,
    tags: expertise,
  };
}

function mapDigitalSolution(row: PublicServiceOfferingRow): DigitalSolutionDiscoveryItem {
  const price = publicPrice(row.pricing);
  return {
    id: row.id,
    category: "digital-solutions",
    title: row.title,
    description: row.description,
    imageUrl: null,
    location: Array.isArray(row.service_areas)
      ? (() => {
          const area = row.service_areas.find((value): value is { country: string } =>
            typeof value === "object"
            && value !== null
            && typeof Reflect.get(value, "country") === "string"
          );
          return area
            ? { country: area.country, city: null, latitude: null, longitude: null }
            : null;
        })()
      : null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    solutionType: row.category,
    isPackage: false,
    priceFrom: price.amount,
    priceCurrency: price.currency,
  };
}

function isPublicProfessionalProfileRow(
  value: unknown
): value is PublicProfessionalProfileRow {
  if (typeof value !== "object" || value === null) return false;
  return (
    typeof Reflect.get(value, "id") === "string" &&
    typeof Reflect.get(value, "display_name") === "string" &&
    (typeof Reflect.get(value, "bio") === "string" ||
      Reflect.get(value, "bio") === null) &&
    (typeof Reflect.get(value, "country") === "string" ||
      Reflect.get(value, "country") === null) &&
    (typeof Reflect.get(value, "city") === "string" ||
      Reflect.get(value, "city") === null) &&
    typeof Reflect.get(value, "created_at") === "string" &&
    typeof Reflect.get(value, "updated_at") === "string"
  );
}

function mapProfile(row: PublicProfessionalProfileRow): ProfessionalDiscoveryItem {
  return {
    id: row.id,
    category: "professionals",
    title: row.display_name,
    description: row.bio ?? "",
    imageUrl: null,
    location:
      row.country === null
        ? null
        : {
            country: row.country,
            city: row.city,
            latitude: null,
            longitude: null,
          },
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    displayName: row.display_name,
    titleLabel: "Professional",
    credentials: [],
    verified: false,
    roles: ["professional"],
  };
}

function isPublicServiceOfferingRow(
  value: unknown
): value is PublicServiceOfferingRow {
  if (typeof value !== "object" || value === null) return false;
  return (
    typeof Reflect.get(value, "id") === "string" &&
    typeof Reflect.get(value, "user_id") === "string" &&
    typeof Reflect.get(value, "title") === "string" &&
    typeof Reflect.get(value, "description") === "string" &&
    typeof Reflect.get(value, "category") === "string" &&
    Array.isArray(Reflect.get(value, "service_areas")) &&
    typeof Reflect.get(value, "availability") === "string" &&
    typeof Reflect.get(value, "accepts_enquiries") === "boolean" &&
    typeof Reflect.get(value, "published_at") === "string" &&
    typeof Reflect.get(value, "created_at") === "string" &&
    typeof Reflect.get(value, "updated_at") === "string"
  );
}

function mapServiceOffering(
  row: PublicServiceOfferingRow
): ServiceDiscoveryItem {
  const firstArea = Array.isArray(row.service_areas)
    ? row.service_areas.find(
        (area): area is { country: string } =>
          typeof area === "object" &&
          area !== null &&
          typeof Reflect.get(area, "country") === "string"
      )
    : undefined;
  const price = publicPrice(row.pricing);

  return {
    id: row.id,
    category: "services",
    title: row.title,
    description: row.description,
    imageUrl: null,
    location: firstArea
      ? {
          country: firstArea.country,
          city: null,
          latitude: null,
          longitude: null,
        }
      : null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    division: divisionForServiceCategory(row.category),
    serviceType: row.category,
    acceptsEnquiries:
      row.accepts_enquiries &&
      row.availability !== "paused" &&
      row.availability !== "not-accepting",
    priceFrom: price.amount,
    priceCurrency: price.currency,
  };
}

function divisionForServiceCategory(
  category: string
): ServiceDiscoveryItem["division"] {
  if (
    [
      "engineering-design",
      "site-inspection",
      "quantity-surveying",
      "architecture-design",
      "structural-analysis",
      "surveying",
    ].includes(category)
  ) {
    return "engineering";
  }
  if (
    category === "construction-management" ||
    category === "project-management"
  ) {
    return "construction";
  }
  if (category === "digital-solutions") return "digital-solutions";
  if (category === "legal") return "legal";
  return "other";
}

function publicPrice(
  value: unknown
): { amount: number | null; currency: string | null } {
  if (typeof value !== "object" || value === null) {
    return { amount: null, currency: null };
  }
  const model = Reflect.get(value, "model");
  if (
    (model === "fixed" || model === "consultation") &&
    typeof Reflect.get(value, "amount") === "number" &&
    typeof Reflect.get(value, "currency") === "string"
  ) {
    return {
      amount: Reflect.get(value, "amount"),
      currency: Reflect.get(value, "currency"),
    };
  }
  const hint = Reflect.get(value, "minBudgetHint");
  if (
    model === "quotation-required" &&
    typeof hint === "object" &&
    hint !== null &&
    typeof Reflect.get(hint, "amount") === "number" &&
    typeof Reflect.get(hint, "currency") === "string"
  ) {
    return {
      amount: Reflect.get(hint, "amount"),
      currency: Reflect.get(hint, "currency"),
    };
  }
  return { amount: null, currency: null };
}
