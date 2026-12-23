"use server";

import { getRequestLocale } from "@/lib/i18n/request";
import { submitVoteSchema } from "@/lib/schemas";
import { isConfirmedAddress, isOwnAccountAddress, sendResultsConfirmation } from "@/lib/results-email";
import { checkVoteRateLimit } from "@/lib/ratelimit";
import { getClientIp, getOrCreateParticipantHash } from "@/lib/identity";
import { and, count, eq, ne, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getDb } from "@/db";
import { options, pollInvites, pollParticipations, pollVoters, polls, voteReminders, votes } from "@/db/schema";
import type { VoteValue } from "@/lib/types";
import { getUser } from "@/lib/auth";
import { noteReminderDue } from "@/lib/reminders";
import { closeIfEveryoneVoted, inviteFor, markInviteVoted } from "@/lib/invites";
import { hasPollAccess } from "@/lib/poll-password";
import { recordEvent } from "@/lib/analytics";

export type SubmitVoteResult =
  | {
      ok: true;
      updated: boolean;
      /** The results address still needs confirming from the email just sent. */
      resultsEmailPending?: boolean;
    }
  | { ok: false; error: string };

/** Casts a vote, or replaces this voter's existing vote in the same poll. */
export async function submitVote(input: unknown): Promise<SubmitVoteResult> {
  const ip = await getClientIp();
  const { success } = await checkVoteRateLimit(ip);
  if (!success) {
    return { ok: false, error: "Too many votes from this connection. Try again shortly." };
  }

  const parsed = submitVoteSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Something was off with that vote. Try again." };
  }
  const { pollId, value, reminderEmail, inviteToken, voterId } = parsed.data;

  const db = getDb();
  const [[poll], pollOptions] = await Promise.all([
    db
      .select({
        poll_type: polls.poll_type,
        starts_at: polls.starts_at,
        expires_at: polls.expires_at,
        max_voters: polls.max_voters,
        max_selections: polls.max_selections,
        is_pro: polls.is_pro,
        allow_voter_emails: polls.allow_voter_emails,
        id: polls.id,
        owner_id: polls.owner_id,
        password_hash: polls.password_hash,
        show_voters: polls.show_voters,
        title: polls.title,
      })
      .from(polls)
      .where(eq(polls.id, pollId)),
    db.select({ id: options.id }).from(options).where(eq(options.poll_id, pollId)),
  ]);

  if (!poll) {
    return { ok: false, error: "This poll couldn't be found." };
  }

  if (!(await hasPollAccess(poll, inviteToken))) {
    return { ok: false, error: "This poll needs its password. Reload the page to enter it." };
  }

  if (poll.starts_at && new Date(poll.starts_at) > new Date()) {
    return { ok: false, error: "Voting hasn't opened yet." };
  }

  if (poll.expires_at && new Date(poll.expires_at) < new Date()) {
    return { ok: false, error: "This poll has closed." };
  }

  if (value.kind !== poll.poll_type) {
    return { ok: false, error: "This vote doesn't match the poll type." };
  }

  const validOptionIds = new Set(pollOptions.map((o) => o.id));
  const referencedIds = referencedOptionIds(value);
  if (referencedIds.some((id) => !validOptionIds.has(id))) {
    return { ok: false, error: "That vote referenced an option that no longer exists." };
  }

  if (value.kind === "multi") {
    const unique = new Set(value.selected);
    if (unique.size !== value.selected.length) {
      return { ok: false, error: "Something was off with that vote. Try again." };
    }
    if (poll.max_selections && unique.size > poll.max_selections) {
      return { ok: false, error: `You can pick at most ${poll.max_selections} options.` };
    }
  }

  const participantHash = await getOrCreateParticipantHash();

  // On a poll that shows who voted, the ballot goes under a name from the
  // creator's list, and a name holds one ballot: someone else's is locked.
  let voterName: string | null = null;
  if (poll.show_voters) {
    if (!voterId) return { ok: false, error: "Pick your name first." };
    const [voter] = await db
      .select({ name: pollVoters.name })
      .from(pollVoters)
      .where(and(eq(pollVoters.id, voterId), eq(pollVoters.poll_id, pollId)));
    if (!voter) return { ok: false, error: "That name isn't on this poll's list anymore. Reload and pick yours." };
    voterName = voter.name;
    // A name the creator invited by email belongs to that invite's link, and
    // an invite link votes under its own name only.
    const [mine, [reserved]] = await Promise.all([
      inviteFor(pollId, inviteToken),
      db.select({ id: pollInvites.id }).from(pollInvites).where(eq(pollInvites.voter_id, voterId)),
    ]);
    if (mine?.voterId && mine.voterId !== voterId) {
      return { ok: false, error: "Your invite is for another name on the list. Reload to vote under it." };
    }
    if (reserved && reserved.id !== mine?.id) {
      return { ok: false, error: `${voter.name} was invited by email. Vote through the link in that email.` };
    }
    const [taken] = await db
      .select({ id: votes.id })
      .from(votes)
      .where(and(eq(votes.voter_id, voterId), ne(votes.participant_hash, participantHash)));
    if (taken) return { ok: false, error: nameTaken(voter.name) };
  }
  const voter_id = poll.show_voters ? (voterId ?? null) : null;

  const ballot = and(eq(votes.poll_id, pollId), eq(votes.participant_hash, participantHash));
  const [existing] = await db.select({ id: votes.id }).from(votes).where(ballot);
  const isUpdate = Boolean(existing);

  const full = { ok: false as const, error: "This poll has reached its free-tier voter limit." };
  try {
    // One ballot per voter per poll; voting again replaces only its value.
    // Changing an existing vote never counts against the cap. A new ballot on
    // a free poll locks the poll row while it counts, so votes arriving at the
    // same moment can't all squeeze past the cap.
    const saved = await db.transaction(async (tx) => {
      if (!isUpdate && !poll.is_pro) {
        await tx.select({ id: polls.id }).from(polls).where(eq(polls.id, pollId)).for("update");
        const [{ n }] = await tx.select({ n: count() }).from(votes).where(eq(votes.poll_id, pollId));
        if (n >= poll.max_voters) return false;
      }
      await tx
        .insert(votes)
        .values({ poll_id: pollId, participant_hash: participantHash, value, voter_id })
        .onConflictDoUpdate({
          target: [votes.poll_id, votes.participant_hash],
          set: { value: sql`excluded.value`, voter_id: sql`excluded.voter_id`, updated_at: sql`now()` },
        });
      return true;
    });
    if (!saved) return full;
  } catch (error) {
    // Two people picking the same free name at once: the unique index lets one in.
    if (voterName && String((error as { cause?: { code?: string } })?.cause?.code ?? (error as { code?: string })?.code) === "23505") {
      return { ok: false, error: nameTaken(voterName) };
    }
    console.error("[vote] save failed", error);
    return { ok: false, error: "Could not record your vote. Please try again." };
  }

  await recordEvent("vote_cast", {
    path: "/p/:id",
    props: { poll_type: poll.poll_type, updated: isUpdate, invited: Boolean(inviteToken) },
  });

  // Signed-in voters see the poll under "Voted in" on My polls, on any device.
  // It's also how the creator's own vote counts toward closing it.
  const user = await getUser();
  if (user) {
    await db.insert(pollParticipations).values({ user_id: user.id, poll_id: pollId }).onConflictDoNothing();
  }

  if (inviteToken) await markInviteVoted(pollId, inviteToken);
  // The last vote the poll waited for can be an invitee's or the creator's.
  if (inviteToken || (user && user.id === poll.owner_id)) {
    if (await closeIfEveryoneVoted(pollId)) {
      // Its closing email (if any) is due right away.
      await noteReminderDue(new Date().toISOString());
      revalidatePath(`/p/${pollId}`, "layout");
    }
  }

  // Voter opt-in to the results email, only when the creator allowed it.
  // A blank address means "not subscribed" and clears any earlier opt-in.
  let resultsEmailPending = false;
  if (poll.allow_voter_emails) {
    if (reminderEmail) {
      // The same address as before keeps its confirmation; a new one is
      // mailed only after its owner confirms, unless it's the voter's own
      // account address.
      const reminder = and(eq(voteReminders.poll_id, pollId), eq(voteReminders.participant_hash, participantHash));
      const [earlier] = await db.select({ email: voteReminders.email, confirmed_at: voteReminders.confirmed_at }).from(voteReminders).where(reminder);
      const sameAddress = earlier && earlier.email.trim().toLowerCase() === reminderEmail.trim().toLowerCase();
      const confirmedAt = sameAddress
        ? earlier.confirmed_at
        : (await isConfirmedAddress(reminderEmail, user))
          ? new Date().toISOString()
          : null;
      // Clearing the failure stamp: a corrected address shouldn't wait out
      // the retry pause earned by the old one.
      const locale = await getRequestLocale();
      await db
        .insert(voteReminders)
        .values({ poll_id: pollId, participant_hash: participantHash, email: reminderEmail, confirmed_at: confirmedAt, locale })
        .onConflictDoUpdate({
          target: [voteReminders.poll_id, voteReminders.participant_hash],
          set: { email: reminderEmail, last_attempt_at: null, confirmed_at: confirmedAt, locale },
        });
      if (confirmedAt) {
        await noteReminderDue(poll.expires_at);
      } else if (!sameAddress) {
        await sendResultsConfirmation(pollId, poll.title, reminderEmail, locale);
      }
      // The same answer whether or not the address confirmed before (only
      // its signed-in owner is told it needn't), so voting can't be used to
      // find out who uses Pickly.
      resultsEmailPending = !isOwnAccountAddress(reminderEmail, user);
    } else {
      await db
        .delete(voteReminders)
        .where(and(eq(voteReminders.poll_id, pollId), eq(voteReminders.participant_hash, participantHash)));
    }
  }

  return { ok: true, updated: isUpdate, resultsEmailPending };
}

function nameTaken(name: string): string {
  return `${name} has already voted. If that wasn't them, the poll's creator can free the name.`;
}

function referencedOptionIds(value: VoteValue): string[] {
  switch (value.kind) {
    case "ranked":
      return value.order;
    case "score":
      return Object.keys(value.scores);
    case "swipe":
      return Object.keys(value.likes);
    case "multi":
      return value.selected;
    case "availability":
      return Object.keys(value.answers);
  }
}
