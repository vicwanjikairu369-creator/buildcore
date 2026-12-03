import { describe, expect, it } from "vitest";
import en from "../../messages/en.json";
import sw from "../../messages/sw.json";
import fr from "../../messages/fr.json";
import ar from "../../messages/ar.json";
import pt from "../../messages/pt.json";
import es from "../../messages/es.json";
import {
  addLocale,
  isLocale,
  localeDirection,
  localeFromPathname,
  stripLocale,
} from "./locales";
import { formatCurrency, formatNumber } from "./messages";

function leafKeys(value: unknown, prefix = ""): string[] {
  if (typeof value !== "object" || value === null) return prefix ? [prefix] : [];
  return Object.entries(value).flatMap(([key, child]) =>
    leafKeys(child, prefix ? `${prefix}.${key}` : key)
  );
}

describe("locale routing helpers", () => {
  it("recognizes supported locales", () => {
    expect(isLocale("ar")).toBe(true);
    expect(isLocale("zz")).toBe(false);
  });

  it("adds and removes locale prefixes without changing the page path", () => {
    expect(addLocale("/dashboard?tab=enquiries", "fr")).toBe(
      "/fr/dashboard?tab=enquiries"
    );
    expect(stripLocale("/ar/services/item")).toBe("/services/item");
  });

  it("detects the route locale and falls back to English", () => {
    expect(localeFromPathname("/sw/dashboard")).toBe("sw");
    expect(localeFromPathname("/dashboard")).toBe("en");
  });

  it("uses RTL only for Arabic", () => {
    expect(localeDirection("ar")).toBe("rtl");
    expect(localeDirection("en")).toBe("ltr");
  });
});

describe("initial translation dictionaries", () => {
  it("has the same customer-facing key structure for all six locales", () => {
    const expected = leafKeys(en).sort();
    for (const dictionary of [sw, fr, ar, pt, es]) {
      expect(leafKeys(dictionary).sort()).toEqual(expected);
    }
  });

  it("does not mix unsupported locale identifiers in formatting helpers", () => {
    expect(formatNumber(1234567, "en")).toContain("1");
    expect(formatCurrency(10000, "en", "KES")).toContain("10,000");
  });
});
