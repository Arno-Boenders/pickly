import { getBallots, getPoll, getPollOptions } from "@/lib/poll-data";
import { hasPollAccess } from "@/lib/poll-password";
import { resultsCard } from "@/lib/results-card";
import { tallyVotes } from "@/lib/voting/tally";
import { isLocale } from "@/lib/i18n/config";

/** Phone width; the height follows the standings. */
const SIZE = { width: 1080 };

/** The results as a picture to share, behind the poll's password like the
 * results page itself. */
export async function GET(_request: Request, { params }: { params: Promise<{ lang: string; pollId: string }> }) {
  const { lang, pollId } = await params;
  const poll = await getPoll(pollId);
  if (!poll) return new Response("Not found", { status: 404 });
  if (!(await hasPollAccess(poll))) return new Response("This poll needs its password.", { status: 403 });

  const [options, ballots] = await Promise.all([getPollOptions(pollId), getBallots(pollId)]);
  const image = await resultsCard({
    title: poll.title,
    tally: tallyVotes(poll.poll_type, options, ballots),
    options,
    closed: Boolean(poll.expires_at && new Date(poll.expires_at) <= new Date()),
    size: SIZE,
    maxRows: 6,
    locale: isLocale(lang) ? lang : "en",
  });
  image.headers.set("Cache-Control", "no-store");
  image.headers.set("Content-Disposition", 'inline; filename="pickly-results.png"');
  return image;
}
