import en from "../../messages/en.json";
import sw from "../../messages/sw.json";
import fr from "../../messages/fr.json";
import ar from "../../messages/ar.json";
import pt from "../../messages/pt.json";
import es from "../../messages/es.json";
import { defaultLocale, type Locale } from "./locales";

export type Messages = typeof en;

const dictionaries = { en, sw, fr, ar, pt, es } satisfies Record<Locale, unknown>;

export function getMessages(locale: Locale): Messages {
  return dictionaries[locale] as unknown as Messages;
}

export function getNestedMessage(
  messages: Messages,
  key: string,
  fallbackLocale: Locale = defaultLocale
): string {
  const parts = key.split(".");
  let value: unknown = messages;
  for (const part of parts) {
    if (typeof value !== "object" || value === null || !(part in value)) {
      value = undefined;
      break;
    }
    value = (value as Record<string, unknown>)[part];
  }
  if (typeof value === "string") return value;

  const fallback = getMessages(fallbackLocale);
  let fallbackValue: unknown = fallback;
  for (const part of parts) {
    if (typeof fallbackValue !== "object" || fallbackValue === null || !(part in fallbackValue)) {
      return key;
    }
    fallbackValue = (fallbackValue as Record<string, unknown>)[part];
  }
  return typeof fallbackValue === "string" ? fallbackValue : key;
}

export function formatDate(value: string | number | Date, locale: Locale, timezone?: string): string {
  return new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: timezone,
  }).format(new Date(value));
}

export function formatNumber(value: number, locale: Locale): string {
  return new Intl.NumberFormat(locale).format(value);
}

export function formatCurrency(value: number, locale: Locale, currency = "KES"): string {
  return new Intl.NumberFormat(locale, { style: "currency", currency }).format(value);
}

export function formatPercent(value: number, locale: Locale): string {
  return new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 2 }).format(value);
}

export function formatRelativeTime(
  value: number,
  unit: Intl.RelativeTimeFormatUnit,
  locale: Locale
): string {
  return new Intl.RelativeTimeFormat(locale, { numeric: "auto" }).format(value, unit);
}

export function formatMeasurement(
  value: number,
  locale: Locale,
  unit: string
): string {
  return new Intl.NumberFormat(locale, { style: "unit", unit }).format(value);
}
