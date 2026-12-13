import { z } from "zod";

const locationSchema = z.object({
  country: z.string().trim().length(2).optional(),
  city: z.string().trim().max(120).optional(),
  region: z.string().trim().max(120).optional(),
}).strict();

const currencySchema = z.string().trim().length(3).regex(/^[A-Za-z]{3}$/).transform((value) => value.toUpperCase());

export interface MarketplacePropertyInput {
  readonly title: string;
  readonly description: string;
  readonly propertyType: "residential" | "commercial" | "land";
  readonly listingType: "sale" | "rent";
  readonly location: { country?: string; city?: string; region?: string };
  readonly price?: number;
  readonly currency?: string;
  readonly bedrooms?: number;
  readonly bathrooms?: number;
  readonly areaSqm?: number;
  readonly media?: readonly string[];
  readonly status?: "draft" | "published";
}

export function validateMarketplaceProperty(input: unknown):
  | { ok: true; data: MarketplacePropertyInput }
  | { ok: false; issues: readonly { path: string; message: string }[] } {
  const schema = z.object({
    title: z.string().trim().min(3).max(200),
    description: z.string().trim().min(10).max(5000),
    propertyType: z.enum(["residential", "commercial", "land"]),
    listingType: z.enum(["sale", "rent"]),
    location: locationSchema,
    price: z.number().int().nonnegative().optional(),
    currency: currencySchema.optional(),
    bedrooms: z.number().int().nonnegative().max(100).optional(),
    bathrooms: z.number().int().nonnegative().max(100).optional(),
    areaSqm: z.number().nonnegative().optional(),
    media: z.array(z.string().url()).max(20).optional(),
    status: z.enum(["draft", "published"]).optional(),
  }).strict().superRefine((value, ctx) => {
    if ((value.price !== undefined) !== (value.currency !== undefined)) {
      ctx.addIssue({ code: "custom", path: [value.price === undefined ? "price" : "currency"], message: "Price and currency must be provided together." });
    }
  });
  const result = schema.safeParse(input);
  if (!result.success) {
    return { ok: false, issues: result.error.issues.map((issue) => ({ path: issue.path.join("."), message: issue.message })) };
  }
  return { ok: true, data: result.data };
}

export interface MarketplaceCourseInput {
  readonly title: string;
  readonly description: string;
  readonly category: string;
  readonly instructorName: string;
  readonly durationHours?: number;
  readonly format: "online" | "physical" | "hybrid";
  readonly price?: number;
  readonly currency?: string;
  readonly enrolmentOpen: boolean;
  readonly location: { country?: string; city?: string; region?: string };
  readonly media?: readonly string[];
  readonly status?: "draft" | "published";
}

export function validateMarketplaceCourse(input: unknown):
  | { ok: true; data: MarketplaceCourseInput }
  | { ok: false; issues: readonly { path: string; message: string }[] } {
  const schema = z.object({
    title: z.string().trim().min(3).max(200),
    description: z.string().trim().min(10).max(5000),
    category: z.string().trim().min(1).max(64),
    instructorName: z.string().trim().min(1).max(120),
    durationHours: z.number().nonnegative().optional(),
    format: z.enum(["online", "physical", "hybrid"]),
    price: z.number().int().nonnegative().optional(),
    currency: currencySchema.optional(),
    enrolmentOpen: z.boolean(),
    location: locationSchema,
    media: z.array(z.string().url()).max(20).optional(),
    status: z.enum(["draft", "published"]).optional(),
  }).strict().superRefine((value, ctx) => {
    if ((value.price !== undefined) !== (value.currency !== undefined)) {
      ctx.addIssue({ code: "custom", path: [value.price === undefined ? "price" : "currency"], message: "Price and currency must be provided together." });
    }
  });
  const result = schema.safeParse(input);
  if (!result.success) {
    return { ok: false, issues: result.error.issues.map((issue) => ({ path: issue.path.join("."), message: issue.message })) };
  }
  return { ok: true, data: result.data };
}

export interface MarketplaceSupplierProductInput {
  readonly title: string;
  readonly description: string;
  readonly category: string;
  readonly subcategory?: string;
  readonly unitOfMeasure?: string;
  readonly price?: number;
  readonly currency?: string;
  readonly stockStatus: "in-stock" | "limited" | "out-of-stock" | "unknown";
  readonly stockQuantity?: number;
  readonly delivers: boolean;
  readonly location: { country?: string; city?: string; region?: string };
  readonly media?: readonly string[];
  readonly status?: "draft" | "published";
}

export function validateMarketplaceSupplierProduct(input: unknown):
  | { ok: true; data: MarketplaceSupplierProductInput }
  | { ok: false; issues: readonly { path: string; message: string }[] } {
  const schema = z.object({
    title: z.string().trim().min(3).max(200),
    description: z.string().trim().min(10).max(5000),
    category: z.string().trim().min(1).max(64),
    subcategory: z.string().trim().max(64).optional(),
    unitOfMeasure: z.string().trim().max(40).optional(),
    price: z.number().int().nonnegative().optional(),
    currency: currencySchema.optional(),
    stockStatus: z.enum(["in-stock", "limited", "out-of-stock", "unknown"]),
    stockQuantity: z.number().int().nonnegative().optional(),
    delivers: z.boolean(),
    location: locationSchema,
    media: z.array(z.string().url()).max(20).optional(),
    status: z.enum(["draft", "published"]).optional(),
  }).strict().superRefine((value, ctx) => {
    if ((value.price !== undefined) !== (value.currency !== undefined)) {
      ctx.addIssue({ code: "custom", path: [value.price === undefined ? "price" : "currency"], message: "Price and currency must be provided together." });
    }
  });
  const result = schema.safeParse(input);
  if (!result.success) {
    return { ok: false, issues: result.error.issues.map((issue) => ({ path: issue.path.join("."), message: issue.message })) };
  }
  return { ok: true, data: result.data };
}
