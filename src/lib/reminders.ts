import "server-only";
import { isLocale } from "@/lib/i18n/config";
import { and, asc, eq, inArray, isNotNull, isNull, lt, lte, or, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { options, pollReminders, polls, voteReminders, votes } from "@/db/schema";
import { cloudflareEnv } from "@/lib/cloudflare";
import { closingEmail } from "@/lib/closing-email";
import { sendEmail } from "@/lib/email";
import {
  autoReminderDue,
  awaitingAutoReminder,
  deleteClosedPollInvites,
  optedOut,
  sendDueAutoReminders,
  unsubscribeUrl,
} from "@/lib/invites";
import { checkResultsEmailRateLimit } from "@/lib/ratelimit";
import { pollUrl } from "@/lib/site-url";
import type { PollType } from "@/lib/types";
import { tallyVotes } from "@/lib/voting/tally";

type DuePoll = { title: string; poll_type: PollType; password_hash: string | null; expires_at: string | null };
type Recipient = { table: "poll_reminders" | "vote_reminders"; participantHash?: string; locale: string };

/** How long a reminder whose send failed rests before the next try. Keep in
 * sync with the interval in nextDueAt. */
const RETRY_AFTER_MS = 60 * 60 * 1000;

/** A results email held back by its address's daily budget is given up two
 * days after the poll closed, so a backlog can't build up for good. */
const UNCONFIRMED_KEPT_MS = 7 * 24 * 60 * 60 * 1000;
const UNCONFIRMED_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

const OVER_BUDGET_GIVE_UP_MS = 48 * 60 * 60 * 1000;

// When the next reminder falls due, kept in KV so the every-minute cron can
// skip the database (and let Neon sleep) until then. "none" = nothing pending.
// The daily run at 03:17 UTC ignores it, which covers a write that raced a
// run. (It used to be hourly, which woke an idle Neon 24 times a day.)
const NEXT_DUE_KEY = "reminders:next-due";

/** Whether a reminder may be due now. Without the KV binding: always. */
export async function remindersMaybeDue(): Promise<boolean> {
  const state = cloudflareEnv()?.STATE;
  if (!state) return true;
  const next = await state.get(NEXT_DUE_KEY);
  if (next === null) return true;
  if (next === "none") return false;
  return Date.parse(next) <= Date.now();
}

/**
 * Tells the cron a reminder falls due at `at` (a poll's closing time). Call
 * it wherever a reminder is saved or a poll's closing time moves.
 */
export async function noteReminderDue(at: string | null | undefined): Promise<void> {
  const state = cloudflareEnv()?.STATE;
  if (!state || !at) return;
  const next = await state.get(NEXT_DUE_KEY);
  if (next === null || next === "none" || Date.parse(at) < Date.parse(next)) {
    await state.put(NEXT_DUE_KEY, new Date(at).toISOString());
  }
}

/** The earliest moment any remaining reminder can be sent. */
async function nextDueAt(): Promise<string | null> {
  const [row] = await getDb().execute<{ due: string | null }>(sql`
    select min(due) as due from (
      select greatest(p.expires_at, r.last_attempt_at + interval '1 hour') as due
        from poll_reminders r join polls p on p.id = r.poll_id
        where p.expires_at is not null and r.confirmed_at is not null
      union all
      select greatest(p.expires_at, r.last_attempt_at + interval '1 hour')
        from vote_reminders r join polls p on p.id = r.poll_id
        where p.expires_at is not null and r.confirmed_at is not null
      union all
      select ${autoReminderDue} from polls where ${awaitingAutoReminder()}
      union all
      -- Invite addresses are deleted when their poll closes (deleteClosedPollInvites).
      select p.expires_at from polls p
        where p.expires_at is not null and exists (select 1 from poll_invites i where i.poll_id = p.id)
    ) d`).then((result) => result.rows);
  return row?.due ? new Date(row.due).toISOString() : null;
}

/**
 * Sends the automatic invite reminders that are due (src/lib/invites.ts),
 * then the "voting has closed" email for every poll whose closing time has
 * passed, to the creator (poll_reminders) and to any voters who opted in
 * (vote_reminders).
 *
 * Each reminder row is deleted once its email is sent, which makes this
 * idempotent and keeps every address only as long as it's needed. A failed
 * send is stamped instead, and rests for RETRY_AFTER_MS.
 */
export async function sendDueReminders(): Promise<{ sent: number; failed: number }> {
  const db = getDb();
  const now = new Date().toISOString();
  const retryBefore = new Date(Date.now() - RETRY_AFTER_MS).toISOString();
  const poll = { title: polls.title, poll_type: polls.poll_type, password_hash: polls.password_hash, expires_at: polls.expires_at, locale: polls.locale };

  // Invite addresses go as soon as their poll closes (src/lib/invites.ts),
  // and invitees who haven't voted get one reminder before it does.
  await deleteClosedPollInvites();
  await deleteUnconfirmedResultsEmails();
  const auto = await sendDueAutoReminders();

  // Due, and either never tried or rested long enough since a failure.
  const [creatorRows, voterRows] = await Promise.all([
    db
      .select({ poll_id: pollReminders.poll_id, email: pollReminders.email, poll })
      .from(pollReminders)
      .innerJoin(polls, eq(polls.id, pollReminders.poll_id))
      .where(
        and(
          lte(polls.expires_at, now),
          isNotNull(pollReminders.confirmed_at),
          or(isNull(pollReminders.last_attempt_at), lt(pollReminders.last_attempt_at, retryBefore)),
        ),
      )
      .limit(200),
    db
      .select({
        poll_id: voteReminders.poll_id,
        participant_hash: voteReminders.participant_hash,
        email: voteReminders.email,
        locale: voteReminders.locale,
        poll,
      })
      .from(voteReminders)
      .innerJoin(polls, eq(polls.id, voteReminders.poll_id))
      .where(
        and(
          lte(polls.expires_at, now),
          isNotNull(voteReminders.confirmed_at),
          or(isNull(voteReminders.last_attempt_at), lt(voteReminders.last_attempt_at, retryBefore)),
        ),
      )
      .limit(200),
  ]);

  // Group every due address under its poll so each poll is tallied once.
  const byPoll = new Map<string, { poll: DuePoll; recipients: Map<string, Recipient[]> }>();
  const add = (pollId: string, due: DuePoll, email: string, recipient: Recipient) => {
    const entry = byPoll.get(pollId) ?? { poll: due, recipients: new Map() };
    // One email per address per poll, even if a creator also voted — but
    // every row behind that address is settled by it, or the one left over
    // would be emailed again on the very next run.
    const key = email.trim().toLowerCase();
    entry.recipients.set(key, [...(entry.recipients.get(key) ?? []), recipient]);
    byPoll.set(pollId, entry);
  };
  for (const r of creatorRows) add(r.poll_id, r.poll, r.email, { table: "poll_reminders", locale: r.poll.locale });
  for (const r of voterRows) {
    add(r.poll_id, r.poll, r.email, { table: "vote_reminders", participantHash: r.participant_hash, locale: r.locale });
  }

  let sent = auto.sent;
  let failed = auto.failed;

  for (const [pollId, { poll: due, recipients }] of byPoll) {
    const [pollOptions, ballots] = await Promise.all([
      db.select().from(options).where(eq(options.poll_id, pollId)).orderBy(asc(options.position)),
      db.select({ id: votes.id, value: votes.value, voter_id: votes.voter_id }).from(votes).where(eq(votes.poll_id, pollId)),
    ]);
    const tally = tallyVotes(due.poll_type, pollOptions, ballots);
    const resultsUrl = `${pollUrl(pollId)}/results`;
    const unsubscribed = await optedOut([...recipients.keys()]);

    for (const [email, rows] of recipients) {
      // Anyone can type any address in, so the address's own opt-out and a
      // daily budget per address decide. Opted out: dropped. Over budget:
      // put off like a failed send, so filling someone's budget can't make
      // them miss results they asked for.
      if (unsubscribed.has(email)) {
        for (const recipient of rows) await settle(pollId, recipient, true);
        continue;
      }
      if (!(await checkResultsEmailRateLimit(email)).success) {
        const stale = Date.parse(due.expires_at ?? "") < Date.now() - OVER_BUDGET_GIVE_UP_MS;
        if (stale) console.warn(`[reminders] gave up a results email held back by its address's daily budget (poll ${pollId})`);
        for (const recipient of rows) await settle(pollId, recipient, stale);
        continue;
      }
      const { ok } = await sendEmail(
        closingEmail({
          to: email,
          pollId,
          title: due.title,
          resultsUrl,
          calendarUrl: due.password_hash ? null : `${resultsUrl}/calendar`,
          tally,
          options: pollOptions,
          unsubscribeUrl: unsubscribeUrl(email),
          // One email per address: the first request's language.
          locale: isLocale(rows[0].locale) ? rows[0].locale : "en",
        }),
      );
      for (const recipient of rows) await settle(pollId, recipient, ok);
      if (ok) sent += 1;
      else failed += 1;
    }
  }

  const state = cloudflareEnv()?.STATE;
  if (state) await state.put(NEXT_DUE_KEY, (await nextDueAt()) ?? "none");

  return { sent, failed };
}

/** Addresses nobody confirmed are forgotten a week after their poll closed
 * (a confirmation up to then still gets the results), and in any case a
 * month after they were typed in, for polls that stay open longer. */
async function deleteUnconfirmedResultsEmails(): Promise<void> {
  const db = getDb();
  const closedLongAgo = db
    .select({ id: polls.id })
    .from(polls)
    .where(lte(polls.expires_at, new Date(Date.now() - UNCONFIRMED_KEPT_MS).toISOString()));
  const savedLongAgo = new Date(Date.now() - UNCONFIRMED_MAX_AGE_MS).toISOString();
  await db
    .delete(pollReminders)
    .where(and(isNull(pollReminders.confirmed_at), or(inArray(pollReminders.poll_id, closedLongAgo), lt(pollReminders.created_at, savedLongAgo))));
  await db
    .delete(voteReminders)
    .where(and(isNull(voteReminders.confirmed_at), or(inArray(voteReminders.poll_id, closedLongAgo), lt(voteReminders.created_at, savedLongAgo))));
}

/** Deletes a reminder once its email is out, or stamps the failed attempt so
 * it rests before the next try. */
async function settle(pollId: string, recipient: Recipient, sent: boolean) {
  const db = getDb();
  const attempted = { last_attempt_at: new Date().toISOString() };
  if (recipient.table === "poll_reminders") {
    const where = eq(pollReminders.poll_id, pollId);
    await (sent ? db.delete(pollReminders).where(where) : db.update(pollReminders).set(attempted).where(where));
    return;
  }
  const where = and(
    eq(voteReminders.poll_id, pollId),
    eq(voteReminders.participant_hash, recipient.participantHash!),
  );
  await (sent ? db.delete(voteReminders).where(where) : db.update(voteReminders).set(attempted).where(where));
}
