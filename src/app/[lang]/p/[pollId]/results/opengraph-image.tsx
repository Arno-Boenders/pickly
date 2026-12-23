import { getBallots, getPoll, getPollOptions } from "@/lib/poll-data";
import { OG_SIZE } from "@/lib/og";
import { resultsCard } from "@/lib/results-card";
import { tallyVotes } from "@/lib/voting/tally";
import { isLocale } from "@/lib/i18n/config";
import PollImage from "../opengraph-image";

export const alt = "Results of a Pickly poll";
export const size = OG_SIZE;
export const contentType = "image/png";

/** The results link's preview shows the standings; a missing or
 * password-protected poll gets the poll page's own preview instead. */
export default async function Image({ params }: { params: Promise<{ pollId: string }> }) {
  const { pollId } = await params;
  const poll = await getPoll(pollId);
  if (!poll || poll.password_hash) return PollImage({ params });

  const [options, ballots] = await Promise.all([getPollOptions(pollId), getBallots(pollId)]);
  return resultsCard({
    title: poll.title,
    tally: tallyVotes(poll.poll_type, options, ballots),
    options,
    closed: Boolean(poll.expires_at && new Date(poll.expires_at) <= new Date()),
    size: OG_SIZE,
    maxRows: 3,
    // Chat apps fetch previews without cookies: the poll's own language.
    locale: isLocale(poll.locale) ? poll.locale : "en",
  });
}
