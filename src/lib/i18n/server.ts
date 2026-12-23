import "server-only";
import { lang } from "next/root-params";
import type { Metadata } from "next";
import { DEFAULT_LOCALE, isLocale, LOCALES, INTL_LOCALES, localePath, type Locale } from "./config";
import type { Dictionary } from "./dictionaries/en";

const dictionaries: Record<Locale, () => Promise<Dictionary>> = {
  en: () => import("./dictionaries/en").then((m) => m.en),
  nl: () => import("./dictionaries/nl").then((m) => m.nl),
  fr: () => import("./dictionaries/fr").then((m) => m.fr),
};

/** The page's language, from the [lang] segment. Server Components only:
 * Server Actions and Route Handlers can't read it (see getRequestLocale). */
export async function getLocale(): Promise<Locale> {
  const value = await lang();
  return isLocale(value) ? value : DEFAULT_LOCALE;
}

export async function getDictionary(locale?: Locale): Promise<Dictionary> {
  return dictionaries[locale ?? (await getLocale())]();
}

/**
 * Canonical and hreflang links for a marketing page that exists in every
 * language. `path` is the English path ("/", "/pricing").
 */
export function localeAlternates(locale: Locale, path: string): Metadata["alternates"] {
  return {
    canonical: localePath(locale, path),
    languages: {
      ...Object.fromEntries(LOCALES.map((l) => [INTL_LOCALES[l].slice(0, 2), localePath(l, path)])),
      "x-default": path,
    },
  };
}
