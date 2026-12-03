export const locales = ["en", "sw", "fr", "ar", "pt", "es"] as const;

export type Locale = (typeof locales)[number];

export const localeNames: Record<Locale, string> = {
  en: "English",
  sw: "Kiswahili",
  fr: "Français",
  ar: "العربية",
  pt: "Português",
  es: "Español",
};

export const defaultLocale: Locale = "en";

export function isLocale(value: string | undefined | null): value is Locale {
  return locales.includes(value as Locale);
}

export function localeDirection(locale: Locale): "ltr" | "rtl" {
  return locale === "ar" ? "rtl" : "ltr";
}

export function localeFromPathname(pathname: string): Locale {
  const segment = pathname.split("/")[1];
  return isLocale(segment) ? segment : defaultLocale;
}

export function stripLocale(pathname: string): string {
  const segment = pathname.split("/")[1];
  if (!isLocale(segment)) return pathname;
  const stripped = pathname.slice(segment.length + 1);
  return stripped.startsWith("/") ? stripped : `/${stripped}`;
}

export function addLocale(pathname: string, locale: Locale): string {
  const cleanPath = stripLocale(pathname || "/");
  return cleanPath === "/" ? `/${locale}` : `/${locale}${cleanPath}`;
}
