import { fmt } from "@/lib/i18n/format";
import { getDictionary, getLocale } from "@/lib/i18n/server";

type RoundRow = { name: string; votes: number; out?: boolean; winner?: boolean };

const ROUNDS: { n: number; rows: RoundRow[]; note: "runoff1" | "runoff2" }[] = [
  {
    n: 1,
    rows: [
      { name: "Lupo Pizza", votes: 4 },
      { name: "Thai Corner", votes: 3 },
      { name: "Taverna Kreta", votes: 2, out: true },
    ],
    note: "runoff1",
  },
  {
    n: 2,
    rows: [
      { name: "Thai Corner", votes: 5, winner: true },
      { name: "Lupo Pizza", votes: 4 },
    ],
    note: "runoff2",
  },
];

/** A two-round instant runoff with nine voters, drawn as bars. */
export async function RunoffExample() {
  const locale = await getLocale();
  const d = (await getDictionary(locale)).landing;
  return (
    <div className="flex flex-col gap-4">
      {ROUNDS.map((round) => (
        <div key={round.n} className="rounded-xl border border-border bg-background p-5">
          <p className="text-sm font-semibold">{fmt(d.round, { n: round.n })}</p>
          <ul className="mt-3 flex flex-col gap-2">
            {round.rows.map((row) => (
              <li key={row.name} className="grid grid-cols-[7.5rem_1fr_1.5rem] items-center gap-3 text-sm">
                <span className={row.out ? "text-muted-foreground line-through" : "font-medium"}>{row.name}</span>
                <span className="h-2.5 overflow-hidden rounded-full bg-muted">
                  <span
                    className={`block h-full rounded-full ${row.winner ? "bg-highlight" : row.out ? "bg-border-strong" : "bg-primary"}`}
                    style={{ width: `${(row.votes / 9) * 100}%` }}
                  />
                </span>
                <span className="text-right font-semibold tabular-nums">{row.votes}</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-sm text-muted-foreground">{d[round.note]}</p>
        </div>
      ))}
    </div>
  );
}
