import type { MetadataRoute } from "next";
import { locales } from "@/lib/i18n/locales";

const routes = [
  "",
  "/about",
  "/contact",
  "/search",
  "/discover",
  "/intelligence",
  "/services",
];

export default function sitemap(): MetadataRoute.Sitemap {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://buildcore.example.com";

  return routes.flatMap((route) =>
    locales.map((locale) => ({
      url: `${siteUrl}/${locale}${route}`,
      alternates: {
        languages: Object.fromEntries(
          locales.map((alternateLocale) => [
            alternateLocale,
            `${siteUrl}/${alternateLocale}${route}`,
          ])
        ),
      },
    }))
  );
}
