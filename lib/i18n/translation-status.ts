import type { Locale } from "./locales";

export type TranslationStatus = "foundation" | "partial";

export const translationStatus: Record<Locale, TranslationStatus> = {
  en: "foundation",
  sw: "foundation",
  fr: "foundation",
  ar: "foundation",
  pt: "foundation",
  es: "foundation",
};

export function isTranslationAvailable(locale: Locale): boolean {
  return translationStatus[locale] === "foundation";
}
