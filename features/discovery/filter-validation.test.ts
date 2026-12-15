import { describe, expect, it } from "vitest";
import { DISCOVERY_CATEGORIES } from "./types";
import { DISCOVERY_FILTERS_BY_CATEGORY } from "./filters";
import { validateFilters } from "./filter-validation";

describe("created-after discovery filter", () => {
  it("is available for every category and validates ISO dates", () => {
    for (const category of DISCOVERY_CATEGORIES) {
      expect(DISCOVERY_FILTERS_BY_CATEGORY[category]).toContainEqual(
        expect.objectContaining({ key: "createdAfter", type: "date" })
      );

      const result = validateFilters(category, { createdAfter: "2026-12-01" });
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.values.createdAfter).toBe("2026-12-01");
      }
    }
  });

  it("rejects malformed created-after values", () => {
    const result = validateFilters("services", { createdAfter: "not-a-date" });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.values.createdAfter).toBeUndefined();
      expect(result.issues).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            field: "createdAfter",
            code: "invalid-date",
          }),
        ])
      );
    }
  });
});
