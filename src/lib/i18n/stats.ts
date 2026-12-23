import type { StatCount } from "@/lib/voting/tally";
import { INTL_LOCALES, type Locale } from "./config";
import type { Dictionary } from "./dictionaries/en";
import { fmt } from "./format";

/** A results row's stat ("11 pts", "4,2 gem.") in the page's language. */
export function formatStat(count: StatCount, words: Dictionary["results"]["stats"], locale: Locale): string {
  switch (count.kind) {
    case "points":
    case "likes":
    case "picks":
      return fmt(words[count.kind], { count: count.n }, locale);
    case "average":
      return count.n === null
        ? words.noRatings
        : fmt(words.average, { n: count.n.toLocaleString(INTL_LOCALES[locale], { minimumFractionDigits: 1, maximumFractionDigits: 1 }) }, locale);
    case "availability":
      return fmt(count.maybe > 0 ? words.yesMaybe : words.yes, { yes: count.yes, maybe: count.maybe }, locale);
  }
}
