"use client";

import { Crown } from "lucide-react";
import { VoterAvatar } from "@/components/voter-avatar";
import { useDict, useFmt } from "@/lib/i18n/client";

/** What a group sees after voting, drawn with the real pieces: the live
 * badge, bars, the crown and, on polls that show who voted, initials. */
const ROWS = [
  { title: "Taverna Kreta", points: 11, share: 1, voters: [["Noor Haddad", "1"], ["Sam", "1"], ["Jules", "2"]] },
  { title: "Thai Corner", points: 8, share: 0.73, voters: [["Jules", "1"], ["Sam", "2"]] },
  { title: "Bar Tapas", points: 6, share: 0.55, voters: [["Noor Haddad", "2"], ["Sam", "3"]] },
] as const;

export function ResultsPreview() {
  const d = useDict().resultsPreview;
  const t = useFmt();
  return (
    <div className="flex w-full max-w-sm flex-col gap-3" aria-label={d.label}>
      <div className="flex items-center gap-3 text-sm text-muted-foreground">
        <span className="inline-flex items-center gap-1.5 rounded-sm bg-highlight-wash px-2 py-1 text-xs font-semibold text-highlight-ink">
          <span className="relative flex size-2">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-highlight opacity-60" />
            <span className="relative inline-flex size-2 rounded-full bg-highlight" />
          </span>
          {d.live}
        </span>
        {d.votes}
      </div>
      <ol className="flex flex-col gap-2">
        {ROWS.map((row, i) => (
          <li
            key={row.title}
            className={`rounded-xl border bg-surface p-3 shadow-[var(--shadow-raised)] ${i === 0 ? "border-highlight/60" : "border-border"}`}
          >
            <div className="flex items-center justify-between gap-2 text-sm">
              <span className="flex items-center gap-1.5 font-medium">
                {row.title}
                {i === 0 && <Crown className="size-4 text-highlight-ink" aria-label={d.leading} />}
              </span>
              <span className="font-semibold tabular-nums">{t(d.points, { count: row.points })}</span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted">
              <div className={`h-full rounded-full ${i === 0 ? "bg-highlight" : "bg-primary"}`} style={{ width: `${row.share * 100}%` }} />
            </div>
            <div className="mt-2 flex gap-1.5">
              {row.voters.map(([name, rank]) => (
                <VoterAvatar key={name} name={name} badge={rank} size="sm" />
              ))}
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
