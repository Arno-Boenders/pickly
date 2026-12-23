import "server-only";
import { cache } from "react";
import { and, asc, eq, isNotNull } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { options, pollInvites, pollVoters, polls, votes } from "@/db/schema";
import type { Ballot, Poll, PollOption, PollVoterName, VoteValue } from "@/lib/types";

const pollIdSchema = z.string().uuid();

/**
 * Reads shared by the poll pages (vote, results, edit, link preview). A
 * malformed id is "not found" rather than a database error, and the poll is
 * cached per request, since metadata, page and preview all ask for it.
 */
export const getPoll = cache(async (pollId: string): Promise<Poll | null> => {
  if (!pollIdSchema.safeParse(pollId).success) return null;
  const [poll] = await getDb().select().from(polls).where(eq(polls.id, pollId));
  return poll ?? null;
});

/** The poll's options in ballot order. */
export const getPollOptions = cache(async (pollId: string): Promise<PollOption[]> => {
  if (!pollIdSchema.safeParse(pollId).success) return [];
  return getDb().select().from(options).where(eq(options.poll_id, pollId)).orderBy(asc(options.position));
});

/** Every ballot in the poll, without the browser that cast it. On polls
 * that show who voted, each carries the name it was cast under. */
export async function getBallots(pollId: string): Promise<Ballot[]> {
  if (!pollIdSchema.safeParse(pollId).success) return [];
  return getDb()
    .select({ id: votes.id, value: votes.value, voter_id: votes.voter_id })
    .from(votes)
    .where(eq(votes.poll_id, pollId));
}

/** The names voters pick from, in the creator's order (empty unless the poll shows who voted). */
export const getPollVoters = cache(async (pollId: string): Promise<PollVoterName[]> => {
  if (!pollIdSchema.safeParse(pollId).success) return [];
  return getDb()
    .select({ id: pollVoters.id, name: pollVoters.name })
    .from(pollVoters)
    .where(eq(pollVoters.poll_id, pollId))
    .orderBy(asc(pollVoters.position));
});

/** This voter's ballot in the poll, if they've voted. */
export async function getOwnVote(pollId: string, participantHash: string): Promise<VoteValue | null> {
  const [vote] = await getDb()
    .select({ value: votes.value })
    .from(votes)
    .where(and(eq(votes.poll_id, pollId), eq(votes.participant_hash, participantHash)));
  return vote?.value ?? null;
}

/**
 * The names on a poll that shows who voted, as a voter picks from them: which
 * ones someone else already voted under, and which one this browser used.
 * Never says which browser holds a name.
 */
export async function getVoterPicks(
  pollId: string,
  participantHash: string | null,
  /** The name this visitor's invite link is for, if any. */
  invitedAs: string | null = null,
): Promise<{ voters: { id: string; name: string; taken: boolean; invited: boolean }[]; mine: string | null }> {
  const [names, claims, invited] = await Promise.all([
    getPollVoters(pollId),
    getDb()
      .select({ voter_id: votes.voter_id, participant_hash: votes.participant_hash })
      .from(votes)
      .where(and(eq(votes.poll_id, pollId), isNotNull(votes.voter_id))),
    getDb()
      .select({ voter_id: pollInvites.voter_id })
      .from(pollInvites)
      .where(and(eq(pollInvites.poll_id, pollId), isNotNull(pollInvites.voter_id))),
  ]);
  const mine = invitedAs ?? claims.find((c) => participantHash && c.participant_hash === participantHash)?.voter_id ?? null;
  const taken = new Set(claims.filter((c) => c.voter_id !== mine).map((c) => c.voter_id));
  // Names with their own invite are only for that link.
  const reserved = new Set(invited.map((i) => i.voter_id).filter((id) => id !== invitedAs));
  return {
    voters: names.map((n) => ({ ...n, taken: taken.has(n.id) || reserved.has(n.id), invited: reserved.has(n.id) })),
    mine,
  };
}
