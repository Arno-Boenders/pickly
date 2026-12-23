import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CreatePollForm } from "@/components/create-poll-form";
import { Button } from "@/components/ui/button";
import { canManagePoll } from "@/lib/poll-access";
import { fromOptionRow } from "@/lib/options";
import { pollTemplateSchema } from "@/lib/schemas";
import { count, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { votes } from "@/db/schema";
import { getPoll, getPollOptions, getPollVoters } from "@/lib/poll-data";
import { getUser } from "@/lib/auth";
import { getProOnly } from "@/lib/plan-features";
import { getDictionary, getLocale } from "@/lib/i18n/server";
import { fmt } from "@/lib/i18n/format";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).owner.editTitle, robots: { index: false } };
}

export default async function EditPollPage({
  params,
}: {
  params: Promise<{ pollId: string }>;
}) {
  const { pollId } = await params;
  const poll = await getPoll(pollId);
  if (!poll) notFound();
  const locale = await getLocale();
  const dict = await getDictionary(locale);
  const d = dict.owner;

  if (!(await canManagePoll(poll))) {
    return (
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-start gap-4 px-4 pt-8 pb-16 sm:pt-12">
        <h1 className="text-3xl leading-tight font-bold tracking-[-0.025em]">{d.cantEdit}</h1>
        <p className="text-muted-foreground">
          {d.cantEditBody}
        </p>
        <Button render={<Link href={`/p/${pollId}`} />}>{d.backToPoll}</Button>
      </main>
    );
  }

  const [optionList, [{ n: voteCount }], user, proOnly, voterNames] = await Promise.all([
    getPollOptions(pollId),
    getDb().select({ n: count() }).from(votes).where(eq(votes.poll_id, pollId)),
    getUser(),
    getProOnly(),
    getPollVoters(pollId),
  ]);

  // The form is filled the same way a template fills it, so the poll goes
  // through the same schema first.
  const parsed = pollTemplateSchema.safeParse({
    title: poll.title,
    description: poll.description ?? "",
    pollType: poll.poll_type,
    options: optionList.map((o, i) => fromOptionRow(o, i)),
    maxSelections: poll.max_selections,
    allowVoterEmails: poll.allow_voter_emails,
    allowSuggestions: poll.allow_suggestions,
    showVoters: poll.show_voters,
    voterNames: voterNames.map((v) => v.name),
  });

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 pt-8 pb-20 sm:px-6 sm:pt-12">
      <div className="mb-10 max-w-2xl">
        <h1 className="text-3xl leading-tight font-bold tracking-[-0.025em] sm:text-4xl">{d.editTitle}</h1>
        <p className="mt-2 text-muted-foreground">
          {(voteCount ?? 0) > 0
            ? fmt(d.votesKept, { count: voteCount ?? 0 }, locale)
            : d.nobodyVoted}
        </p>
      </div>
      {parsed.success ? (
        <CreatePollForm
          // Pro features follow the poll, not whoever is signed in now.
          isPro={poll.is_pro}
          proOnly={proOnly}
          signedIn={Boolean(user)}
          template={parsed.data}
          edit={{
            pollId,
            optionIds: optionList.map((o) => o.id),
            hasVotes: (voteCount ?? 0) > 0,
            expiresAt: poll.expires_at,
            hasPassword: Boolean(poll.password_hash),
          }}
        />
      ) : (
        <p role="alert" className="rounded-lg bg-destructive/10 p-3.5 text-sm text-destructive">
          {d.editorCantOpen}
        </p>
      )}
    </main>
  );
}
