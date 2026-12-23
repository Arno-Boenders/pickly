import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarClock, Clock, LockKeyhole, MailPlus, Pencil } from "lucide-react";
import { LocalDateTime } from "@/components/local-date-time";
import { getOwnVote, getPoll, getPollOptions, getVoterPicks } from "@/lib/poll-data";
import { loadVoterRequests } from "@/lib/voter-requests";
import { VoterRequestReview } from "@/components/voter-request-review";
import { getParticipantHash } from "@/lib/identity";
import { loadSuggestionInbox } from "@/lib/poll-suggestions";
import { canManagePoll } from "@/lib/poll-access";
import { hasPollAccess } from "@/lib/poll-password";
import { closeIfEveryoneVoted, inviteFor, markInviteVoted } from "@/lib/invites";
import { noteReminderDue } from "@/lib/reminders";
import { Button } from "@/components/ui/button";
import { ShareLinkBar } from "@/components/share-link-bar";
import { VoteExperience } from "@/components/vote/vote-experience";
import { VoterLocationProvider } from "@/components/vote/voter-location";
import { PollMap } from "@/components/poll-map";
import { SuggestOptionCard } from "@/components/suggest-option-card";
import { SuggestionReview } from "@/components/suggestion-review";
import { MadeWithPickly } from "@/components/made-with-pickly";
import { ReportPoll } from "@/components/report-poll";
import { PollPasswordGate } from "@/components/poll-password-gate";
import { RememberInvite } from "@/components/remember-invite";
import { optionKind, placePins } from "@/lib/options";
import { getDictionary } from "@/lib/i18n/server";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ pollId: string }>;
}): Promise<Metadata> {
  const { pollId } = await params;
  const poll = await getPoll(pollId);
  const d = (await getDictionary()).vote;
  return {
    // A password-protected poll's title is part of what the password hides.
    title: poll?.password_hash ? d.metaPasswordTitle : (poll?.title ?? d.metaTitle),
    description: d.metaDescription,
    // Polls are shared by link, not meant to turn up in search.
    robots: { index: false },
  };
}

export default async function VotePage({
  params,
  searchParams,
}: {
  params: Promise<{ pollId: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { pollId } = await params;
  const poll = await getPoll(pollId);
  if (!poll) notFound();

  const { invite } = await searchParams;
  const inviteToken = typeof invite === "string" ? invite : undefined;
  if (!(await hasPollAccess(poll, inviteToken))) return <PollPasswordGate pollId={pollId} />;

  const optionList = await getPollOptions(pollId);
  const d = (await getDictionary()).vote;
  const [opensBefore, opensAfter] = d.notOpenBody.split("{time}");

  // Only browsers that have voted somewhere carry a voter cookie; without
  // one there's nothing to look up.
  const participantHash = await getParticipantHash();
  const existingVote = participantHash ? await getOwnVote(pollId, participantHash) : null;
  const canManage = await canManagePoll(poll);
  const invitedAs = poll.show_voters ? ((await inviteFor(pollId, inviteToken))?.voterId ?? null) : null;
  const [picks, requests] = poll.show_voters
    ? await Promise.all([getVoterPicks(pollId, participantHash, invitedAs), loadVoterRequests(poll, participantHash)])
    : [null, null];
  // Someone the creator just added gets their new name picked for them.
  const addedAs =
    requests?.mine?.status === "approved" && picks?.voters.some((v) => v.id === requests.mine?.voterId && !v.taken)
      ? requests.mine.voterId
      : null;
  // Someone who voted through the shared link, then opens their invite,
  // has voted all the same: no reminder for them. A creator who voted
  // signed out only counts once they've signed in, and then come back here.
  // Either can be the last vote the poll was waiting for.
  let closedJustNow = false;
  if (existingVote && (inviteToken || canManage)) {
    if (inviteToken) await markInviteVoted(pollId, inviteToken);
    closedJustNow = await closeIfEveryoneVoted(pollId);
    if (closedJustNow) await noteReminderDue(new Date().toISOString());
  }

  const pins = placePins(optionList);

  const isExpired = closedJustNow || Boolean(poll.expires_at && new Date(poll.expires_at) < new Date());
  const opensLater = Boolean(poll.starts_at && new Date(poll.starts_at) > new Date());

  const inbox = await loadSuggestionInbox(poll, optionList.length, participantHash);
  const suggestionKind = optionList.some((o) => optionKind(o.metadata) === "place")
    ? "place"
    : "text";

  const review = (
    <>
      {inbox.canManage && inbox.pending.length > 0 && (
        <SuggestionReview suggestions={inbox.pending} closed={isExpired} />
      )}
      {requests && requests.pending.length > 0 && <VoterRequestReview requests={requests.pending} closed={isExpired} />}
    </>
  );

  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col px-4 pt-8 pb-16 sm:pt-12">
      <div className="mb-6">
        <h1 className="text-3xl leading-tight font-bold tracking-[-0.025em] sm:text-4xl">{poll.title}</h1>
        {poll.description && (
          <p className="mt-2 text-muted-foreground">{poll.description}</p>
        )}
        {canManage && (
          <div className="mt-4 flex flex-wrap gap-2">
            <Button variant="outline" size="sm" render={<Link href={`/p/${pollId}/edit`} />}>
              <Pencil className="size-3.5" /> {d.editPoll}
            </Button>
            {!isExpired && (
              <Button variant="outline" size="sm" render={<Link href={`/p/${pollId}/invite`} />}>
                <MailPlus className="size-3.5" /> {d.inviteVoters}
              </Button>
            )}
          </div>
        )}
        {canManage && poll.password_hash && (
          <p className="mt-3 flex items-center gap-1.5 text-sm text-muted-foreground">
            <LockKeyhole className="size-3.5" aria-hidden /> {d.passwordNote}
          </p>
        )}
      </div>
      {poll.password_hash && inviteToken && <RememberInvite pollId={pollId} inviteToken={inviteToken} />}
      {/* A voter's first job is voting: they get the share buttons once they
          have (in VoteExperience). The creator, and anyone while voting
          hasn't opened yet, get them up top. */}
      {(canManage || (opensLater && !isExpired)) && <ShareLinkBar pollId={pollId} pollTitle={poll.title} />}

      {isExpired ? (
        <>
          <StatusCard
            icon={<Clock className="size-5 text-muted-foreground" />}
            title={d.closedTitle}
            body={d.closedBody}
            seeResults={d.seeResults}
            pollId={pollId}
          />
          {review}
        </>
      ) : opensLater && poll.starts_at ? (
        <>
          <StatusCard
            icon={<CalendarClock className="size-5 text-primary" />}
            title={d.notOpenTitle}
            body={
              <>
                {opensBefore}
                <LocalDateTime iso={poll.starts_at} />
                {opensAfter}
              </>
            }
            seeResults={d.seeResults}
            pollId={pollId}
          />
          {review}
        </>
      ) : (
        <VoterLocationProvider>
          <PollMap pins={pins} className="mb-4" />
          <VoteExperience
            pollId={pollId}
            pollTitle={poll.title}
            pollType={poll.poll_type}
            maxSelections={poll.max_selections}
            allowVoterEmails={poll.allow_voter_emails}
            options={optionList}
            existingVote={existingVote}
            inviteToken={inviteToken}
            voters={picks?.voters ?? null}
            myVoterId={picks?.mine ?? addedAs}
            myRequest={requests?.mine ?? null}
            isCreator={canManage}
            lockedVoterId={invitedAs}
          />
          {review}
          {/* The creator adds options by approving, not by suggesting to themselves. */}
          {poll.allow_suggestions && !inbox.canManage && (
            <SuggestOptionCard
              pollId={pollId}
              kind={suggestionKind}
              pollNear={pins[0] ? { lat: pins[0].lat, lng: pins[0].lng } : null}
              mine={inbox.mine}
              full={inbox.full}
            />
          )}
        </VoterLocationProvider>
      )}
      <MadeWithPickly />
      <ReportPoll pollId={pollId} />
    </main>
  );
}

function StatusCard({
  icon,
  title,
  body,
  pollId,
  seeResults,
}: {
  icon: React.ReactNode;
  title: string;
  body: React.ReactNode;
  pollId: string;
  seeResults: string;
}) {
  return (
    <div className="flex flex-col items-start gap-4 rounded-xl border border-border bg-surface p-6 shadow-[var(--shadow-raised)]">
      <span className="flex size-10 items-center justify-center rounded-full bg-muted">{icon}</span>
      <div>
        <h2 className="font-heading text-xl font-semibold">{title}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{body}</p>
      </div>
      <Button render={<Link href={`/p/${pollId}/results`} />}>{seeResults}</Button>
    </div>
  );
}
