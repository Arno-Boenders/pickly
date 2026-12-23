import { getBallots, getPoll } from "@/lib/poll-data";
import { hasPollAccess } from "@/lib/poll-password";

/**
 * The poll's ballots, for live results: the results page polls this while
 * it's open. Never which browser cast one; on polls that show who voted,
 * each carries the name it was cast under (`voter_id`), as the page shows.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ pollId: string }> }) {
  const { pollId } = await params;
  const poll = await getPoll(pollId);
  if (poll && !(await hasPollAccess(poll))) {
    return Response.json({ error: "This poll needs its password." }, { status: 403 });
  }
  return Response.json(await getBallots(pollId), {
    headers: { "Cache-Control": "no-store" },
  });
}
