"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { cn } from "cn";
import { useDict, useLocale } from "@/lib/i18n/client";
import {
  isAppPath,
  LOCALE_COOKIE,
  LOCALE_NAMES,
  LOCALES,
  localePath,
  stripLocale,
  type Locale,
} from "@/lib/i18n/config";

const ONE_YEAR = 60 * 60 * 24 * 365;

function rememberLocale(locale: Locale) {
  document.cookie = `${LOCALE_COOKIE}=${locale}; path=/; max-age=${ONE_YEAR}; samesite=lax`;
}

function cookieLocale(): string | undefined {
  return document.cookie.match(new RegExp(`(?:^|; )${LOCALE_COOKIE}=([^;]*)`))?.[1];
}

/**
 * EN · NL · FR. Real links (search engines follow them to the other
 * languages); a click also remembers the choice in a cookie, which the
 * plain app URLs (/p/…, /create) follow. Those stay on their plain URL, so
 * the address bar still holds the link to share.
 */
export function LanguageSwitcher() {
  const current = useLocale();
  const d = useDict().nav;
  const pathname = usePathname();
  const path = stripLocale(pathname);
  const prefixed = path !== pathname;

  // Arriving on a /nl or /fr page counts as picking that language, so the
  // poll you create next opens in it too.
  useEffect(() => {
    if (prefixed && cookieLocale() !== current) rememberLocale(current);
  }, [prefixed, current]);

  return (
    <nav aria-label={d.language} className="inline-flex rounded-md bg-muted p-0.5">
      {LOCALES.map((locale) => {
        const active = locale === current;
        return (
          <a
            key={locale}
            href={localePath(locale, path)}
            hrefLang={locale}
            lang={locale}
            title={LOCALE_NAMES[locale]}
            aria-label={LOCALE_NAMES[locale]}
            aria-current={active ? "true" : undefined}
            onClick={(e) => {
              e.preventDefault();
              rememberLocale(locale);
              // App pages stay on their plain URL. A full load: each
              // language has its own root layout. (The query is read here,
              // not with useSearchParams, so prerendered pages stay static.)
              const target = isAppPath(path) ? path : localePath(locale, path);
              window.location.assign(target + window.location.search + window.location.hash);
            }}
            className={cn(
              "flex h-7 items-center rounded-sm px-2 text-xs font-medium text-muted-foreground uppercase transition-colors hover:text-foreground",
              active && "bg-surface text-foreground shadow-[var(--shadow-raised)]",
            )}
          >
            {locale}
          </a>
        );
      })}
    </nav>
  );
}
