"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { and, eq, gt, inArray, isNull, or } from "drizzle-orm";
import { getDb } from "@/db";
import { polls } from "@/db/schema";
import { getCreatedPollIds } from "@/lib/created-polls";
import { getParticipantHash } from "@/lib/identity";
import { MAX_EXPIRY_MINUTES } from "@/lib/expiry";
import { FREE_POLL_LIMIT } from "@/lib/limits";
import { countOpenPolls, getPlan } from "@/lib/plan";
import { getUser } from "@/lib/auth";
import { noteReminderDue } from "@/lib/reminders";

const pollIdSchema = z.string().uuid();

/**
 * Attaches polls this browser created (tracked in a cookie) to the signed-in
 * user, but only those still unowned — so possessing the cookie, not merely
 * guessing a poll id, is what lets you claim one. The account takes over from
 * any manage key for good: it doesn't come back if the account is deleted.
 */
export async function claimCreatedPolls(): Promise<{ claimed: number }> {
  const user = await getUser();
  if (!user) return { claimed: 0 };

  let ids = await getCreatedPollIds();
  if (ids.length === 0) return { claimed: 0 };
  const db = getDb();

  // A free account takes open polls only up to its open-poll limit (newest
  // first); the rest stay with this browser until a slot frees up.
  if ((await getPlan(user)) !== "pro") {
    const now = new Date().toISOString();
    const open = new Set(
      (
        await db
          .select({ id: polls.id })
          .from(polls)
          .where(and(inArray(polls.id, ids), isNull(polls.owner_id), or(isNull(polls.expires_at), gt(polls.expires_at, now))))
      ).map((p) => p.id),
    );
    let slots = Math.max(0, FREE_POLL_LIMIT - (await countOpenPolls(user.id)));
    ids = ids.filter((id) => !open.has(id) || slots-- > 0);
    if (ids.length === 0) return { claimed: 0 };
  }

  const claimed = await db
    .update(polls)
    .set({ owner_id: user.id, manage_key_hash: null })
    .where(and(inArray(polls.id, ids), isNull(polls.owner_id)))
    .returning({ id: polls.id });

  // No revalidate here: claim runs during the dashboard render and the query
  // right after already sees the newly-owned rows.
  return { claimed: claimed.length };
}

/**
 * Folds votes this browser cast before signing in into the account, so they
 * show up under "Voted in" and on every device. Resolving the participant
 * identity while signed in does the linking.
 */
export async function claimVotedPolls(): Promise<void> {
  await getParticipantHash();
}

export async function closePoll(pollId: unknown): Promise<{ error?: string }> {
  const parsed = pollIdSchema.safeParse(pollId);
  if (!parsed.success) return { error: "Unknown poll." };

  const user = await getUser();
  if (!user) return { error: "Sign in to close polls." };

  const closed = await getDb()
    .update(polls)
    .set({ expires_at: new Date().toISOString() })
    .where(ownedBy(parsed.data, user.id))
    .returning({ id: polls.id });

  if (closed.length === 0) return { error: "Could not close the poll." };
  // Its closing email (if any) is due right away.
  await noteReminderDue(new Date().toISOString());
  revalidatePath("/my-polls");
  return {};
}

/** The poll, but only if this user owns it: every owner action goes through this. */
function ownedBy(pollId: string, userId: string) {
  return and(eq(polls.id, pollId), eq(polls.owner_id, userId));
}

const closesAtSchema = z.iso.datetime({ offset: true }).nullable();

/**
 * Opens a closed poll again, either until `closesAt` or, when that's null,
 * until closed by hand. Its closing email has already gone out and isn't
 * sent again.
 */
export async function reopenPoll(pollId: unknown, closesAt: unknown): Promise<{ error?: string }> {
  const parsedId = pollIdSchema.safeParse(pollId);
  if (!parsedId.success) return { error: "Unknown poll." };
  const parsedClose = closesAtSchema.safeParse(closesAt);
  if (!parsedClose.success) return { error: "Pick when the poll should close." };

  if (parsedClose.data !== null) {
    const minutesAway = (new Date(parsedClose.data).getTime() - Date.now()) / 60_000;
    if (minutesAway < 1) return { error: "Pick a closing time in the future." };
    if (minutesAway > MAX_EXPIRY_MINUTES) return { error: "Polls can stay open for at most 1 year." };
  }

  const user = await getUser();
  if (!user) return { error: "Sign in to reopen polls." };
  if ((await getPlan(user)) !== "pro" && (await countOpenPolls(user.id)) >= FREE_POLL_LIMIT) {
    return {
      error: `Free accounts can have ${FREE_POLL_LIMIT} open polls. Close one to reopen this.`,
    };
  }

  try {
    const reopened = await getDb()
      .update(polls)
      // Its invites went when it closed; new ones get a new automatic reminder.
      .set({ expires_at: parsedClose.data, invites_auto_reminded_at: null })
      .where(ownedBy(parsedId.data, user.id))
      .returning({ id: polls.id });
    if (reopened.length === 0) return { error: "Could not reopen the poll." };
    await noteReminderDue(parsedClose.data);
  } catch {
    // The open-poll cap in the database trigger, if the check above raced.
    return { error: "Could not reopen the poll." };
  }
  revalidatePath("/my-polls");
  return {};
}

export async function deletePoll(pollId: unknown): Promise<{ error?: string }> {
  const parsed = pollIdSchema.safeParse(pollId);
  if (!parsed.success) return { error: "Unknown poll." };

  const user = await getUser();
  if (!user) return { error: "Sign in to delete polls." };

  // Options, votes, reminders and suggestions cascade.
  const deleted = await getDb()
    .delete(polls)
    .where(ownedBy(parsed.data, user.id))
    .returning({ id: polls.id });
  if (deleted.length === 0) return { error: "Could not delete the poll." };
  revalidatePath("/my-polls");
  return {};
}
