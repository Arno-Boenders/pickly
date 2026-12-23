import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { sql } from "drizzle-orm";
import { getDb } from "@/db";
import { adminEmails, isAdmin } from "@/lib/admin";
import { flushAnalytics } from "@/lib/analytics";
import { getUser } from "@/lib/auth";
import { getProOnly } from "@/lib/plan-features";
import { PlanFeatureSwitches } from "@/components/plan-feature-switches";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Stats",
  robots: { index: false, follow: false },
};

const RANGES = [7, 30, 90, 365] as const;

/**
 * What each map feature would be on Google Maps Platform, to weigh switching
 * to it: Google's terms don't let its places sit on another map, so it would
 * replace the map as well as the search. Free calls per month as listed on
 * developers.google.com/maps/billing-and-pricing/pricing in November 2026.
 */
const GOOGLE_EQUIVALENTS = [
  { name: "map_shown", label: "Maps shown", sku: "Dynamic Maps", free: 10_000 },
  { name: "place_search", label: "Place searches", sku: "Autocomplete", free: 10_000 },
  { name: "place_nearby", label: "Category lists on the map", sku: "Nearby Search", free: 5_000 },
  { name: "place_lookup", label: "Taps on the map", sku: "Geocoding", free: 10_000 },
];

type Row = { label: string | null; n: number; visitors?: number };

type AssistantRow = { assistant: string | null; connections: number; polls: number; other_calls: number; failed: number };

type Audience = {
  visitors_in: number;
  visitors_out: number;
  accounts: number;
  polls_in: number;
  polls_out: number;
  polls_assistant: number;
  votes_in: number;
  votes_out: number;
};

export default async function StatsPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const user = await getUser();
  // A 404 rather than a sign-in prompt: nobody else needs to know it exists.
  if (!user || !isAdmin(user)) notFound();

  const { days: rawDays } = await searchParams;
  const days = RANGES.find((d) => String(d) === rawDays) ?? 30;
  const since = sql`now() - make_interval(days => ${days})`;
  const db = getDb();

  // Events wait in a buffer until the daily flush; bring in today's first.
  await flushAnalytics().catch((error) => console.error("[stats] analytics flush failed", error));

  // The admins' own use is left out: events while signed in, and everything
  // the same browser on the same connection did that day (the visitor hash is
  // per day), which catches looking around signed out.
  const admins = sql`(select id from users where lower(email) = any(string_to_array(${adminEmails().join(",")}, ',')))`;
  const notMine = (table: string) => {
    const t = sql.raw(table);
    return sql`(${t}.user_id is null or ${t}.user_id not in ${admins}) and not exists (
      select 1 from analytics_events mine
      where mine.user_id in ${admins} and mine.visitor = ${t}.visitor and mine.created_at::date = ${t}.created_at::date)`;
  };
  const inRange = sql`created_at > ${since} and ${notMine("analytics_events")}`;

  // Unique visitors are per day (the hash changes daily), so a range's total
  // is the sum of each day's, like "visits".
  const visitorDays = sql`count(distinct (visitor, created_at::date))::int`;
  const grouped = (name: string, label: ReturnType<typeof sql>, limit = 15) =>
    db
      .execute<Row>(sql`
        select ${label} as label, count(*)::int as n, ${visitorDays} as visitors
        from analytics_events
        where name = ${name} and ${inRange}
        group by 1 order by n desc limit ${limit}`)
      .then((r) => r.rows);

  const [excluded, totals, daily, pages, clicks, startersOpened, startersCreated, pollTypes, optionKinds, referrers, devices, countries, campaigns, mapUse, mapsShown, placeOptions, placeClicks, audience, assistants, assistantTools] =
    await Promise.all([
      db
        .execute<{ n: number }>(sql`
          select count(*)::int as n from analytics_events
          where created_at > ${since} and not (${notMine("analytics_events")})`)
        .then((r) => r.rows[0].n),
      db
        .execute<{ views: number; visitors: number; polls: number; votes: number }>(sql`
          select
            count(*) filter (where name = 'pageview')::int as views,
            count(distinct (visitor, created_at::date)) filter (where name = 'pageview')::int as visitors,
            count(*) filter (where name = 'poll_created')::int as polls,
            count(*) filter (where name = 'vote_cast' and not (props->>'updated')::boolean)::int as votes
          from analytics_events where ${inRange}`)
        .then((r) => r.rows[0]),
      db
        .execute<{ day: string; views: number; visitors: number }>(sql`
          select to_char(d, 'YYYY-MM-DD') as day,
            count(e.id)::int as views,
            count(distinct e.visitor)::int as visitors
          from generate_series((now() - make_interval(days => ${days - 1}))::date, now()::date, '1 day') d
          left join analytics_events e on e.name = 'pageview' and e.created_at::date = d and ${notMine("e")}
          group by d order by d`)
        .then((r) => r.rows),
      grouped("pageview", sql`path`, 20),
      db
        .execute<Row & { kind: string; path: string }>(sql`
          select props->>'target' as label, props->>'kind' as kind, path, count(*)::int as n
          from analytics_events
          where name = 'click' and ${inRange}
          group by 1, 2, 3 order by n desc limit 30`)
        .then((r) => r.rows),
      db
        .execute<Row>(sql`
          select props->>'starter' as label, count(*)::int as n
          from analytics_events
          where name = 'pageview' and path = '/create' and props ? 'starter' and ${inRange}
          group by 1`)
        .then((r) => r.rows),
      grouped("poll_created", sql`props->>'source'`, 50),
      grouped("poll_created", sql`props->>'poll_type'`),
      grouped("poll_created", sql`props->>'option_kind'`),
      db
        .execute<Row>(sql`
          select referrer as label, count(*)::int as n, ${visitorDays} as visitors
          from analytics_events
          where name = 'pageview' and referrer is not null and ${inRange}
          group by 1 order by visitors desc limit 15`)
        .then((r) => r.rows),
      grouped("pageview", sql`device`),
      grouped("pageview", sql`country`),
      grouped("pageview", sql`props->>'utm_source'`),
      // Always reaches back 30 days, to hold against Google's monthly allowances.
      db
        .execute<{ name: string; n: number; visitors: number; last30: number; empty: number }>(sql`
          select name,
            count(*) filter (where created_at > ${since})::int as n,
            count(distinct (visitor, created_at::date)) filter (where created_at > ${since})::int as visitors,
            count(*) filter (where created_at > now() - interval '30 days')::int as last30,
            count(*) filter (where created_at > ${since} and (props->>'results')::int = 0)::int as empty
          from analytics_events
          where name in ('map_shown', 'place_search', 'place_nearby', 'place_lookup')
            and created_at > now() - make_interval(days => ${Math.max(days, 30)})
            and ${notMine("analytics_events")}
          group by name`)
        .then((r) => r.rows),
      grouped("map_shown", sql`props->>'map'`),
      // Assistants can't search for a pin, so their polls would only blur this.
      db
        .execute<{ places: number; pinned: number }>(sql`
          select coalesce(sum((props->>'places')::int), 0)::int as places,
            coalesce(sum((props->>'pinned_places')::int), 0)::int as pinned
          from analytics_events
          where name = 'poll_created' and path is distinct from '/mcp' and ${inRange}`)
        .then((r) => r.rows[0]),
      db
        .execute<Row>(sql`
          select props->>'target' as label, count(*)::int as n
          from analytics_events
          where name = 'click' and props->>'target' in ('Open in Maps', 'Show distances') and ${inRange}
          group by 1`)
        .then((r) => r.rows),
      // A visitor signed in at any point that day counts as signed in.
      db
        .execute<Audience>(sql`
          with events as (
            select name, path, props, user_id, visitor, created_at::date as day
            from analytics_events where ${inRange}
          ), visits as (
            select bool_or(user_id is not null) as signed_in
            from events where name = 'pageview' group by visitor, day
          )
          select
            (select count(*) filter (where signed_in) from visits)::int as visitors_in,
            (select count(*) filter (where not signed_in) from visits)::int as visitors_out,
            (select count(distinct user_id) from events)::int as accounts,
            (select count(*) from events where name = 'poll_created' and user_id is not null)::int as polls_in,
            (select count(*) from events where name = 'poll_created' and user_id is null and path is distinct from '/mcp')::int as polls_out,
            (select count(*) from events where name = 'poll_created' and path = '/mcp')::int as polls_assistant,
            (select count(*) from events where name = 'vote_cast' and not (props->>'updated')::boolean and user_id is not null)::int as votes_in,
            (select count(*) from events where name = 'vote_cast' and not (props->>'updated')::boolean and user_id is null)::int as votes_out`)
        .then((r) => r.rows[0]),
      db
        .execute<AssistantRow>(sql`
          select props->>'assistant' as assistant,
            count(*) filter (where name = 'mcp_connect')::int as connections,
            count(*) filter (where name = 'mcp_tool' and props->>'tool' = 'create_poll' and (props->>'ok')::boolean)::int as polls,
            count(*) filter (where name = 'mcp_tool' and props->>'tool' <> 'create_poll' and (props->>'ok')::boolean)::int as other_calls,
            count(*) filter (where name = 'mcp_tool' and not (props->>'ok')::boolean)::int as failed
          from analytics_events
          where name in ('mcp_connect', 'mcp_tool') and ${inRange}
          group by 1 order by polls desc, connections desc limit 15`)
        .then((r) => r.rows),
      grouped("mcp_tool", sql`props->>'tool'`),
    ]);

  // Opened vs created per built-in template, most created first.
  const opened = new Map(startersOpened.map((r) => [r.label, r.n]));
  const created = new Map(
    startersCreated.filter((r) => r.label?.startsWith("starter:")).map((r) => [r.label!.slice(8), r.n]),
  );
  const starterIds = [...new Set([...opened.keys(), ...created.keys()])].filter((id): id is string => Boolean(id));
  const starters = starterIds
    .map((id) => ({ id, opened: opened.get(id) ?? 0, created: created.get(id) ?? 0 }))
    .sort((a, b) => b.created - a.created || b.opened - a.opened);
  const sources = startersCreated.map((r) => ({
    label: r.label?.startsWith("starter:") ? "A built-in template" : r.label === "template" ? "Own template" : "Blank",
    n: r.n,
  }));
  const bySource = [...sources.reduce((m, r) => m.set(r.label, (m.get(r.label) ?? 0) + r.n), new Map<string, number>())]
    .map(([label, n]) => ({ label, n }))
    .sort((a, b) => b.n - a.n);

  const mapCount = (name: string) => mapUse.find((r) => r.name === name);
  const shownOn = (map: string) => mapsShown.find((r) => r.label === map)?.n ?? 0;
  const searches = mapCount("place_search");
  const clicksOn = (target: string) => placeClicks.find((r) => r.label === target)?.n ?? 0;

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-8 pb-20 sm:px-6 sm:pt-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl leading-tight font-bold tracking-[-0.025em]">Stats</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Without your own activity ({excluded.toLocaleString("en-GB")} {excluded === 1 ? "event" : "events"} left out)
          </p>
        </div>
        <nav aria-label="Time range" className="flex gap-1">
          {RANGES.map((d) => (
            <Link
              key={d}
              href={`/stats?days=${d}`}
              aria-current={d === days ? "page" : undefined}
              className={cn(
                "flex h-8 items-center rounded-full border px-3 text-sm font-medium",
                d === days ? "border-primary bg-primary text-primary-foreground" : "border-border-strong bg-surface hover:border-foreground/30",
              )}
            >
              {d === 365 ? "1 year" : `${d} days`}
            </Link>
          ))}
        </nav>
      </div>

      <dl className="mt-8 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Page views" value={totals.views} />
        <Stat label="Visitors" value={totals.visitors} hint="Unique per day, added up" />
        <Stat label="Polls created" value={totals.polls} />
        <Stat label="Votes cast" value={totals.votes} hint="Changed votes not counted" />
      </dl>

      <Panel title="Visitors per day" className="mt-6">
        <DailyBars rows={daily} />
      </Panel>

      <Panel
        title="Maps"
        hint="What the same use would be on Google Maps Platform, against its free calls per month. Picked places would also need a lookup there."
        className="mt-6"
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[36rem] text-sm">
            <thead className="text-left text-xs text-muted-foreground">
              <tr>
                <th className="pb-2 font-medium">Used for</th>
                <th className="pb-2 text-right font-medium">In this range</th>
                <th className="pb-2 text-right font-medium">Visitors</th>
                <th className="pb-2 text-right font-medium">Last 30 days</th>
                <th className="pb-2 pl-3 text-right font-medium">Free at Google</th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {GOOGLE_EQUIVALENTS.map((f) => (
                <tr key={f.name} className="border-t border-border">
                  <td className="py-1.5">
                    {f.label}
                    {f.name === "map_shown" && (
                      <span className="block text-xs text-muted-foreground">
                        {shownOn("poll")} on polls, {shownOn("picker")} in the picker
                      </span>
                    )}
                  </td>
                  <td className="py-1.5 text-right">{mapCount(f.name)?.n ?? 0}</td>
                  <td className="py-1.5 text-right text-muted-foreground">{mapCount(f.name)?.visitors ?? 0}</td>
                  <td className="py-1.5 text-right">{mapCount(f.name)?.last30 ?? 0}</td>
                  <td className="py-1.5 pl-3 text-right text-muted-foreground">
                    {f.free.toLocaleString("en-GB")} <span className="text-xs">{f.sku}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Panel title="Signed in or not" hint="Signed in at any point that day counts as signed in. Deleted accounts count as not signed in.">
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-muted-foreground">
              <tr>
                <th className="pb-2 font-medium">In this range</th>
                <th className="pb-2 text-right font-medium">Signed in</th>
                <th className="pb-2 text-right font-medium">Not signed in</th>
                <th className="pb-2 text-right font-medium">Signed in share</th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              <AudienceRow label="Visitors" signedIn={audience.visitors_in} signedOut={audience.visitors_out} />
              <AudienceRow label="Polls created" signedIn={audience.polls_in} signedOut={audience.polls_out} />
              <AudienceRow label="Votes cast" signedIn={audience.votes_in} signedOut={audience.votes_out} />
            </tbody>
          </table>
          <p className="mt-3 text-xs text-muted-foreground">
            {audience.accounts} {audience.accounts === 1 ? "account" : "different accounts"} active.{" "}
            {audience.polls_assistant} more {audience.polls_assistant === 1 ? "poll" : "polls"} made through AI assistants.
          </p>
        </Panel>
        <Panel title="Finding places" hint="Places typed in by hand or searches that find nothing are what better place data could fix.">
          <BarList
            rows={[
              { label: "Places picked from search or the map", n: placeOptions.pinned },
              { label: "Places typed in by hand", n: placeOptions.places - placeOptions.pinned },
              { label: "Searches that found nothing", n: searches?.empty ?? 0 },
              { label: "Maps links opened", n: clicksOn("Open in Maps") },
              { label: "Distances asked for", n: clicksOn("Show distances") },
            ]}
            columns={["Count"]}
          />
          <p className="mt-3 text-xs text-muted-foreground">
            {searches?.n ?? 0} {searches?.n === 1 ? "search" : "searches"} in total. A search runs as someone types, so half-typed names can find nothing too.
          </p>
        </Panel>
        <Panel
          title="AI assistants"
          hint="Names are what each assistant reports about itself. Polls from before this was counted aren't split by assistant."
          className="lg:col-span-2"
        >
          {assistants.length === 0 ? (
            <Empty />
          ) : (
            <div className="grid gap-6 lg:grid-cols-[2fr_1fr]">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[28rem] text-sm">
                  <thead className="text-left text-xs text-muted-foreground">
                    <tr>
                      <th className="pb-2 font-medium">Assistant</th>
                      <th className="pb-2 text-right font-medium">Connections</th>
                      <th className="pb-2 text-right font-medium">Polls made</th>
                      <th className="pb-2 text-right font-medium">Other calls</th>
                      <th className="pb-2 text-right font-medium">Failed</th>
                    </tr>
                  </thead>
                  <tbody className="tabular-nums">
                    {assistants.map((a) => (
                      <tr key={a.assistant} className="border-t border-border">
                        <td className="py-1.5">{a.assistant}</td>
                        <td className="py-1.5 text-right">{a.connections}</td>
                        <td className="py-1.5 text-right">{a.polls}</td>
                        <td className="py-1.5 text-right">{a.other_calls}</td>
                        <td className="py-1.5 text-right text-muted-foreground">{a.failed}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <BarList rows={assistantTools} columns={["Calls"]} />
            </div>
          )}
        </Panel>
        <Panel title="Pages">
          <BarList rows={pages} columns={["Views", "Visitors"]} />
        </Panel>
        <Panel title="Templates" hint="Opened on the create page, and polls made from them">
          {starters.length === 0 ? (
            <Empty />
          ) : (
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-muted-foreground">
                <tr>
                  <th className="pb-2 font-medium">Template</th>
                  <th className="pb-2 text-right font-medium">Opened</th>
                  <th className="pb-2 text-right font-medium">Created</th>
                  <th className="pb-2 text-right font-medium">Rate</th>
                </tr>
              </thead>
              <tbody className="tabular-nums">
                {starters.map((s) => (
                  <tr key={s.id} className="border-t border-border">
                    <td className="py-1.5">{s.id}</td>
                    <td className="py-1.5 text-right">{s.opened}</td>
                    <td className="py-1.5 text-right">{s.created}</td>
                    <td className="py-1.5 text-right text-muted-foreground">
                      {s.opened ? `${Math.round((s.created / s.opened) * 100)}%` : "–"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Panel>
        <Panel title="Polls start from">
          <BarList rows={bySource} columns={["Polls"]} />
        </Panel>
        <Panel title="Voting styles">
          <BarList rows={pollTypes} columns={["Polls"]} />
        </Panel>
        <Panel title="Option kinds">
          <BarList rows={optionKinds} columns={["Polls"]} />
        </Panel>
        <Panel title="Referrers">
          <BarList rows={referrers} columns={["Views", "Visitors"]} />
        </Panel>
        <Panel title="Devices">
          <BarList rows={devices} columns={["Views", "Visitors"]} />
        </Panel>
        <Panel title="Countries">
          <BarList rows={countries} columns={["Views", "Visitors"]} />
        </Panel>
        {campaigns.some((c) => c.label) && (
          <Panel title="Campaigns" hint="utm_source">
            <BarList rows={campaigns.filter((c) => c.label)} columns={["Views", "Visitors"]} />
          </Panel>
        )}
      </div>

      <Panel title="Clicks" hint="Links, buttons and marked elements, by the page they were on" className="mt-6">
        {clicks.length === 0 ? (
          <Empty />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-muted-foreground">
                <tr>
                  <th className="pb-2 font-medium">Clicked</th>
                  <th className="pb-2 font-medium">Kind</th>
                  <th className="pb-2 font-medium">On page</th>
                  <th className="pb-2 text-right font-medium">Clicks</th>
                </tr>
              </thead>
              <tbody>
                {clicks.map((c, i) => (
                  <tr key={i} className="border-t border-border">
                    <td className="max-w-80 truncate py-1.5">{c.label}</td>
                    <td className="py-1.5 text-muted-foreground">{c.kind}</td>
                    <td className="py-1.5 text-muted-foreground">{c.path}</td>
                    <td className="py-1.5 text-right tabular-nums">{c.n}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <Panel title="Free or Pro" hint="Applies right away, on the site and in AI assistants" className="mt-6">
        <PlanFeatureSwitches proOnly={await getProOnly()} />
      </Panel>
    </main>
  );
}

function AudienceRow({ label, signedIn, signedOut }: { label: string; signedIn: number; signedOut: number }) {
  const total = signedIn + signedOut;
  return (
    <tr className="border-t border-border">
      <td className="py-1.5">{label}</td>
      <td className="py-1.5 text-right">{signedIn}</td>
      <td className="py-1.5 text-right">{signedOut}</td>
      <td className="py-1.5 text-right text-muted-foreground">{total ? `${Math.round((signedIn / total) * 100)}%` : "–"}</td>
    </tr>
  );
}

function Stat({ label, value, hint }: { label: string; value: number; hint?: string }) {
  return (
    <div className="rounded-xl border border-border bg-surface p-4">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-3xl font-bold tabular-nums">{value.toLocaleString("en-GB")}</dd>
      {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

function Panel({
  title,
  hint,
  className,
  children,
}: {
  title: string;
  hint?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section className={cn("rounded-xl border border-border bg-surface p-4 sm:p-5", className)}>
      <h2 className="font-semibold">{title}</h2>
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      <div className="mt-3">{children}</div>
    </section>
  );
}

function Empty() {
  return <p className="text-sm text-muted-foreground">Nothing yet in this range.</p>;
}

/** One bar per row behind its label, scaled to the biggest; the numbers sit at the end. */
function BarList({ rows, columns }: { rows: Row[]; columns: string[] }) {
  if (rows.length === 0) return <Empty />;
  const max = Math.max(...rows.map((r) => r.n), 1);
  return (
    <table className="w-full text-sm">
      <thead className="sr-only">
        <tr>
          <th>Name</th>
          {columns.map((c) => (
            <th key={c}>{c}</th>
          ))}
        </tr>
      </thead>
      <tbody className="tabular-nums">
        <tr aria-hidden className="text-xs text-muted-foreground">
          <td />
          {columns.map((c) => (
            <td key={c} className="pb-1 pl-3 text-right">
              {c}
            </td>
          ))}
        </tr>
        {rows.map((r, i) => (
          <tr key={i}>
            <td className="relative py-0.5">
              <div
                className="absolute inset-y-0.5 left-0 rounded-r-[4px] bg-primary-wash"
                style={{ width: `${(r.n / max) * 100}%` }}
                aria-hidden
              />
              <span className="relative block truncate px-2 py-1">{r.label ?? "(none)"}</span>
            </td>
            <td className="w-16 pl-3 text-right">{r.n}</td>
            {columns.length > 1 && <td className="w-16 pl-3 text-right text-muted-foreground">{r.visitors ?? 0}</td>}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function DailyBars({ rows }: { rows: { day: string; views: number; visitors: number }[] }) {
  const max = Math.max(...rows.map((r) => r.visitors), 1);
  const peak = rows.reduce((best, r) => (r.visitors > best.visitors ? r : best), rows[0]);
  return (
    <figure>
      <div className="flex h-40 items-end gap-[2px] border-b border-border">
        {rows.map((r) => (
          <div
            key={r.day}
            title={`${r.day}: ${r.visitors} visitors, ${r.views} views`}
            className="group flex h-full flex-1 items-end"
          >
            <div
              className="w-full rounded-t-[4px] bg-primary group-hover:bg-primary-strong"
              style={{ height: `${(r.visitors / max) * 100}%`, minHeight: r.visitors ? 2 : 0 }}
            />
          </div>
        ))}
      </div>
      <figcaption className="mt-2 flex justify-between text-xs text-muted-foreground tabular-nums">
        <span>{rows[0]?.day}</span>
        {peak && peak.visitors > 0 && (
          <span>
            Busiest: {peak.day}, {peak.visitors} visitors
          </span>
        )}
        <span>{rows.at(-1)?.day}</span>
      </figcaption>
    </figure>
  );
}
