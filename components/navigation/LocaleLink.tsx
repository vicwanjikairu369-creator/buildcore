"use client";

import Link, { type LinkProps } from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentProps } from "react";
import { addLocale, localeFromPathname } from "@/lib/i18n/locales";

type Props = Omit<ComponentProps<typeof Link>, "href"> & { href: string };

export function LocaleLink({ href, ...props }: Props & LinkProps) {
  const pathname = usePathname();
  const locale = localeFromPathname(pathname);
  const hrefWithLocale =
    href.startsWith("#") || /^https?:/.test(href)
      ? href
      : addLocale(href, locale);
  return <Link href={hrefWithLocale} {...props} />;
}
