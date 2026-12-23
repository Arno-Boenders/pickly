"use server";

import { refresh } from "next/cache";
import { and, count, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { pollVoters, voterRequests, votes } from "@/db/schema";
import { getClientIp, getOrCreateParticipantHash } from "@/lib/identity";
import { canManagePoll } from "@/lib/poll-access";
import { getPoll } from "@/lib/poll-data";
import { hasPollAccess } from "@/lib/poll-password";
import { checkSuggestionRateLimit } from "@/lib/ratelimit";
import { voterNameSchema } from "@/lib/schemas";
import { MAX_PENDING_VOTER_REQUESTS } from "@/lib/limits";
import { nameLimit, reviewVoterRequest } from "@/lib/voter-requests";

type Result = { ok: true } | { ok: false; error: string };

const askSchema = z.object({ pollId: z.string().uuid(), name: voterNameSchema });

/** Someone not on a named poll's list asks the creator to add them. */
export async function askToVote(input: unknown): Promise<Result> {
  const { success } = await checkSuggestionRateLimit(await getClientIp());
  if (!success) return { ok: false, error: "Too many requests from this connection. Try again later." };
  const parsed = askSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Check your name." };
  const { pollId, name } = parsed.data;

  const poll = await getPoll(pollId);
  if (!poll || !poll.show_voters) return { ok: false, error: "This poll doesn't take names." };
  if (!(await hasPollAccess(poll))) return { ok: false, error: "This poll needs its password. Reload the page to enter it." };
  if (poll.expires_at && new Date(poll.expires_at) < new Date()) return { ok: false, error: "This poll has closed." };

  const db = getDb();
  const participantHash = await getOrCreateParticipantHash();
  const [[{ n: listed }], [{ n: waiting }], [onList], [voted]] = await Promise.all([
    db.select({ n: count() }).from(pollVoters).where(eq(pollVoters.poll_id, pollId)),
    db
      .select({ n: count() })
      .from(voterRequests)
      .where(and(eq(voterRequests.poll_id, pollId), eq(voterRequests.status, "pending"))),
    db
      .select({ name: pollVoters.name })
      .from(pollVoters)
      .where(and(eq(pollVoters.poll_id, pollId), sql`lower(${pollVoters.name}) = lower(${name})`)),
    db
      .select({ id: votes.id })
      .from(votes)
      .where(and(eq(votes.poll_id, pollId), eq(votes.participant_hash, participantHash))),
  ]);
  if (voted) return { ok: false, error: "You've already voted on this poll." };
  if (onList) return { ok: false, error: `${onList.name} is on the list already. Pick it above, or use another spelling.` };
  if (listed >= nameLimit(poll)) return { ok: false, error: "This poll's list is full." };
  if (waiting >= MAX_PENDING_VOTER_REQUESTS) {
    return { ok: false, error: "Too many requests are waiting for the creator. Try again once they've answered." };
  }

  try {
    await db.insert(voterRequests).values({ poll_id: pollId, name, participant_hash: participantHash });
  } catch {
    return { ok: false, error: "You've already asked. The creator will see it next time they open the poll." };
  }
  refresh();
  return { ok: true };
}

const answerSchema = z.object({ requestId: z.string().uuid(), approve: z.boolean() });

/** The creator answers a request to join (see `reviewVoterRequest`). */
export async function answerVoterRequest(input: unknown): Promise<Result> {
  const parsed = answerSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Unknown request." };
  const result = await reviewVoterRequest(parsed.data.requestId, parsed.data.approve, canManagePoll);
  if (!result.ok) return result;
  refresh();
  return { ok: true };
}
