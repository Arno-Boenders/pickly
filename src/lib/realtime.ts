import "server-only";
import { createRealtime, rawSql, type SealedLiveQuery } from "@neon/realtime/server";
import { getPoll } from "@/lib/poll-data";
import { hasPollAccess } from "@/lib/poll-password";
import type { Ballot } from "@/lib/types";

/** What the results page needs to subscribe to a poll's ballots. */
export type LiveBallots = { url: string; query: SealedLiveQuery<Ballot> };

/**
 * Seals the live query behind a poll's results: the same ballots, without
 * the browser that cast them (a name only on polls that show who voted), that /api/polls/[pollId]/ballots returns. Null when Neon
 * Realtime isn't configured (local Postgres, CI) or the request may not see
 * the poll, and the results page polls instead.
 *
 * The sealed query is a short-lived bearer capability for this exact query,
 * so the access check has to happen here, before sealing. Realtime has no
 * row-level security of its own.
 */
export async function sealBallots(pollId: string): Promise<LiveBallots | null> {
  const url = process.env.NEON_REALTIME_URL;
  const secret = process.env.NEON_REALTIME_SECRET;
  if (!url || !secret) return null;

  const poll = await getPoll(pollId);
  if (!poll || !(await hasPollAccess(poll))) return null;

  try {
    const realtime = createRealtime({ secret, db: "neondb" });
    const query = await realtime.seal({
      query: rawSql<Ballot>("select id, value, voter_id from votes where poll_id = $1", [poll.id]),
    });
    return { url, query };
  } catch (error) {
    console.error("[realtime] sealing the ballots query failed", error);
    return null;
  }
}
