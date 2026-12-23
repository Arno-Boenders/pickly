"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { and, eq, inArray, isNull } from "drizzle-orm";
import { getDb } from "@/db";
import { pollInvites, pollVoters, polls, votes } from "@/db/schema";
import { getUser } from "@/lib/auth";
import { sendEmails, type EmailMessage } from "@/lib/email";
import {
  autoReminderAt,
  claimReminders,
  closeIfEveryoneVoted,
  inviteMessages,
  optedOut,
  releaseReminders,
} from "@/lib/invites";
import { inviteLimit, MAX_NAMED_VOTERS, NUDGE_INTERVAL_HOURS } from "@/lib/limits";
import { noteReminderDue } from "@/lib/reminders";
import { checkInviteEmailRateLimit } from "@/lib/ratelimit";
import type { Poll } from "@/lib/types";

const pollIdSchema = z.string().uuid();
const emailSchema = z.email().max(254);
/** On polls that show who voted: one address per name. */
const namedSchema = z
  .array(z.object({ voterId: z.string().uuid(), email: z.string().trim() }))
  .max(MAX_NAMED_VOTERS);

type Managed = { poll: Poll; user: { id: string; email: string } } | { error: string };

/** The poll, if the signed-in user owns it and it's still open. An account
 * is required: the emails name the creator and replies go to them. */
async function managedPoll(pollId: unknown): Promise<Managed> {
  const parsed = pollIdSchema.safeParse(pollId);
  if (!parsed.success) return { error: "Unknown poll." };
  const user = await getUser();
  if (!user) return { error: "Sign in to invite voters." };
  const [poll] = await getDb()
    .select()
    .from(polls)
    .where(and(eq(polls.id, parsed.data), eq(polls.owner_id, user.id)));
  if (!poll) return { error: "Unknown poll." };
  if (poll.expires_at && new Date(poll.expires_at) <= new Date()) {
    return { error: "This poll has closed." };
  }
  return { poll, user };
}

export type SendInvitesResult = {
  error?: string;
  sent?: number;
  /** Addresses left out because they opted out of Pickly poll emails. */
  optedOut?: number;
};

/**
 * Invites the addresses in `emails` (separated by commas, spaces or new
 * lines), and retries any earlier invite whose email didn't go out. On a poll
 * that shows who voted, addresses come in `named` instead, each with the
 * name it's for: that invite's link is the only way to vote under the name.
 */
export async function sendInvites(pollId: unknown, emails: unknown, named: unknown = []): Promise<SendInvitesResult> {
  if (typeof emails !== "string" || emails.length > 20_000) return { error: "Too many addresses." };
  const parsedNamed = namedSchema.safeParse(named);
  if (!parsedNamed.success) return { error: "Something was off with the names. Reload and try again." };
  const managed = await managedPoll(pollId);
  if ("error" in managed) return managed;
  const { poll, user } = managed;

  const pairs = parsedNamed.data.filter((p) => p.email !== "");
  if (poll.show_voters ? emails.trim() !== "" : pairs.length > 0) {
    return { error: "Something was off with the addresses. Reload and try again." };
  }
  const listed = poll.show_voters ? pairs.map((p) => p.email) : emails.split(/[\s,;]+/).filter(Boolean);
  const invalid = listed.find((email) => !emailSchema.safeParse(email).success);
  if (invalid) return { error: `“${invalid.slice(0, 80)}” isn't an email address.` };
  if (poll.show_voters && new Set(listed.map((e) => e.toLowerCase())).size !== listed.length) {
    return { error: "Each address can only be invited once." };
  }

  const db = getDb();
  const existing = await db
    .select({ email: pollInvites.email, voterId: pollInvites.voter_id })
    .from(pollInvites)
    .where(eq(pollInvites.poll_id, poll.id));
  // Each name gets one invite, and only names on this poll's list.
  const voterIdFor = new Map(pairs.map((p) => [p.email.toLowerCase(), p.voterId]));
  if (poll.show_voters && pairs.length > 0) {
    const names = await db.select({ id: pollVoters.id }).from(pollVoters).where(eq(pollVoters.poll_id, poll.id));
    const onList = new Set(names.map((n) => n.id));
    const invitedNames = new Set(existing.map((e) => e.voterId));
    if (pairs.some((p) => !onList.has(p.voterId) || invitedNames.has(p.voterId))) {
      return { error: "Some of those names were invited already or aren't on the list. Reload and try again." };
    }
    // Someone already voted under the name: the invite would arrive at a taken name.
    const used = await db
      .select({ name: pollVoters.name })
      .from(votes)
      .innerJoin(pollVoters, eq(pollVoters.id, votes.voter_id))
      .where(inArray(votes.voter_id, pairs.map((p) => p.voterId)));
    if (used.length > 0) {
      return {
        error: `${used.map((u) => u.name).join(", ")} voted already. If that wasn't them, remove the vote from the results first.`,
      };
    }
  }
  const taken = new Set(existing.map((invite) => invite.email.toLowerCase()));
  const fresh = [...new Set(listed.map((email) => email.toLowerCase()))].filter((email) => !taken.has(email));

  const skipped = await optedOut(fresh);
  const toAdd = fresh.filter((email) => !skipped.has(email));
  const limit = inviteLimit(poll);
  if (existing.length + toAdd.length > limit) {
    return {
      error: `This poll can have ${limit} invited voters. You have ${Math.max(0, limit - existing.length)} left.`,
    };
  }

  if (toAdd.length > 0) {
    await db
      .insert(pollInvites)
      .values(toAdd.map((email) => ({ poll_id: poll.id, email, voter_id: voterIdFor.get(email) ?? null })))
      .onConflictDoNothing();
    // The addresses are deleted when the poll closes, by the reminders cron.
    await noteReminderDue(poll.expires_at);
  }

  // Claim every unsent invite before sending, so a double click can't mail
  // anyone twice. A failed send hands them back.
  const now = new Date().toISOString();
  const claimed = await db
    .update(pollInvites)
    .set({ invited_at: now })
    .where(and(eq(pollInvites.poll_id, poll.id), isNull(pollInvites.invited_at)))
    .returning({ id: pollInvites.id, email: pollInvites.email });

  const { notSent, ...result } = await deliver(user.id, inviteMessages("invite", poll, user.email, claimed));
  const unsent = claimed.filter((invite) => notSent.includes(invite.email));
  if (unsent.length > 0) {
    await db
      .update(pollInvites)
      .set({ invited_at: null })
      .where(inArray(pollInvites.id, unsent.map((invite) => invite.id)));
  }
  if (unsent.length < claimed.length && poll.auto_remind_invites && !poll.invites_auto_reminded_at) {
    await noteReminderDue(autoReminderAt(poll));
  }
  revalidatePath(`/p/${poll.id}/invite`);
  return { ...result, optedOut: skipped.size };
}

/**
 * Emails everyone invited who hasn't voted yet, at most once every
 * NUDGE_INTERVAL_HOURS per poll and MAX_NUDGES_PER_INVITE times per person.
 */
export async function remindInvitees(pollId: unknown): Promise<{ error?: string; sent?: number }> {
  const managed = await managedPoll(pollId);
  if ("error" in managed) return managed;
  const { poll, user } = managed;
  if (poll.starts_at && new Date(poll.starts_at) > new Date()) {
    return { error: "Voting hasn't opened yet." };
  }

  const { claimed, tooSoon } = await claimReminders(poll.id);
  if (claimed.length === 0) {
    return {
      error: tooSoon
        ? `You can send the next reminder ${NUDGE_INTERVAL_HOURS} hours after the last one.`
        : "There's nobody left to remind.",
    };
  }

  const { notSent, ...result } = await deliver(user.id, inviteMessages("nudge", poll, user.email, claimed));
  // Hand back only the reminders that didn't go out.
  await releaseReminders(claimed.filter((invitee) => notSent.includes(invitee.email)));
  revalidatePath(`/p/${poll.id}/invite`);
  return result;
}

/** `notSent` lists the addresses that weren't mailed. */
async function deliver(
  userId: string,
  messages: EmailMessage[],
): Promise<{ error?: string; sent?: number; notSent: string[] }> {
  if (messages.length === 0) return { sent: 0, notSent: [] };
  const { success } = await checkInviteEmailRateLimit(userId, messages.length);
  if (!success) {
    return { error: "You've sent a lot of invites today. Try again tomorrow.", notSent: messages.map((m) => m.to) };
  }
  const { ok, failed } = await sendEmails(messages);
  return ok
    ? { sent: messages.length, notSent: [] }
    : { error: "Some emails couldn't be sent. Try again in a moment.", notSent: failed };
}

/** Turns the automatic reminder before closing on or off. */
export async function setAutoRemind(pollId: unknown, on: unknown): Promise<{ error?: string }> {
  if (typeof on !== "boolean") return { error: "Something went wrong." };
  const managed = await managedPoll(pollId);
  if ("error" in managed) return managed;
  const { poll } = managed;

  await getDb().update(polls).set({ auto_remind_invites: on }).where(eq(polls.id, poll.id));
  if (on && !poll.invites_auto_reminded_at) await noteReminderDue(autoReminderAt(poll));
  revalidatePath(`/p/${poll.id}/invite`);
  return {};
}

/** Turns "close voting once everyone has voted" on or off. If the creator
 * and everyone invited have already, turning it on closes the poll there and then. */
export async function setCloseWhenAllVoted(pollId: unknown, on: unknown): Promise<{ error?: string; closed?: boolean }> {
  if (typeof on !== "boolean") return { error: "Something went wrong." };
  const managed = await managedPoll(pollId);
  if ("error" in managed) return managed;
  const { poll } = managed;

  await getDb().update(polls).set({ close_when_all_voted: on }).where(eq(polls.id, poll.id));
  const closed = on && (await closeIfEveryoneVoted(poll.id));
  if (closed) await noteReminderDue(new Date().toISOString());
  revalidatePath(`/p/${poll.id}`, "layout");
  return { closed };
}

export async function removeInvite(pollId: unknown, inviteId: unknown): Promise<{ error?: string }> {
  const parsedId = pollIdSchema.safeParse(inviteId);
  if (!parsedId.success) return { error: "Unknown invite." };
  const managed = await managedPoll(pollId);
  if ("error" in managed) return managed;

  await getDb()
    .delete(pollInvites)
    .where(and(eq(pollInvites.id, parsedId.data), eq(pollInvites.poll_id, managed.poll.id)));
  // Taking off the last person who hadn't voted can finish the poll.
  if (await closeIfEveryoneVoted(managed.poll.id)) {
    await noteReminderDue(new Date().toISOString());
    revalidatePath(`/p/${managed.poll.id}`, "layout");
  }
  revalidatePath(`/p/${managed.poll.id}/invite`);
  return {};
}
