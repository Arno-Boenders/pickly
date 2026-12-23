import type { MetadataRoute } from "next";
import { canonicalOrigin } from "@/lib/site-url";
import { GUIDES, USE_CASES } from "@/lib/use-cases";
import { LOCALES, localePath } from "@/lib/i18n/config";
import { SHOW_PRO } from "@/lib/show-pro";

type Entry = MetadataRoute.Sitemap[number];

/** Only the public pages; polls, results and account pages are noindex.
 * Each page is listed in every language, with the others as alternates. */
export default function sitemap(): MetadataRoute.Sitemap {
  const origin = canonicalOrigin();
  const url = (locale: (typeof LOCALES)[number], path: string) =>
    `${origin}${localePath(locale, path).replace(/^\/$/, "")}`;
  const page = (path: string, changeFrequency: Entry["changeFrequency"], priority: number): Entry[] =>
    LOCALES.map((locale) => ({
      url: url(locale, path),
      changeFrequency,
      priority,
      alternates: { languages: Object.fromEntries(LOCALES.map((l) => [l, url(l, path)])) },
    }));
  return [
    ...page("/", "monthly", 1),
    ...page("/templates", "monthly", 0.7),
    ...[...USE_CASES, ...GUIDES].flatMap((u) => page(u.href, "monthly", 0.7)),
    ...(SHOW_PRO ? page("/pricing", "monthly", 0.6) : []),
    ...page("/privacy", "yearly", 0.2),
    ...page("/terms", "yearly", 0.2),
    ...page("/contact", "yearly", 0.2),
  ];
}
