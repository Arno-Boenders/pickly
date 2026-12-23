"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { editPollSchema } from "@/lib/schemas";
import { compactMetadata, optionKind, toOptionRow } from "@/lib/options";
import { checkPollCreateRateLimit } from "@/lib/ratelimit";
import { getClientIp } from "@/lib/identity";
import { and, count, eq, inArray, sql } from "drizzle-orm";
import { getDb, type Db } from "@/db";
import { options, pollVoters, polls, votes } from "@/db/schema";
import { rememberCreatedPoll } from "@/lib/created-polls";
import { onlyOwnImages } from "@/lib/image-store";
import { FREE_POLL_LIMIT } from "@/lib/limits";
import { MAX_EXPIRY_MINUTES } from "@/lib/expiry";
import { canManagePoll } from "@/lib/poll-access";
import { countOpenPolls, getPlan } from "@/lib/plan";
import { hashPollPassword } from "@/lib/poll-password";
import { getProOnly } from "@/lib/plan-features";
import { canUse } from "@/lib/pro-features";
import type { VoteValue } from "@/lib/types";
import { getUser } from "@/lib/auth";
import { noteReminderDue } from "@/lib/reminders";
import { autoReminderAt } from "@/lib/invites";
import { insertPoll } from "@/lib/create-poll";
import { getRequestLocale } from "@/lib/i18n/request";

export type CreatePollState = { error: string | null };

/**
 * Creates the poll and opens it, or its invite page when `then` is "invite".
 * `source` is what the form started from ("starter:dinner", "template",
 * "blank"), only for the analytics.
 */
export async function createPoll(input: unknown, then?: unknown, source?: unknown): Promise<CreatePollState> {
  const ip = await getClientIp();
  const { success } = await checkPollCreateRateLimit(ip);
  if (!success) {
    return { error: "Too many polls created recently. Try again in a few minutes." };
  }

  const result = await insertPoll(input, {
    user: await getUser(),
    source: typeof source === "string" ? source : "blank",
    then: then === "invite" ? "invite" : "share",
    path: "/create",
    locale: await getRequestLocale(),
  });
  if (result.error !== undefined) return { error: result.error };
  const { pollId } = result;

  // Track anonymous creations so the browser can claim them after signing up.
  await rememberCreatedPoll(pollId);

  // Signed out, the invite page asks you to sign in and then claims the poll.
  redirect(then === "invite" ? `/p/${pollId}/invite` : `/p/${pollId}`);
}

export type EditPollState = { error: string | null };

/**
 * Saves an edited poll: its question, settings, options and closing time.
 * Only the creator may (see `canManagePoll`), which covers anonymous polls
 * too. The Pro rules are checked here for readable errors; the database
 * triggers hold the same line.
 *
 * Once anyone has voted, the voting style and the kind of option stay put:
 * ballots are shaped by both. Options can still be added, edited and
 * removed; a removed option is taken out of every ballot that mentioned it.
 */
export async function updatePoll(input: unknown): Promise<EditPollState> {
  const parsed = editPollSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid poll." };
  }
  const data = parsed.data;
  if (!(await onlyOwnImages(data.options))) return { error: "Pictures have to be uploaded here. Add them again with the image button." };

  const db = getDb();
  const [[poll], stored, [{ n: voteCount }]] = await Promise.all([
    db.select().from(polls).where(eq(polls.id, data.pollId)),
    db.select().from(options).where(eq(options.poll_id, data.pollId)),
    db.select({ n: count() }).from(votes).where(eq(votes.poll_id, data.pollId)),
  ]);
  if (!poll) return { error: "This poll couldn't be found." };
  if (!(await canManagePoll(poll))) {
    return { error: "Only the poll's creator can edit it." };
  }

  const storedIds = new Set(stored.map((o) => o.id));
  if (data.optionIds.some((id) => id !== null && !storedIds.has(id))) {
    return { error: "Some options changed while you were editing. Reload and try again." };
  }

  if (voteCount > 0) {
    if (data.pollType !== poll.poll_type) {
      return { error: "People have voted already, so the voting style can't change." };
    }
    const storedKind = stored[0] ? optionKind(stored[0].metadata) : null;
    if (storedKind && data.options.some((o) => o.kind !== storedKind)) {
      return { error: "People have voted already, so the kind of option can't change." };
    }
  }

  // Pro features follow the poll, as the database triggers do: a free poll
  // stays free even if its creator upgrades later. What a poll already has
  // stays when a feature turns Pro; it just can't be switched on.
  const proOnly = await getProOnly();
  if (data.allowSuggestions && !poll.allow_suggestions && !canUse("suggestions", poll.is_pro, proOnly)) {
    return { error: "Voter suggestions are a Pro feature. Turn them off to save this poll." };
  }

  // No new password keeps the current one; switching protection off drops it.
  if (data.passwordProtected && !data.password && !poll.password_hash) {
    return { error: "Enter a password for the poll, or turn the password off." };
  }
  if (data.password && !canUse("passwords", poll.is_pro, proOnly)) {
    return { error: "Password-protected polls are a Pro feature. Turn the password off to save this poll." };
  }
  const passwordHash = !data.passwordProtected
    ? null
    : data.password
      ? await hashPollPassword(data.password)
      : poll.password_hash;

  const closesAt = data.closesAt ? new Date(data.closesAt) : null;
  const closingChanged = (closesAt?.getTime() ?? null) !== (poll.expires_at ? new Date(poll.expires_at).getTime() : null);
  if (closingChanged && closesAt) {
    const minutesAway = (closesAt.getTime() - Date.now()) / 60_000;
    if (minutesAway < 1) return { error: "Pick a closing time in the future." };
    if (minutesAway > MAX_EXPIRY_MINUTES) return { error: "Polls can stay open for at most 1 year." };
    if (poll.starts_at && closesAt <= new Date(poll.starts_at)) {
      return { error: "The poll has to close after voting opens." };
    }
  }

  // Reopening a closed poll counts towards a free account's open polls, as
  // it does from "My polls".
  const wasClosed = Boolean(poll.expires_at && new Date(poll.expires_at) <= new Date());
  if (wasClosed && closingChanged && poll.owner_id) {
    if (
      (await getPlan({ id: poll.owner_id })) !== "pro" &&
      (await countOpenPolls(poll.owner_id)) >= FREE_POLL_LIMIT
    ) {
      return {
        error: `Free accounts can have ${FREE_POLL_LIMIT} open polls. Close one from “My polls” to reopen this.`,
      };
    }
  }

  // Who voted what: fixed once anyone has voted, so earlier anonymous ballots
  // never get names (or named ones lose them).
  if (voteCount > 0 && Boolean(data.showVoters) !== poll.show_voters) {
    return { error: "People have voted already, so whether names show can't change any more." };
  }
  const wantedNames = data.showVoters ? data.voterNames : [];
  if (!poll.is_pro && wantedNames.length > 20) {
    return { error: "Free polls take up to 20 voters, so list 20 names at most." };
  }
  // Names are matched by spelling (any case); a name that voted can't be
  // dropped here, since that would delete the vote.
  const storedVoters = await db.select().from(pollVoters).where(eq(pollVoters.poll_id, poll.id));
  const wantedLower = new Set(wantedNames.map((n) => n.toLowerCase()));
  const droppedVoters = storedVoters.filter((v) => !wantedLower.has(v.name.toLowerCase()));
  if (droppedVoters.length > 0) {
    const voted = await db
      .select({ voter_id: votes.voter_id })
      .from(votes)
      .where(inArray(votes.voter_id, droppedVoters.map((v) => v.id)));
    const votedNames = droppedVoters.filter((v) => voted.some((x) => x.voter_id === v.id)).map((v) => v.name);
    if (votedNames.length > 0) {
      return {
        error: `${votedNames.join(", ")} already voted, so the name can't be removed. Remove the vote from the results first.`,
      };
    }
  }
  const storedByName = new Map(storedVoters.map((v) => [v.name.toLowerCase(), v.id]));

  const keptIds = new Set(data.optionIds.filter((id): id is string => id !== null));
  const removedIds = stored.filter((o) => !keptIds.has(o.id)).map((o) => o.id);
  const rows = data.options.map((option, index) => {
    const { title, metadata } = toOptionRow(option, index);
    return { title, position: index, metadata: compactMetadata(metadata) };
  });

  // All of it or nothing, so a failed save never leaves half an edit.
  try {
    await db.transaction(async (tx) => {
      await tx
        .update(polls)
        .set({
          title: data.title,
          description: data.description ?? null,
          poll_type: data.pollType,
          max_selections: data.pollType === "multi" ? data.maxSelections : null,
          allow_voter_emails: data.allowVoterEmails,
          allow_suggestions: data.allowSuggestions,
          show_voters: Boolean(data.showVoters),
          expires_at: closesAt ? closesAt.toISOString() : null,
          password_hash: passwordHash,
          // A new deadline gets its own automatic reminder.
          ...(closingChanged ? { invites_auto_reminded_at: null } : {}),
        })
        .where(eq(polls.id, poll.id));

      if (removedIds.length > 0) {
        await tx.delete(options).where(inArray(options.id, removedIds));
      }
      for (const [index, row] of rows.entries()) {
        const id = data.optionIds[index];
        if (id) await tx.update(options).set(row).where(eq(options.id, id));
      }
      const inserts = rows
        .filter((_, index) => data.optionIds[index] === null)
        .map((row) => ({ ...row, poll_id: poll.id }));
      if (inserts.length > 0) await tx.insert(options).values(inserts);

      if (removedIds.length > 0 && voteCount > 0) {
        await dropOptionsFromVotes(tx, poll.id, new Set(removedIds));
      }

      if (droppedVoters.length > 0) {
        // Someone may have voted under one of these since the check above:
        // never delete a name that holds a ballot, and undo the edit instead.
        const deleted = await tx
          .delete(pollVoters)
          .where(
            and(
              inArray(pollVoters.id, droppedVoters.map((v) => v.id)),
              sql`not exists (select 1 from votes where votes.voter_id = ${pollVoters.id})`,
            ),
          )
          .returning({ id: pollVoters.id });
        if (deleted.length !== droppedVoters.length) throw new NameJustVoted();
      }
      for (const [position, name] of wantedNames.entries()) {
        const id = storedByName.get(name.toLowerCase());
        if (id) await tx.update(pollVoters).set({ name, position }).where(eq(pollVoters.id, id));
        else await tx.insert(pollVoters).values({ poll_id: poll.id, name, position });
      }
    });
  } catch (error) {
    if (error instanceof NameJustVoted) {
      return { error: "Someone just voted under a name you removed. Reload to see their vote, then try again." };
    }
    console.error("[poll] edit failed", error);
    return { error: "Could not save the poll. Please try again." };
  }

  // Reminders already saved for this poll now fall due at the new time, and
  // so does the automatic reminder to invitees who haven't voted.
  if (closingChanged) {
    const expires_at = closesAt?.toISOString() ?? null;
    await noteReminderDue(expires_at);
    await noteReminderDue(autoReminderAt({ ...poll, expires_at }));
  }

  revalidatePath("/my-polls");
  redirect(`/p/${poll.id}`);
}

/** Rolls an edit back when a name it drops picked up a vote meanwhile. */
class NameJustVoted extends Error {}

/**
 * Takes removed options out of the ballots that mention them. Tallies skip
 * unknown ids anyway, but a voter changing their vote would otherwise send
 * them back and be told the option no longer exists.
 */
async function dropOptionsFromVotes(
  tx: Parameters<Parameters<Db["transaction"]>[0]>[0],
  pollId: string,
  removed: Set<string>,
) {
  const ballots = await tx
    .select({ id: votes.id, value: votes.value })
    .from(votes)
    .where(eq(votes.poll_id, pollId));
  const keep = (id: string) => !removed.has(id);
  const withoutRemoved = <T>(record: Record<string, T>) =>
    Object.fromEntries(Object.entries(record).filter(([id]) => keep(id)));

  for (const { id, value } of ballots) {
    let next: VoteValue;
    switch (value.kind) {
      case "ranked":
        next = { ...value, order: value.order.filter(keep) };
        break;
      case "score":
        next = { ...value, scores: withoutRemoved(value.scores) };
        break;
      case "swipe":
        next = { ...value, likes: withoutRemoved(value.likes) };
        break;
      case "multi":
        next = { ...value, selected: value.selected.filter(keep) };
        break;
      case "availability":
        next = { ...value, answers: withoutRemoved(value.answers) };
        break;
    }
    if (JSON.stringify(next) !== JSON.stringify(value)) {
      await tx.update(votes).set({ value: next }).where(eq(votes.id, id));
    }
  }
}
