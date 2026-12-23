"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { GUIDES, USE_CASES } from "@/lib/use-cases";
import { useDict, useLocale } from "@/lib/i18n/client";
import { localePath, stripLocale } from "@/lib/i18n/config";

const LINKS = [...USE_CASES, ...GUIDES];
/** The marketing pages; polls, forms and accounts keep a short footer. */
const SHOWN_ON = new Set<string>(["/", "/templates", "/pricing", ...LINKS.map((u) => u.href)]);

/** Links to the use-case pages and guides, for visitors and for search engines. */
export function FooterGuides() {
  const d = useDict().footer;
  const locale = useLocale();
  const path = stripLocale(usePathname());
  const names = useDict().landing.pages;
  if (!SHOWN_ON.has(path)) return null;
  return (
    <nav
      aria-label={d.guides}
      className="mx-auto flex w-full max-w-6xl flex-wrap gap-x-5 gap-y-2 px-4 pb-6 text-sm text-muted-foreground sm:px-6"
    >
      {LINKS.map((u) => (
        <Link key={u.href} href={localePath(locale, u.href)} className="hover:text-foreground">
          {names[u.href]}
        </Link>
      ))}
    </nav>
  );
}
