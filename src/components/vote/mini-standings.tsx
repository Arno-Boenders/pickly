"use client";

import { useEffect, useState } from "react";
import { Crown } from "lucide-react";
import { tallyVotes, type TallyResult } from "@/lib/voting/tally";
import type { Ballot, PollOption, PollType } from "@/lib/types";
import { useDict, useFmt, useLocale } from "@/lib/i18n/client";
import { formatStat } from "@/lib/i18n/stats";
import { optionLabel } from "@/lib/options";

/**
 * The top of the standings right under "Your vote is in", so a voter sees
 * how it's going without another tap. Fetched once, after their vote landed.
 */
export function MiniStandings({ pollId, pollType, options }: { pollId: string; pollType: PollType; options: PollOption[] }) {
  const [tally, setTally] = useState<TallyResult | null>(null);
  const dict = useDict();
  const d = dict.vote;
  const t = useFmt();
  const locale = useLocale();
  const label = (id: string, fallback: string) => {
    const option = options.find((o) => o.id === id);
    return option ? optionLabel(option, locale) : fallback;
  };

  useEffect(() => {
    let stale = false;
    fetch(`/api/polls/${pollId}/ballots`, { cache: "no-store" })
      .then((r) => (r.ok ? (r.json() as Promise<Ballot[]>) : null))
      .then((ballots) => {
        if (!stale && ballots) setTally(tallyVotes(pollType, options, ballots));
      })
      .catch(() => {});
    return () => {
      stale = true;
    };
  }, [pollId, pollType, options]);

  if (!tally || tally.ballotCount === 0) return null;
  const winners = new Set(tally.winnerOptionIds);
  return (
    <div className="swap-in w-full rounded-lg border border-border bg-background/40 p-3">
      <p className="mb-2 text-xs font-medium text-muted-foreground">
        {t(d.soFar, { count: tally.ballotCount })}
      </p>
      <ol className="flex flex-col gap-2">
        {tally.rows.slice(0, 3).map((row) => {
          const leading = winners.has(row.optionId);
          return (
            <li key={row.optionId} className="flex flex-col gap-1">
              <div className="flex items-center justify-between gap-2 text-sm">
                <span className="flex min-w-0 items-center gap-1.5 font-medium">
                  <span className="truncate">{label(row.optionId, row.title)}</span>
                  {leading && <Crown className="size-3.5 shrink-0 text-highlight-ink" aria-label={d.leading} />}
                </span>
                <span className="shrink-0 text-xs text-muted-foreground tabular-nums">{formatStat(row.count, dict.results.stats, locale)}</span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className={`h-full rounded-full ${leading ? "bg-highlight" : "bg-primary"}`}
                  style={{ width: `${Math.max(row.share * 100, 2)}%` }}
                />
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
