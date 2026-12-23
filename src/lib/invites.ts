import "server-only";
import { isLocale } from "@/lib/i18n/config";
import { and, eq, exists, gt, inArray, isNotNull, isNull, lt, lte, notExists, or, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { emailOptOuts, pollInvites, pollParticipations, polls, users } from "@/db/schema";
import { sendEmails, type EmailMessage } from "@/lib/email";
import { inviteEmail, nudgeEmail } from "@/lib/invite-emails";
import { MAX_NUDGES_PER_INVITE, NUDGE_INTERVAL_HOURS } from "@/lib/limits";
import { pollUrl, siteOrigin } from "@/lib/site-url";
import { sameSignature, sign } from "@/lib/signing";

/**
 * Email invites for polls that belong to an account. The creator lists
 * addresses; each invitee gets a personal link (`/p/<id>?invite=<token>`).
 * Voting through it ticks the invite off, which is how reminders reach only
 * those who haven't voted.
 * Votes stay anonymous: an invite records that someone voted, never which
 * ballot is theirs.
 */

/**
 * An invite's link token: its id plus a signature, so the same link can go
 * out again in a reminder without the token ever being stored.
 */
export function inviteToken(inviteId: string): string {
  return `${inviteId}.${sign("invite", inviteId)}`;
}

export function inviteUrl(pollId: string, inviteId: string): string {
  return `${pollUrl(pollId)}?invite=${inviteToken(inviteId)}`;
}

const uuidShape = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** The invite id behind a link token, or null when the signature is off. */
function inviteIdFrom(token: string | null | undefined): string | null {
  if (typeof token !== "string") return null;
  const [inviteId, signature] = token.split(".");
  if (!inviteId || !signature || !uuidShape.test(inviteId)) return null;
  return sameSignature(sign("invite", inviteId), signature) ? inviteId : null;
}

/** Whether `token` is a real invite to this poll; it opens a
 * password-protected poll without the password. */
export async function isInviteTo(pollId: string, token: string | null | undefined): Promise<boolean> {
  const inviteId = inviteIdFrom(token);
  if (!inviteId) return false;
  const [invite] = await getDb()
    .select({ id: pollInvites.id })
    .from(pollInvites)
    .where(and(eq(pollInvites.id, inviteId), eq(pollInvites.poll_id, pollId)));
  return Boolean(invite);
}

/** The invite behind `token` on this poll, with the name it's for (on polls
 * that show who voted). Null for a stale, foreign or made-up token. */
export async function inviteFor(
  pollId: string,
  token: string | null | undefined,
): Promise<{ id: string; voterId: string | null } | null> {
  const inviteId = inviteIdFrom(token);
  if (!inviteId) return null;
  const [invite] = await getDb()
    .select({ id: pollInvites.id, voterId: pollInvites.voter_id })
    .from(pollInvites)
    .where(and(eq(pollInvites.id, inviteId), eq(pollInvites.poll_id, pollId)));
  return invite ?? null;
}

/**
 * Ticks off the invite behind `token` as voted, if it belongs to this poll.
 * Harmless to call with a stale, foreign or made-up token.
 */
export async function markInviteVoted(pollId: string, token: string | null | undefined): Promise<void> {
  const inviteId = inviteIdFrom(token);
  if (!inviteId) return;
  await getDb()
    .update(pollInvites)
    .set({ voted: true })
    .where(and(eq(pollInvites.id, inviteId), eq(pollInvites.poll_id, pollId), eq(pollInvites.voted, false)));
}

/**
 * Closes the poll if its creator asked for that, every invite that went out
 * has now been voted on, and the creator has voted too (seen through their
 * "Voted in" record, so it counts once they vote signed in). One update, so two last votes landing together
 * close it once. Returns whether it closed: the caller then tells the
 * reminders cron (noteReminderDue), whose module imports this one.
 */
export async function closeIfEveryoneVoted(pollId: string): Promise<boolean> {
  const db = getDb();
  const now = new Date().toISOString();
  const sent = and(eq(pollInvites.poll_id, polls.id), isNotNull(pollInvites.invited_at));
  const closed = await db
    .update(polls)
    .set({ expires_at: now })
    .where(
      and(
        eq(polls.id, pollId),
        eq(polls.close_when_all_voted, true),
        or(isNull(polls.expires_at), gt(polls.expires_at, now)),
        or(isNull(polls.starts_at), lte(polls.starts_at, now)),
        exists(db.select({ id: pollInvites.id }).from(pollInvites).where(sent)),
        or(
          isNull(polls.owner_id),
          exists(
            db
              .select({ poll_id: pollParticipations.poll_id })
              .from(pollParticipations)
              .where(and(eq(pollParticipations.poll_id, polls.id), eq(pollParticipations.user_id, polls.owner_id))),
          ),
        ),
        notExists(
          db.select({ id: pollInvites.id }).from(pollInvites).where(and(sent, eq(pollInvites.voted, false))),
        ),
      ),
    )
    .returning({ id: polls.id });
  return closed.length > 0;
}

// --- Sending -------------------------------------------------------------

type Invitee = { id: string; email: string };

/** One email per invitee, sent in the name of `from` (the poll's creator). */
export function inviteMessages(
  kind: "invite" | "nudge",
  poll: { id: string; title: string; locale: string },
  from: string,
  invitees: Invitee[],
): EmailMessage[] {
  const build = kind === "invite" ? inviteEmail : nudgeEmail;
  return invitees.map((invitee) =>
    build({
      to: invitee.email,
      from,
      title: poll.title,
      url: inviteUrl(poll.id, invitee.id),
      unsubscribeUrl: unsubscribeUrl(invitee.email),
      locale: isLocale(poll.locale) ? poll.locale : "en",
    }),
  );
}

/**
 * Claims one round of reminders for the poll: everyone invited who hasn't
 * voted and has had fewer than MAX_NUDGES_PER_INVITE, unless a round already
 * went out in the last NUDGE_INTERVAL_HOURS (then `tooSoon`). Claiming up
 * front means a double click or an overlapping cron run can't mail anyone
 * twice; `releaseReminders` hands a round back if its send fails.
 */
export async function claimReminders(pollId: string): Promise<{ claimed: Invitee[]; tooSoon: boolean }> {
  const db = getDb();
  const now = new Date();
  const since = new Date(now.getTime() - NUDGE_INTERVAL_HOURS * 3_600_000).toISOString();
  const nudgedRecently = and(eq(pollInvites.poll_id, pollId), gt(pollInvites.last_nudged_at, since));
  const recent = db.select({ id: pollInvites.id }).from(pollInvites).where(nudgedRecently);

  const claimed = await db
    .update(pollInvites)
    .set({ last_nudged_at: now.toISOString(), nudge_count: sql`${pollInvites.nudge_count} + 1` })
    .where(
      and(
        eq(pollInvites.poll_id, pollId),
        isNotNull(pollInvites.invited_at),
        eq(pollInvites.voted, false),
        lt(pollInvites.nudge_count, MAX_NUDGES_PER_INVITE),
        sql`not exists (${recent})`,
      ),
    )
    .returning({ id: pollInvites.id, email: pollInvites.email });

  const tooSoon = claimed.length === 0 && (await db.$count(pollInvites, nudgedRecently)) > 0;
  return { claimed, tooSoon };
}

export async function releaseReminders(invitees: Invitee[]): Promise<void> {
  if (invitees.length === 0) return;
  await getDb()
    .update(pollInvites)
    .set({ last_nudged_at: null, nudge_count: sql`${pollInvites.nudge_count} - 1` })
    .where(inArray(pollInvites.id, invitees.map((invitee) => invitee.id)));
}

// --- The automatic reminder ------------------------------------------------

const DAY_MS = 24 * 3_600_000;

/**
 * When a poll's automatic reminder goes out: a day before voting closes, or
 * halfway through for polls open less than two days. Null without a closing
 * time. Keep in sync with `autoReminderDue` below.
 */
export function autoReminderAt(poll: {
  expires_at: string | null;
  starts_at: string | null;
  created_at: string;
}): string | null {
  if (!poll.expires_at) return null;
  const closes = Date.parse(poll.expires_at);
  const opens = Date.parse(poll.starts_at ?? poll.created_at);
  return new Date(closes - Math.min(DAY_MS, (closes - opens) / 2)).toISOString();
}

/** autoReminderAt, in SQL. */
export const autoReminderDue = sql`(${polls.expires_at} - least(interval '24 hours', (${polls.expires_at} - coalesce(${polls.starts_at}, ${polls.created_at})) / 2))`;

/** Polls whose automatic reminder still has someone to go to. */
export const awaitingAutoReminder = () =>
  and(
    eq(polls.auto_remind_invites, true),
    isNull(polls.invites_auto_reminded_at),
    gt(polls.expires_at, new Date().toISOString()),
    exists(
      getDb()
        .select({ id: pollInvites.id })
        .from(pollInvites)
        .where(
          and(
            eq(pollInvites.poll_id, polls.id),
            eq(pollInvites.voted, false),
            isNotNull(pollInvites.invited_at),
          ),
        ),
    ),
  );

/**
 * Sends every automatic reminder that's due, at most once per poll. A poll
 * whose creator reminded people by hand in the last day is marked done
 * without sending, so nobody gets two reminders back to back.
 */
export async function sendDueAutoReminders(): Promise<{ sent: number; failed: number }> {
  const db = getDb();
  const now = new Date().toISOString();
  const due = await db
    .select({ id: polls.id, title: polls.title, locale: polls.locale, from: users.email })
    .from(polls)
    .innerJoin(users, eq(users.id, polls.owner_id))
    .where(
      and(
        awaitingAutoReminder(),
        sql`${autoReminderDue} <= now()`,
        or(isNull(polls.starts_at), lte(polls.starts_at, now)),
      ),
    )
    .limit(50);

  let sent = 0;
  let failed = 0;
  for (const poll of due) {
    const [mine] = await db
      .update(polls)
      .set({ invites_auto_reminded_at: now })
      .where(and(eq(polls.id, poll.id), isNull(polls.invites_auto_reminded_at)))
      .returning({ id: polls.id });
    if (!mine) continue; // another run got there first

    const { claimed } = await claimReminders(poll.id);
    if (claimed.length === 0) continue;
    const result = await sendEmails(inviteMessages("nudge", poll, poll.from, claimed));
    const notSent = claimed.filter((invitee) => result.failed.includes(invitee.email));
    sent += claimed.length - notSent.length;
    failed += notSent.length;
    // Only the ones that didn't go out are handed back. If none did, the
    // whole round is tried again on a later run; otherwise it counts as
    // done, so nobody who got it is mailed again.
    await releaseReminders(notSent);
    if (notSent.length === claimed.length) {
      await db.update(polls).set({ invites_auto_reminded_at: null }).where(eq(polls.id, poll.id));
    }
  }
  return { sent, failed };
}

// --- Opting out ----------------------------------------------------------

function normalize(email: string): string {
  return email.trim().toLowerCase();
}

/** Keyed, so the opt-out list can't be checked against a list of addresses
 * by anyone without the server secret. */
export function emailOptOutHash(email: string): string {
  return sign("opt-out", normalize(email));
}

/** A link that lets the holder of this address opt out, and nobody else. */
export function unsubscribeUrl(email: string): string {
  const e = Buffer.from(normalize(email)).toString("base64url");
  return `${siteOrigin()}/unsubscribe?e=${e}&s=${sign("unsubscribe", normalize(email))}`;
}

/** The address an unsubscribe link was made for, or null if it was altered. */
export function verifyUnsubscribe(e: unknown, s: unknown): string | null {
  if (typeof e !== "string" || typeof s !== "string" || e.length > 400) return null;
  const email = normalize(Buffer.from(e, "base64url").toString("utf8"));
  if (!email.includes("@")) return null;
  return sameSignature(sign("unsubscribe", email), s) ? email : null;
}

/** Of these addresses, the ones (lowercased) that opted out. */
export async function optedOut(emails: string[]): Promise<Set<string>> {
  if (emails.length === 0) return new Set();
  const byHash = new Map(emails.map((email) => [emailOptOutHash(email), normalize(email)]));
  const rows = await getDb()
    .select({ email_hash: emailOptOuts.email_hash })
    .from(emailOptOuts)
    .where(inArray(emailOptOuts.email_hash, [...byHash.keys()]));
  return new Set(rows.map((row) => byHash.get(row.email_hash)!));
}

/** Records the opt-out and forgets every invite to the address. */
export async function optOut(email: string): Promise<void> {
  const db = getDb();
  await db.insert(emailOptOuts).values({ email_hash: emailOptOutHash(email) }).onConflictDoNothing();
  await db.delete(pollInvites).where(sql`lower(${pollInvites.email}) = ${normalize(email)}`);
}

/** Invites are only needed while a poll is open: closing drops them. */
export async function deleteClosedPollInvites(): Promise<void> {
  const db = getDb();
  await db
    .delete(pollInvites)
    .where(
      inArray(
        pollInvites.poll_id,
        db.select({ id: polls.id }).from(polls).where(lte(polls.expires_at, new Date().toISOString())),
      ),
    );
}
