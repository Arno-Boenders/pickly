import { icsFile, winningDateEvent } from "@/lib/calendar";
import { getBallots, getPoll, getPollOptions } from "@/lib/poll-data";
import { hasPollAccess } from "@/lib/poll-password";
import { pollUrl } from "@/lib/site-url";
import { tallyVotes } from "@/lib/voting/tally";

/** The winning date as an .ics file, once the poll has closed on one.
 * Behind the poll's password like the results page. */
export async function GET(_request: Request, { params }: { params: Promise<{ pollId: string }> }) {
  const { pollId } = await params;
  const poll = await getPoll(pollId);
  if (!poll) return new Response("Not found", { status: 404 });
  if (!(await hasPollAccess(poll))) return new Response("This poll needs its password.", { status: 403 });

  const [options, ballots] = await Promise.all([getPollOptions(pollId), getBallots(pollId)]);
  const event = winningDateEvent({
    pollId,
    title: poll.title,
    resultsUrl: `${pollUrl(pollId)}/results`,
    closed: Boolean(poll.expires_at && new Date(poll.expires_at) <= new Date()),
    tally: tallyVotes(poll.poll_type, options, ballots),
    options,
  });
  if (!event) return new Response("This poll hasn't picked a date yet.", { status: 404 });
  return new Response(icsFile(event), {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'inline; filename="pickly.ics"',
      "Cache-Control": "no-store",
    },
  });
}
