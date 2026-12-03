"use client";

import { usePathname, useRouter } from "next/navigation";
import { addLocale, localeFromPathname, localeNames, locales } from "@/lib/i18n/locales";

export function LanguageSelector({ className = "" }: { className?: string }) {
  const pathname = usePathname();
  const router = useRouter();
  const current = localeFromPathname(pathname);

  return (
    <label className={`inline-flex items-center gap-2 ${className}`}>
      <span className="sr-only">Language</span>
      <select
        value={current}
        onChange={(event) => {
          const locale = event.target.value;
          if (!locales.includes(locale as (typeof locales)[number])) return;
          document.cookie = `buildcore_locale=${locale}; path=/; max-age=31536000; samesite=lax`;
          void fetch("/api/profile", {
            method: "PATCH",
            headers: {
              "Content-Type": "application/json",
              Accept: "application/json",
            },
            body: JSON.stringify({ preferredLanguage: locale }),
          }).catch(() => undefined);
          router.push(
            addLocale(`${pathname}${window.location.search}`, locale as (typeof locales)[number])
          );
        }}
        className="min-h-10 rounded-[4px] border border-[#C9CDD3] bg-white px-3 text-sm text-black"
        aria-label="Select language"
      >
        {locales.map((locale) => (
          <option key={locale} value={locale}>
            {localeNames[locale]}
          </option>
        ))}
      </select>
    </label>
  );
}
