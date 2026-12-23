import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { and, asc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { pollInvites, pollParticipations, polls } from "@/db/schema";
import { getUser } from "@/lib/auth";
import { getPoll, getPollVoters } from "@/lib/poll-data";
import { claimCreatedPolls } from "@/app/actions/owned-polls";
import { inviteLimit, MAX_NUDGES_PER_INVITE, NUDGE_INTERVAL_HOURS } from "@/lib/limits";
import { Button } from "@/components/ui/button";
import { InviteManager, type AutoRemind } from "@/components/invite-manager";
import { autoReminderAt } from "@/lib/invites";
import type { Poll } from "@/lib/types";
import { getDictionary } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).owner.inviteTitle, robots: { index: false } };
}

export default async function InvitePage({ params }: { params: Promise<{ pollId: string }> }) {
  const { pollId } = await params;
  const poll = await getPoll(pollId);
  if (!poll) notFound();
  const user = await getUser();
  // The emails name the creator, so inviting needs an account.
  if (!user) redirect(`/login?reason=invite&next=${encodeURIComponent(`/p/${pollId}/invite`)}`);

  // A poll made in this browser before signing in becomes the account's now,
  // as My polls would do.
  let ownerId = poll.owner_id;
  if (!ownerId && (await claimCreatedPolls()).claimed > 0) {
    [{ owner_id: ownerId }] = await getDb()
      .select({ owner_id: polls.owner_id })
      .from(polls)
      .where(eq(polls.id, pollId));
  }

  const closed = Boolean(poll.expires_at && new Date(poll.expires_at) <= new Date());
  const d = (await getDictionary()).owner;
  const blocked =
    ownerId !== user.id
      ? {
          title: d.cantInvite,
          body: d.cantInviteBody,
          action: { href: `/p/${pollId}`, label: d.backToPoll },
        }
      : closed
        ? {
            title: d.closedTitle,
            body: d.closedBody,
            action: { href: `/p/${pollId}/results`, label: (await getDictionary()).vote.seeResults },
          }
        : null;

  if (blocked) {
    return (
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-start gap-4 px-4 pt-8 pb-16 sm:pt-12">
        <h1 className="text-3xl leading-tight font-bold tracking-[-0.025em]">{blocked.title}</h1>
        <p className="text-muted-foreground">{blocked.body}</p>
        <Button render={<Link href={blocked.action.href} />}>{blocked.action.label}</Button>
      </main>
    );
  }

  const [invites, creatorVotes, names] = await Promise.all([
    getDb()
      .select({
        id: pollInvites.id,
        email: pollInvites.email,
        invited: pollInvites.invited_at,
        voted: pollInvites.voted,
        nudgeCount: pollInvites.nudge_count,
        lastNudgedAt: pollInvites.last_nudged_at,
        voterId: pollInvites.voter_id,
      })
      .from(pollInvites)
      .where(eq(pollInvites.poll_id, pollId))
      .orderBy(asc(pollInvites.created_at), asc(pollInvites.email)),
    // What closing once everyone has voted checks for the creator.
    getDb()
      .select({ poll_id: pollParticipations.poll_id })
      .from(pollParticipations)
      .where(and(eq(pollParticipations.poll_id, pollId), eq(pollParticipations.user_id, user.id))),
    poll.show_voters ? getPollVoters(pollId) : Promise.resolve(null),
  ]);
  const nameOf = new Map((names ?? []).map((n) => [n.id, n.name]));

  return (
    <main className="mx-auto w-full max-w-xl flex-1 px-4 pt-8 pb-16 sm:pt-12">
      <div className="mb-8">
        <h1 className="text-3xl leading-tight font-bold tracking-[-0.025em] sm:text-4xl">{d.inviteTitle}</h1>
        <p className="mt-2 text-muted-foreground">
          <Link href={`/p/${pollId}`} className="underline underline-offset-4 hover:text-foreground">
            {poll.title}
          </Link>
        </p>
        <p className="mt-4 text-muted-foreground">
          {poll.show_voters ? d.introNamed : d.intro} {poll.expires_at ? d.introAfterAuto : d.introAfter}
        </p>
      </div>
      <InviteManager
        pollId={pollId}
        maxInvites={inviteLimit(poll)}
        names={names}
        invites={invites.map(({ id, email, invited, voted, nudgeCount, voterId }) => ({
          id,
          email,
          name: voterId ? (nameOf.get(voterId) ?? null) : null,
          voted,
          nudgeCount,
          sent: invited !== null,
          canNudge: invited !== null && !voted && nudgeCount < MAX_NUDGES_PER_INVITE,
        }))}
        nextNudgeAt={nextNudgeAt(invites)}
        opensAt={poll.starts_at && new Date(poll.starts_at) > new Date() ? poll.starts_at : null}
        autoRemind={autoRemindState(poll)}
        closeWhenAllVoted={poll.close_when_all_voted}
        creatorVoted={creatorVotes.length > 0}
      />
    </main>
  );
}

/** The automatic reminder's toggle and timing; null without a closing time. */
function autoRemindState(poll: Poll): AutoRemind | null {
  const at = autoReminderAt(poll);
  if (!at) return null;
  return {
    on: poll.auto_remind_invites,
    at: Date.parse(at) > Date.now() ? at : null,
    sentAt: poll.invites_auto_reminded_at,
  };
}

/** When another round of reminders may go, or null if one may go now. */
function nextNudgeAt(invites: { lastNudgedAt: string | null }[]): string | null {
  const last = Math.max(0, ...invites.map((i) => (i.lastNudgedAt ? Date.parse(i.lastNudgedAt) : 0)));
  const next = last + NUDGE_INTERVAL_HOURS * 3_600_000;
  return next > Date.now() ? new Date(next).toISOString() : null;
}
