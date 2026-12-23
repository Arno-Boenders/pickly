import type { TallyResult } from "@/lib/voting/tally";
import type { PollOption } from "@/lib/types";
import type { Locale } from "@/lib/i18n/config";
import { resultsText } from "@/lib/i18n/results-text";

/** Rows a summary lists before "…and N more"; group chats like it short. */
const LISTED = 5;

/**
 * The results as a few lines of plain text, for pasting into the group chat:
 * the question, the outcome, the standings and a link back.
 */
export function resultsSummary({
  title,
  tally,
  options,
  closed,
  url,
  locale = "en",
}: {
  title: string;
  tally: TallyResult;
  options: Pick<PollOption, "id" | "metadata">[] | Pick<PollOption, "metadata">[];
  closed: boolean;
  url: string;
  /** English by default: the MCP tools hand it to the assistant. */
  locale?: Locale;
}): string {
  if (locale !== "en") return localizedSummary({ title, tally, options, closed, url, locale });
  const votes = `${tally.ballotCount} ${tally.ballotCount === 1 ? "vote" : "votes"}`;
  const winners = tally.rows.filter((r) => tally.winnerOptionIds.includes(r.optionId));

  const outcome =
    tally.ballotCount === 0
      ? "No votes yet."
      : winners.length > 1
        ? `It's a tie between ${joinTitles(winners.map((r) => r.title))} (${votes}${closed ? "" : " so far"}).`
        : winners[0]
          ? closed
            ? `${winners[0].title} won (${votes}).`
            : `${winners[0].title} is in the lead (${votes} so far).`
          : `${votes} so far.`;

  const standings =
    tally.ballotCount === 0
      ? []
      : [
          ...tally.rows.slice(0, LISTED).map((r) => `${r.rank}. ${r.title} (${r.stat})`),
          ...(tally.rows.length > LISTED ? [`…and ${tally.rows.length - LISTED} more`] : []),
        ];

  const none = noneOfTheseLine(tally, options);

  return [
    title,
    outcome,
    "",
    ...standings,
    ...(none ? [none] : []),
    ...(standings.length || none ? [""] : []),
    `Results: ${url}`,
  ].join("\n");
}

/**
 * "2 people can't make any of these." for the Pick several voters who said
 * none of the options work, worded for dates when every option is a date or
 * a time. Null when nobody did.
 */
export function noneOfTheseLine(
  tally: TallyResult,
  options: Pick<PollOption, "metadata">[],
): string | null {
  const none = tally.noneCount ?? 0;
  if (none === 0) return null;
  const datesOnly = options.every((o) => o.metadata.kind === "date" || o.metadata.kind === "time");
  return `${none === 1 ? "1 person" : `${none} people`} ${
    datesOnly ? "can't make any of these." : "said none of these work for them."
  }`;
}

function localizedSummary({
  title,
  tally,
  options,
  closed,
  url,
  locale,
}: {
  title: string;
  tally: TallyResult;
  options: Pick<PollOption, "metadata">[];
  closed: boolean;
  url: string;
  locale: Locale;
}): string {
  const r = resultsText(locale, options);
  const w = r.d.share;
  const votes = r.votes(tally.ballotCount);
  const winners = tally.rows.filter((row) => tally.winnerOptionIds.includes(row.optionId));
  const outcome =
    tally.ballotCount === 0
      ? w.noVotes
      : winners.length > 1
        ? r.t(closed ? w.tie : w.tieSoFar, { names: r.join(winners.map(r.title)), votes })
        : winners[0]
          ? r.t(closed ? w.won : w.leading, { title: r.title(winners[0]), votes })
          : r.t(w.soFar, { votes });
  const standings =
    tally.ballotCount === 0
      ? []
      : [
          ...tally.rows.slice(0, LISTED).map((row) => `${row.rank}. ${r.title(row)} (${r.stat(row)})`),
          ...(tally.rows.length > LISTED ? [r.t(w.more, { count: tally.rows.length - LISTED })] : []),
        ];
  const none = r.none(tally);
  return [
    title,
    outcome,
    "",
    ...standings,
    ...(none ? [none] : []),
    ...(standings.length || none ? [""] : []),
    r.t(w.link, { url }),
  ].join("\n");
}

function joinTitles(titles: string[]): string {
  return titles.length <= 2 ? titles.join(" and ") : `${titles.slice(0, -1).join(", ")} and ${titles.at(-1)}`;
}
