import { describe, expect, it } from "vitest";
import {
  validateMarketplaceProperty,
  validateMarketplaceCourse,
  validateMarketplaceSupplierProduct,
} from "./marketplace-validation";

describe("Marketplace listing validation", () => {
  it("accepts a complete property listing", () => {
    expect(validateMarketplaceProperty({
      title: "Three bedroom apartment",
      description: "A real apartment listing submitted for public publication.",
      propertyType: "residential",
      listingType: "rent",
      location: { country: "KE", city: "Nairobi" },
      price: 120000,
      currency: "KES",
      bedrooms: 3,
      bathrooms: 2,
      areaSqm: 140,
      status: "draft",
    }).ok).toBe(true);
  });

  it("rejects property price without currency", () => {
    expect(validateMarketplaceProperty({
      title: "Commercial plot",
      description: "A genuine commercial plot with no currency disclosed.",
      propertyType: "land",
      listingType: "sale",
      location: { country: "KE" },
      price: 5000000,
    }).ok).toBe(false);
  });

  it("accepts a course and supplier listing", () => {
    expect(validateMarketplaceCourse({
      title: "Construction safety fundamentals",
      description: "A real professional development course.",
      category: "construction",
      instructorName: "BuildCore Training",
      durationHours: 12,
      format: "online",
      price: 50,
      currency: "USD",
      enrolmentOpen: true,
      location: { country: "KE" },
    }).ok).toBe(true);
    expect(validateMarketplaceSupplierProduct({
      title: "Cement 50kg",
      description: "Portland cement supplied in genuine trade units.",
      category: "cement",
      subcategory: "portland",
      unitOfMeasure: "bag",
      price: 850,
      currency: "KES",
      stockStatus: "in-stock",
      stockQuantity: 500,
      delivers: true,
      location: { country: "KE", city: "Nairobi" },
    }).ok).toBe(true);
  });

  it("rejects server-controlled and unknown fields", () => {
    expect(validateMarketplaceProperty({
      title: "Residential house",
      description: "A residential listing submitted through the validation boundary.",
      propertyType: "residential",
      listingType: "sale",
      location: { country: "KE" },
      ownerId: "00000000-0000-4000-8000-000000000001",
    }).ok).toBe(false);
  });
});
