import "server-only";
import { and, asc, desc, eq, max, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { pollVoters, polls, voterRequests } from "@/db/schema";
import { MAX_NAMED_VOTERS } from "@/lib/limits";
import { canManagePoll } from "@/lib/poll-access";

export type PendingVoterRequest = { id: string; name: string; created_at: string };
export type MyVoterRequest = { name: string; status: "pending" | "approved" | "rejected"; voterId: string | null };

/** How many names a poll can list: the voter cap on free polls. */
export function nameLimit(poll: { is_pro: boolean }): number {
  return poll.is_pro ? MAX_NAMED_VOTERS : 20;
}

/**
 * Requests to join a named poll, split like suggestions: the creator gets
 * the pending ones, a visitor only their own latest.
 */
export async function loadVoterRequests(
  poll: { id: string; owner_id: string | null; show_voters: boolean },
  participantHash: string | null,
): Promise<{ canManage: boolean; pending: PendingVoterRequest[]; mine: MyVoterRequest | null }> {
  if (!poll.show_voters) return { canManage: false, pending: [], mine: null };
  const db = getDb();
  const [canManage, pending, [mine]] = await Promise.all([
    canManagePoll(poll),
    db
      .select({ id: voterRequests.id, name: voterRequests.name, created_at: voterRequests.created_at })
      .from(voterRequests)
      .where(and(eq(voterRequests.poll_id, poll.id), eq(voterRequests.status, "pending")))
      .orderBy(asc(voterRequests.created_at))
      // Headroom over the cap: two requests at once can both slip under it,
      // and none should be hidden from the creator.
      .limit(MAX_NAMED_VOTERS),
    participantHash
      ? db
          .select({ name: voterRequests.name, status: voterRequests.status, voterId: voterRequests.voter_id })
          .from(voterRequests)
          .where(and(eq(voterRequests.poll_id, poll.id), eq(voterRequests.participant_hash, participantHash)))
          .orderBy(desc(voterRequests.created_at))
          .limit(1)
      : Promise.resolve([]),
  ]);
  return { canManage, pending: canManage ? pending : [], mine: mine ?? null };
}

/**
 * The creator lets someone in (their name joins the list, at the end) or
 * turns the request down. `mayManage` decides who counts as the creator, as
 * for suggestions: the browser or account on the site, the key over MCP.
 */
export async function reviewVoterRequest(
  requestId: string,
  approve: boolean,
  mayManage: (poll: { id: string; owner_id: string | null }) => Promise<boolean>,
): Promise<{ ok: true; name: string } | { ok: false; error: string }> {
  const db = getDb();
  const [request] = await db.select().from(voterRequests).where(eq(voterRequests.id, requestId));
  if (!request) return { ok: false, error: "That request no longer exists." };
  if (request.status !== "pending") return { ok: false, error: "That request has already been answered." };
  const [poll] = await db
    .select({ id: polls.id, owner_id: polls.owner_id, is_pro: polls.is_pro })
    .from(polls)
    .where(eq(polls.id, request.poll_id));
  if (!poll || !(await mayManage(poll))) return { ok: false, error: "Only the poll's creator can answer requests." };

  const now = new Date().toISOString();
  const stillPending = and(eq(voterRequests.id, requestId), eq(voterRequests.status, "pending"));
  if (!approve) {
    await db.update(voterRequests).set({ status: "rejected", resolved_at: now }).where(stillPending);
    return { ok: true, name: request.name };
  }

  const outcome = await db
    .transaction(async (tx) => {
      const names = await tx
        .select({ id: pollVoters.id, name: pollVoters.name })
        .from(pollVoters)
        .where(eq(pollVoters.poll_id, poll.id));
      // The creator may have listed the same name since: that's someone
      // else's slot, so the request can't take it.
      if (names.some((n) => n.name.toLowerCase() === request.name.toLowerCase())) return "listed" as const;
      if (names.length >= nameLimit(poll)) return "full" as const;
      const [{ last }] = await tx
        .select({ last: max(pollVoters.position) })
        .from(pollVoters)
        .where(eq(pollVoters.poll_id, poll.id));
      const [{ id: voterId }] = await tx
        .insert(pollVoters)
        .values({ poll_id: poll.id, name: request.name, position: (last ?? -1) + 1 })
        .returning({ id: pollVoters.id });
      const claimed = await tx
        .update(voterRequests)
        .set({ status: "approved", resolved_at: sql`now()`, voter_id: voterId })
        .where(stillPending)
        .returning({ id: voterRequests.id });
      return claimed.length ? ("added" as const) : ("answered" as const);
    })
    .catch(() => "failed" as const);

  if (outcome === "listed") {
    await db.update(voterRequests).set({ status: "rejected", resolved_at: now }).where(stillPending);
    return { ok: false, error: `${request.name} is on the list already, so the request was dismissed.` };
  }
  if (outcome === "full") return { ok: false, error: `This poll's list is full at ${nameLimit(poll)} names.` };
  if (outcome === "answered") return { ok: false, error: "That request has already been answered." };
  if (outcome === "failed") return { ok: false, error: "Could not add that name. Please try again." };
  return { ok: true, name: request.name };
}
