import type { CSSProperties } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ChartColumn, Clock, Pencil } from "lucide-react";
import { count, desc, eq, inArray } from "drizzle-orm";
import { getDb } from "@/db";
import { pollParticipations, polls as pollsTable, pollTemplates, votes } from "@/db/schema";
import { getUser } from "@/lib/auth";
import { claimCreatedPolls, claimVotedPolls } from "@/app/actions/owned-polls";
import { FREE_POLL_LIMIT, FREE_TEMPLATE_LIMIT } from "@/lib/limits";
import { getPlan } from "@/lib/plan";
import { pollTemplateSchema } from "@/lib/schemas";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { LocalDateTime } from "@/components/local-date-time";
import { PollRowActions } from "@/components/poll-row-actions";
import { TemplateRowActions } from "@/components/template-row-actions";
import type { Poll, PollTemplate } from "@/lib/types";
import { localePath } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries/en";
import { fmt } from "@/lib/i18n/format";
import { rich } from "@/lib/i18n/rich";
import { getDictionary, getLocale } from "@/lib/i18n/server";
import { SHOW_PRO } from "@/lib/show-pro";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).myPolls.title, robots: { index: false } };
}


type Status = "upcoming" | "open" | "closed";

function pollStatus(poll: Poll, now: Date): Status {
  if (poll.expires_at && new Date(poll.expires_at) < now) return "closed";
  if (poll.starts_at && new Date(poll.starts_at) > now) return "upcoming";
  return "open";
}

export default async function DashboardPage() {
  const user = await getUser();
  if (!user) redirect("/login");

  // Adopt any polls this browser made or voted in before signing up.
  await Promise.all([claimCreatedPolls(), claimVotedPolls()]);

  const db = getDb();
  const [owned, participations, templates, plan] = await Promise.all([
    db
      .select()
      .from(pollsTable)
      .where(eq(pollsTable.owner_id, user.id))
      .orderBy(desc(pollsTable.created_at)),
    db
      .select({ poll_id: pollParticipations.poll_id })
      .from(pollParticipations)
      .where(eq(pollParticipations.user_id, user.id)),
    db
      .select()
      .from(pollTemplates)
      .where(eq(pollTemplates.owner_id, user.id))
      .orderBy(desc(pollTemplates.created_at)),
    getPlan(user),
  ]);

  // Your own polls already live under "Created", even if you voted in them.
  const ownedIds = new Set(owned.map((poll) => poll.id));
  const votedIds = participations.map((p) => p.poll_id).filter((id) => !ownedIds.has(id));
  const voted: Poll[] = votedIds.length
    ? await db
        .select()
        .from(pollsTable)
        .where(inArray(pollsTable.id, votedIds))
        .orderBy(desc(pollsTable.created_at))
    : [];

  const counts = await voteCounts([...owned, ...voted].map((p) => p.id));
  const now = new Date();
  // Only open polls count towards the free cap; Pro has none.
  const openCount = owned.filter((p) => pollStatus(p, now) !== "closed").length;
  const atLimit = plan !== "pro" && openCount >= FREE_POLL_LIMIT;
  const locale = await getLocale();
  const dict = await getDictionary(locale);
  const d = dict.myPolls;
  const t = (template: string, values: Record<string, string | number>) => fmt(template, values, locale);

  return (
    <main className="stagger mx-auto w-full max-w-2xl flex-1 px-4 pt-8 pb-16 sm:pt-12">
      <div className="mb-8 flex items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl leading-tight font-bold tracking-[-0.025em] sm:text-4xl">{d.title}</h1>
          <p className="mt-2 text-sm text-muted-foreground tabular-nums">
            {user.email}
            {plan !== "pro" && t(d.openOf, { count: openCount, max: FREE_POLL_LIMIT })}
          </p>
        </div>
        {atLimit ? (
          <Button size="sm" disabled title={t(d.freeLimit, { max: FREE_POLL_LIMIT })}>
            {dict.nav.newPoll}
          </Button>
        ) : (
          <Button render={<Link href="/create" />} size="sm">
            {dict.nav.newPoll}
          </Button>
        )}
      </div>

      <Tabs defaultValue={owned.length === 0 && voted.length > 0 ? "voted" : "created"}>
        <TabsList>
          <TabsTrigger value="created">
            {d.created} <span className="tabular-nums opacity-70">{owned.length}</span>
          </TabsTrigger>
          <TabsTrigger value="voted">
            {d.votedIn} <span className="tabular-nums opacity-70">{voted.length}</span>
          </TabsTrigger>
          <TabsTrigger value="templates">
            {d.templates} <span className="tabular-nums opacity-70">{templates.length}</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="created">
          {owned.length === 0 ? (
            <EmptyState>
              {d.noPolls}
            </EmptyState>
          ) : (
            <PollSections polls={owned} counts={counts} now={now} owned dict={dict} />
          )}
        </TabsContent>

        <TabsContent value="voted">
          {voted.length === 0 ? (
            <EmptyState>
              {d.noVoted}
            </EmptyState>
          ) : (
            <PollSections polls={voted} counts={counts} now={now} owned={false} dict={dict} />
          )}
        </TabsContent>

        <TabsContent value="templates">
          <div className="flex flex-col gap-3">
            {plan !== "pro" && (
              <p className="text-sm text-muted-foreground tabular-nums">
                {rich(SHOW_PRO ? d.templatesUsed : d.templatesUsedFree, {
                  link: (text) => (
                    <Link href={localePath(locale, "/pricing")} className="underline underline-offset-4 hover:text-foreground">
                      {text}
                    </Link>
                  ),
                }, { count: templates.length, max: FREE_TEMPLATE_LIMIT })}
              </p>
            )}
            {templates.length === 0 ? (
              <EmptyState>
                {d.noTemplates}
              </EmptyState>
            ) : (
              <ul className="stagger flex flex-col gap-3">
                {templates.map((template) => (
                  <TemplateRow key={template.id} template={template} dict={dict} />
                ))}
              </ul>
            )}
          </div>
        </TabsContent>
      </Tabs>
    </main>
  );
}

function EmptyState({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-border-strong p-8 text-sm text-muted-foreground">
      {children}
    </div>
  );
}

function PollSections({
  polls,
  counts,
  now,
  owned,
  dict,
}: {
  polls: Poll[];
  counts: Map<string, number>;
  now: Date;
  owned: boolean;
  dict: Dictionary;
}) {
  const open = polls.filter((p) => pollStatus(p, now) !== "closed");
  const closed = polls.filter((p) => pollStatus(p, now) === "closed");
  const sections = [
    { title: dict.myPolls.open, polls: open },
    { title: dict.myPolls.closed, polls: closed },
  ].filter((section) => section.polls.length > 0);

  return (
    <div className="flex flex-col gap-8">
      {sections.map((section) => (
        <section key={section.title} className="flex flex-col gap-3">
          <h2 className="text-sm font-semibold text-muted-foreground">
            {section.title} <span className="tabular-nums">· {section.polls.length}</span>
          </h2>
          <ul className="stagger flex flex-col gap-3" style={{ "--stagger-start": "150ms" } as CSSProperties}>
            {section.polls.map((poll) => (
              <PollRow
                key={poll.id}
                poll={poll}
                count={counts.get(poll.id) ?? 0}
                status={pollStatus(poll, now)}
                owned={owned}
                dict={dict}
              />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function PollRow({
  poll,
  count,
  status,
  owned,
  dict,
}: {
  poll: Poll;
  count: number;
  status: Status;
  owned: boolean;
  dict: Dictionary;
}) {
  const d = dict.myPolls;
  const [opensBefore, opensAfter] = d.opens.split("{time}");
  const [closedBefore, closedAfter] = d.closedAt.split("{time}");
  const [closesBefore, closesAfter] = d.closes.split("{time}");
  // Voters land on the ballot while it's open, so they can change their vote.
  const href = owned || status === "closed" ? `/p/${poll.id}/results` : `/p/${poll.id}`;
  return (
    <li
      className={cn(
        "flex flex-col gap-3 rounded-xl border border-border bg-surface p-4",
        // Closed polls step back, but come fully forward when you reach for one.
        status === "closed"
          ? "opacity-60 transition-opacity focus-within:opacity-100 hover:opacity-100"
          : "shadow-[var(--shadow-raised)]",
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <Link href={href} className="truncate font-heading text-lg font-semibold hover:underline">
            {poll.title}
          </Link>
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <Badge variant="secondary">{dict.pollTypes[poll.poll_type].label}</Badge>
            <span>{fmt(dict.results.votes, { count })}</span>
            {status === "upcoming" && poll.starts_at ? (
              <span className="inline-flex items-center gap-1">
                <Clock className="size-3" /> {opensBefore}
                <LocalDateTime iso={poll.starts_at} />
                {opensAfter}
              </span>
            ) : status === "closed" && poll.expires_at ? (
              <span>
                {closedBefore}
                <LocalDateTime iso={poll.expires_at} />
                {closedAfter}
              </span>
            ) : poll.expires_at ? (
              <span className="inline-flex items-center gap-1">
                <Clock className="size-3" /> {closesBefore}
                <LocalDateTime iso={poll.expires_at} />
                {closesAfter}
              </span>
            ) : (
              <span>{d.open}</span>
            )}
          </div>
        </div>
        <Button
          render={<Link href={`/p/${poll.id}/results`} />}
          variant="ghost"
          size="icon-sm"
          aria-label={d.viewResults}
        >
          <ChartColumn className="size-4" />
        </Button>
      </div>
      {owned ? (
        <PollRowActions pollId={poll.id} closed={status === "closed"} />
      ) : status === "open" ? (
        <div>
          <Button render={<Link href={`/p/${poll.id}`} />} variant="outline" size="sm">
            <Pencil className="size-3.5" /> {d.changeVote}
          </Button>
        </div>
      ) : null}
    </li>
  );
}

function TemplateRow({ template, dict }: { template: PollTemplate; dict: Dictionary }) {
  const parsed = pollTemplateSchema.safeParse(template.payload);
  const kind = parsed.success ? (parsed.data.options[0]?.kind ?? "text") : null;
  return (
    <li className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-4 shadow-[var(--shadow-raised)]">
      <TemplateRowActions templateId={template.id} name={template.name}>
        {parsed.success ? (
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <Badge variant="secondary">{dict.pollTypes[parsed.data.pollType].label}</Badge>
            <span className="tabular-nums">
              {fmt(dict.myPolls.templateOptions, {
                count: parsed.data.options.length,
                kind: dict.optionKinds[kind ?? "text"].toLowerCase(),
              })}
            </span>
            <span className="min-w-0 truncate">{parsed.data.title}</span>
          </div>
        ) : (
          <p className="text-xs text-destructive">{dict.myPolls.templateBroken}</p>
        )}
      </TemplateRowActions>
    </li>
  );
}

async function voteCounts(pollIds: string[]): Promise<Map<string, number>> {
  if (pollIds.length === 0) return new Map();
  const rows = await getDb()
    .select({ poll_id: votes.poll_id, n: count() })
    .from(votes)
    .where(inArray(votes.poll_id, pollIds))
    .groupBy(votes.poll_id);
  return new Map(rows.map((row) => [row.poll_id, row.n]));
}
