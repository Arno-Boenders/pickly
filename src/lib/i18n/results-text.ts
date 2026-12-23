import type { TallyResult, TallyRow } from "@/lib/voting/tally";
import type { PollOption } from "@/lib/types";
import { optionLabel } from "@/lib/options";
import type { Locale } from "./config";
import { DICTIONARIES } from "./dictionaries";
import { fmt } from "./format";
import { formatStat } from "./stats";

/**
 * The pieces every results text needs, in one language: option names (date
 * options are stored in English), stats, the vote count and the "none of
 * these" line. For the copied summary, the share image and the closing email.
 */
export function resultsText(locale: Locale, options: Pick<PollOption, "metadata">[] & { id?: string }[]) {
  const d = DICTIONARIES[locale].results;
  const metadataOf = new Map(
    (options as { id?: string; metadata: PollOption["metadata"] }[]).flatMap((o) => (o.id ? [[o.id, o.metadata] as const] : [])),
  );
  const datesOnly = options.every((o) => o.metadata.kind === "date" || o.metadata.kind === "time");
  const t = (template: string, values: Record<string, string | number>) => fmt(template, values, locale);
  return {
    d,
    t,
    title: (row: Pick<TallyRow, "optionId" | "title">) => {
      const metadata = metadataOf.get(row.optionId);
      return metadata ? optionLabel({ title: row.title, metadata }, locale) : row.title;
    },
    stat: (row: TallyRow) => formatStat(row.count, d.stats, locale),
    votes: (count: number) => t(d.votes, { count }),
    none: (tally: TallyResult) =>
      tally.noneCount ? t(datesOnly ? d.noneDates : d.none, { count: tally.noneCount }) : null,
    join: (names: string[]) =>
      names.length <= 2 ? names.join(` ${d.and} `) : `${names.slice(0, -1).join(", ")} ${d.and} ${names.at(-1)}`,
  };
}
