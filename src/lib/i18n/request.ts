import "server-only";
import { cookies, headers } from "next/headers";
import { DEFAULT_LOCALE, isLocale, LOCALE_COOKIE, type Locale } from "./config";

/**
 * The language a request is in, where the [lang] segment can't be read
 * (Server Actions, Route Handlers, Better Auth's callbacks): the page it came
 * from (/nl/… in the Referer), else the language the visitor picked, else
 * their browser's first language, else English. The same order the rewrites
 * in next.config.ts use, with the page first since it is what they saw.
 */
export function localeFrom(input: { cookie?: string | null; referer?: string | null; acceptLanguage?: string | null }): Locale {
  const fromPath = input.referer ? /^https?:\/\/[^/]+\/(en|nl|fr)(?:[/?#]|$)/.exec(input.referer)?.[1] : undefined;
  if (isLocale(fromPath)) return fromPath;
  if (isLocale(input.cookie)) return input.cookie;
  const first = input.acceptLanguage?.split(",")[0]?.trim().slice(0, 2).toLowerCase();
  return isLocale(first) ? first : DEFAULT_LOCALE;
}

/** localeFrom for a Fetch API request (Better Auth hands its callbacks one). */
export function localeFromRequest(request: Request | undefined): Locale {
  if (!request) return DEFAULT_LOCALE;
  const cookie = request.headers.get("cookie")?.match(new RegExp(`(?:^|;\\s*)${LOCALE_COOKIE}=([^;]*)`))?.[1];
  return localeFrom({ cookie, referer: request.headers.get("referer"), acceptLanguage: request.headers.get("accept-language") });
}

/** localeFrom for the current Server Action or Route Handler. */
export async function getRequestLocale(): Promise<Locale> {
  const [jar, h] = await Promise.all([cookies(), headers()]);
  return localeFrom({
    cookie: jar.get(LOCALE_COOKIE)?.value,
    referer: h.get("referer"),
    acceptLanguage: h.get("accept-language"),
  });
}
