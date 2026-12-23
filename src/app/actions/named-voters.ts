"use server";

import { refresh } from "next/cache";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { votes } from "@/db/schema";
import { canManagePoll } from "@/lib/poll-access";
import { getPoll } from "@/lib/poll-data";

const inputSchema = z.object({ pollId: z.string().uuid(), voterId: z.string().uuid() });

/**
 * The creator frees a name someone voted under by mistake: that ballot is
 * removed, and the name can be picked again. Whoever cast it can vote again
 * under their own name.
 */
export async function freeVoterName(input: unknown): Promise<{ ok: true } | { ok: false; error: string }> {
  const parsed = inputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Unknown name." };
  const poll = await getPoll(parsed.data.pollId);
  if (!poll || !(await canManagePoll(poll))) return { ok: false, error: "Only the poll's creator can free a name." };
  if (poll.expires_at && new Date(poll.expires_at) <= new Date()) {
    return { ok: false, error: "This poll has closed, so its votes stay as they are." };
  }

  await getDb()
    .delete(votes)
    .where(and(eq(votes.poll_id, poll.id), eq(votes.voter_id, parsed.data.voterId)));
  refresh();
  return { ok: true };
}
