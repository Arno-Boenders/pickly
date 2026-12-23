// Languages and the URL rules for them. Plain TypeScript with no imports, so
// next.config.ts can load it for the rewrites too.
//
// English lives at the root (/pricing), Dutch and French under a prefix
// (/nl/pricing, /fr/pricing), so search engines index each language. The
// app pages (polls, create, My polls…) are shared into mixed groups, so
// their plain URLs follow each visitor instead: the language they picked
// (a cookie), else their browser's first language, else English. Every page
// lives under src/app/[lang]; the rewrites in next.config.ts map the plain
// URLs onto it.

export const LOCALES = ["en", "nl", "fr"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "en";

export function isLocale(value: string | undefined | null): value is Locale {
  return (LOCALES as readonly string[]).includes(value ?? "");
}

/** Set by the language switcher, and by visiting a /nl or /fr page. */
export const LOCALE_COOKIE = "pickly_lang";

/** Each language in its own words, for the switcher. */
export const LOCALE_NAMES: Record<Locale, string> = {
  en: "English",
  nl: "Nederlands",
  fr: "Français",
};

/** For Intl date and number formatting, and og:locale. Belgian forms: that
 * is where most Dutch and French speakers on Pickly are. */
export const INTL_LOCALES: Record<Locale, string> = {
  en: "en-GB",
  nl: "nl-BE",
  fr: "fr-BE",
};

/** Top-level app pages whose plain URL follows the visitor's language.
 * /p/… (a poll and its results, edit and invite pages) is one too. */
export const APP_PAGES = [
  "create",
  "my-polls",
  "login",
  "reset-password",
  "results-email",
  "unsubscribe",
  "forget-email",
  "stats",
] as const;

/** Top-level paths that are not pages: route handlers outside [lang]. */
const NOT_PAGES = ["api", "mcp", "i", "_next", ...LOCALES];

/** One path segment: a marketing page (pricing, a guide…), or an unknown
 * path that should 404 in English. Files (anything with a dot) are left alone. */
const MARKETING_PAGE = `:page((?!(?:${[...NOT_PAGES, ...APP_PAGES].join("|")})$)[^./]+)`;
const APP_PAGE = `:page(${APP_PAGES.join("|")})`;

/** Where a URL lives in the given language: /pricing → /nl/pricing.
 * English has no prefix. */
export function localePath(locale: Locale, path: string): string {
  if (locale === DEFAULT_LOCALE) return path;
  return path === "/" ? `/${locale}` : `/${locale}${path}`;
}

/** The path without a language prefix: /nl/pricing → /pricing. */
export function stripLocale(path: string): string {
  const match = /^\/(en|nl|fr)(?=\/|$)/.exec(path);
  if (!match) return path;
  return path.slice(match[0].length) || "/";
}

/** Whether the plain URL of this path follows the visitor's language
 * (true) or is always English (false). Takes a path without prefix. */
export function isAppPath(path: string): boolean {
  if (path.startsWith("/p/")) return true;
  const first = path.split("/")[1] ?? "";
  return (APP_PAGES as readonly string[]).includes(first);
}

type Has = { type: "cookie" | "header"; key: string; value: string };
type Rule = { source: string; destination: string; has?: Has[] };

/** For next.config.ts: redirects and beforeFiles rewrites. */
export function localeRouting() {
  const others = LOCALES.filter((l) => l !== DEFAULT_LOCALE);
  const byCookie = (l: Locale): Has[] => [{ type: "cookie", key: LOCALE_COOKIE, value: l }];
  // The header's first language decides: "nl-BE,nl;q=0.9,en;q=0.8" → nl.
  const byBrowser = (l: Locale): Has[] => [{ type: "header", key: "accept-language", value: `${l}(?:[-_,;].*)?` }];

  // App pages: the cookie, else the browser, else English.
  const appRewrites: Rule[] = [];
  for (const [source, rest] of [["/p/:rest*", "/p/:rest*"], [`/${APP_PAGE}`, "/:page"]] as const) {
    for (const l of LOCALES) appRewrites.push({ source, has: byCookie(l), destination: `/${l}${rest}` });
    for (const l of others) appRewrites.push({ source, has: byBrowser(l), destination: `/${l}${rest}` });
    appRewrites.push({ source, destination: `/${DEFAULT_LOCALE}${rest}` });
  }

  const redirects = [
    // English has no prefix.
    { source: `/${DEFAULT_LOCALE}`, destination: "/", permanent: true },
    { source: `/${DEFAULT_LOCALE}/:rest*`, destination: "/:rest*", permanent: true },
    // Someone who picked Dutch or French gets the marketing pages in it too.
    // Not by browser language: search engines must see the English page.
    ...others.flatMap((l) => [
      { source: "/", has: byCookie(l), destination: `/${l}`, permanent: false },
      { source: `/${MARKETING_PAGE}`, has: byCookie(l), destination: `/${l}/:page`, permanent: false },
    ]),
  ];

  const rewrites: Rule[] = [
    ...appRewrites,
    { source: "/", destination: `/${DEFAULT_LOCALE}` },
    { source: `/${MARKETING_PAGE}`, destination: `/${DEFAULT_LOCALE}/:page` },
  ];

  return { redirects, rewrites };
}
