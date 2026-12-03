"use client";

import { usePathname } from "next/navigation";
import { localeFromPathname } from "./locales";
import { getMessages, getNestedMessage, type Messages } from "./messages";

export function useLocale() {
  const pathname = usePathname();
  return localeFromPathname(pathname);
}

export function useTranslation() {
  const locale = useLocale();
  const messages = getMessages(locale);
  return {
    locale,
    messages,
    t: (key: string) => getNestedMessage(messages, key, "en"),
  };
}

export function withLocalePath(pathname: string, locale: Messages extends never ? never : string): string {
  const clean = pathname.startsWith("/") ? pathname : `/${pathname}`;
  if (/^\/(?:en|sw|fr|ar|pt|es)(?:\/|$)/.test(clean)) return clean;
  return clean === "/" ? `/${locale}` : `/${locale}${clean}`;
}
