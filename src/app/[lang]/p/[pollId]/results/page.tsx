import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getBallots, getPoll, getPollOptions, getPollVoters } from "@/lib/poll-data";
import { canManagePoll } from "@/lib/poll-access";
import { loadVoterRequests } from "@/lib/voter-requests";
import { VoterRequestReview } from "@/components/voter-request-review";
import { loadSuggestionInbox } from "@/lib/poll-suggestions";
import { ResultsView } from "@/components/results/results-view";
import { SuggestionReview } from "@/components/suggestion-review";
import { MadeWithPickly } from "@/components/made-with-pickly";
import { ReportPoll } from "@/components/report-poll";
import { PollPasswordGate } from "@/components/poll-password-gate";
import { hasPollAccess } from "@/lib/poll-password";
import { sealBallots } from "@/lib/realtime";
import { getDictionary } from "@/lib/i18n/server";
import { fmt } from "@/lib/i18n/format";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ pollId: string }>;
}): Promise<Metadata> {
  const { pollId } = await params;
  const poll = await getPoll(pollId);
  const d = await getDictionary();
  return {
    title: poll?.password_hash ? d.vote.metaPasswordTitle : poll ? fmt(d.results.metaTitleFor, { title: poll.title }) : d.results.metaTitle,
    description: d.results.metaDescription,
    robots: { index: false },
  };
}

export default async function ResultsPage({
  params,
}: {
  params: Promise<{ pollId: string }>;
}) {
  const { pollId } = await params;
  const poll = await getPoll(pollId);
  if (!poll) notFound();
  if (!(await hasPollAccess(poll))) return <PollPasswordGate pollId={pollId} />;

  const [optionList, ballots, voters, canManage] = await Promise.all([
    getPollOptions(pollId),
    getBallots(pollId),
    poll.show_voters ? getPollVoters(pollId) : Promise.resolve(null),
    canManagePoll(poll),
  ]);
  const isExpired = Boolean(poll.expires_at && new Date(poll.expires_at) < new Date());
  // No participant hash: this page is about the creator's decisions, not about
  // showing a voter their own proposals.
  const [inbox, requests] = await Promise.all([
    loadSuggestionInbox(poll, optionList.length, null),
    loadVoterRequests(poll, null),
  ]);
  const live = isExpired ? null : await sealBallots(pollId);

  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-10">
      <ResultsView
        pollId={pollId}
        pollTitle={poll.title}
        pollType={poll.poll_type}
        isExpired={isExpired}
        opensAt={poll.starts_at && new Date(poll.starts_at) > new Date() ? poll.starts_at : null}
        initialOptions={optionList}
        initialVotes={ballots}
        live={live}
        voters={voters}
        canFreeNames={canManage && !isExpired}
      />
      {inbox.canManage && inbox.pending.length > 0 && (
        <SuggestionReview suggestions={inbox.pending} closed={isExpired} />
      )}
      {requests.pending.length > 0 && <VoterRequestReview requests={requests.pending} closed={isExpired} />}
      <MadeWithPickly />
      <ReportPoll pollId={pollId} />
    </main>
  );
}
