import "server-only";
import type { Locale } from "@/lib/i18n/config";
import { and, eq, isNotNull, isNull, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { confirmedEmails, pollReminders, polls, voteReminders } from "@/db/schema";
import type { AuthUser } from "@/lib/auth";
import { forgetEmailMessage, resultsConfirmEmail } from "@/lib/account-emails";
import { sendEmail } from "@/lib/email";
import { optedOut, unsubscribeUrl } from "@/lib/invites";
import { checkForgetEmailRateLimit, checkResultsConfirmRateLimit } from "@/lib/ratelimit";
import { noteReminderDue } from "@/lib/reminders";
import { sameSignature, sign } from "@/lib/signing";
import { siteOrigin } from "@/lib/site-url";

/**
 * Results emails go only to addresses their owner confirmed. Anyone can type
 * any address into a poll, so without this Pickly would mail strangers on
 * someone else's say-so. A signed-in person's own (verified) account address
 * needs no confirming; any other address gets one short email with a link
 * first, whose subject and wording nobody else can choose.
 */

function normalize(email: string): string {
  return email.trim().toLowerCase();
}

function confirmedHash(email: string): string {
  return sign("confirmed-email", normalize(email));
}

/** Whether `email` needs no confirming: it's the signed-in user's own
 * verified address, or its owner confirmed it for an earlier poll (and
 * hasn't unsubscribed since, which forgets that). */
export function isOwnAccountAddress(email: string, user: Pick<AuthUser, "email" | "emailVerified"> | null): boolean {
  return Boolean(user?.emailVerified && normalize(user.email) === normalize(email));
}

export async function isConfirmedAddress(
  email: string,
  user: Pick<AuthUser, "email" | "emailVerified"> | null,
): Promise<boolean> {
  if (isOwnAccountAddress(email, user)) return true;
  const [row] = await getDb()
    .select({ email_hash: confirmedEmails.email_hash })
    .from(confirmedEmails)
    .where(eq(confirmedEmails.email_hash, confirmedHash(email)));
  return Boolean(row);
}

/** Unsubscribing takes back the confirmation too. */
export async function forgetConfirmedAddress(email: string): Promise<void> {
  await getDb().delete(confirmedEmails).where(eq(confirmedEmails.email_hash, confirmedHash(email)));
}

function signature(pollId: string, email: string): string {
  return sign("results-email", `${pollId}:${normalize(email)}`);
}

export function confirmUrl(pollId: string, email: string): string {
  const e = Buffer.from(normalize(email)).toString("base64url");
  return `${siteOrigin()}/results-email?p=${pollId}&e=${e}&s=${signature(pollId, email)}`;
}

/** The poll and address a confirmation link was made for, or null if it was altered. */
export function verifyConfirmLink(p: unknown, e: unknown, s: unknown): { pollId: string; email: string } | null {
  if (typeof p !== "string" || typeof e !== "string" || typeof s !== "string" || e.length > 400) return null;
  if (!/^[0-9a-f-]{36}$/.test(p)) return null;
  const email = normalize(Buffer.from(e, "base64url").toString("utf8"));
  if (!email.includes("@")) return null;
  return sameSignature(signature(p, email), s) ? { pollId: p, email } : null;
}

/** Asks the address's owner to confirm. Skipped for addresses that opted out
 * of Pickly email or already had a few confirmation emails today. */
export async function sendResultsConfirmation(pollId: string, title: string, email: string, locale: Locale): Promise<void> {
  if ((await optedOut([email])).size > 0) return;
  if (!(await checkResultsConfirmRateLimit(email)).success) return;
  await sendEmail({
    to: email,
    ...resultsConfirmEmail({ title, url: confirmUrl(pollId, email), unsubscribeUrl: unsubscribeUrl(email), locale }),
  });
}

/** Marks every request for this poll's results from this address confirmed.
 * Returns the poll's title, or null if there was nothing to confirm. */
export async function confirmResultsEmail(pollId: string, email: string): Promise<{ title: string } | null> {
  const db = getDb();
  const now = new Date().toISOString();
  // Remembered for every later poll, whether or not this one still exists.
  await db.insert(confirmedEmails).values({ email_hash: confirmedHash(email) }).onConflictDoNothing();
  const [poll] = await db.select({ title: polls.title, expires_at: polls.expires_at }).from(polls).where(eq(polls.id, pollId));
  if (!poll) return null;
  const sameAddress = (column: typeof pollReminders.email | typeof voteReminders.email) => sql`lower(${column}) = ${email}`;
  const creator = await db
    .update(pollReminders)
    .set({ confirmed_at: now })
    .where(and(eq(pollReminders.poll_id, pollId), sameAddress(pollReminders.email), isNull(pollReminders.confirmed_at)))
    .returning({ poll_id: pollReminders.poll_id });
  const voters = await db
    .update(voteReminders)
    .set({ confirmed_at: now })
    .where(and(eq(voteReminders.poll_id, pollId), sameAddress(voteReminders.email), isNull(voteReminders.confirmed_at)))
    .returning({ poll_id: voteReminders.poll_id });
  if (creator.length + voters.length > 0) {
    await noteReminderDue(poll.expires_at);
    return { title: poll.title };
  }
  // Nothing new to confirm: fine if it was confirmed before (a second click),
  // not if the address has nothing waiting on this poll at all.
  const [already] = await db
    .select({ n: sql<number>`1` })
    .from(pollReminders)
    .where(and(eq(pollReminders.poll_id, pollId), sameAddress(pollReminders.email)))
    .union(db.select({ n: sql<number>`1` }).from(voteReminders).where(and(eq(voteReminders.poll_id, pollId), sameAddress(voteReminders.email))));
  return already ? { title: poll.title } : null;
}

// --- Taking a confirmation back ----------------------------------------------

const FORGET_LINK_HOURS = 24;

/** A link that removes this address's confirmation; only ever mailed to it,
 * and it works for a day. */
function forgetUrl(email: string): string {
  const e = Buffer.from(normalize(email)).toString("base64url");
  const t = Math.floor(Date.now() / 1000) + FORGET_LINK_HOURS * 3600;
  return `${siteOrigin()}/forget-email?e=${e}&t=${t}&s=${sign("forget-email", `${normalize(email)}:${t}`)}`;
}

/** The address a removal link was made for, or null if it was altered or
 * has expired. */
export function verifyForgetLink(e: unknown, t: unknown, s: unknown): string | null {
  if (typeof e !== "string" || typeof t !== "string" || typeof s !== "string" || e.length > 400) return null;
  if (!/^\d{1,12}$/.test(t) || Number(t) * 1000 < Date.now()) return null;
  const email = normalize(Buffer.from(e, "base64url").toString("utf8"));
  if (!email.includes("@")) return null;
  return sameSignature(sign("forget-email", `${email}:${t}`), s) ? email : null;
}

/** Whether the address's owner has confirmed anything: it's remembered, or a
 * results email it confirmed is still waiting (confirmed before addresses
 * were remembered, or from before 0018). Unconfirmed requests don't count:
 * those addresses were only typed in by someone, so they're never mailed
 * a removal link. */
async function hasConfirmedSomething(email: string): Promise<boolean> {
  const db = getDb();
  const address = normalize(email);
  const [remembered] = await db
    .select({ email_hash: confirmedEmails.email_hash })
    .from(confirmedEmails)
    .where(eq(confirmedEmails.email_hash, confirmedHash(address)));
  if (remembered) return true;
  const [waiting] = await db
    .select({ n: sql<number>`1` })
    .from(pollReminders)
    .where(and(sql`lower(${pollReminders.email}) = ${address}`, isNotNull(pollReminders.confirmed_at)))
    .union(
      db
        .select({ n: sql<number>`1` })
        .from(voteReminders)
        .where(and(sql`lower(${voteReminders.email}) = ${address}`, isNotNull(voteReminders.confirmed_at))),
    );
  return Boolean(waiting);
}

/** Mails the address a removal link, but only if it's confirmed (so this
 * can't be used to email strangers) and only a few times a day. Callers
 * answer the same either way, so nobody learns which addresses confirmed. */
export async function sendForgetLink(email: string, locale: Locale): Promise<void> {
  if ((await optedOut([email])).size > 0) return;
  if (!(await hasConfirmedSomething(email))) return;
  if (!(await checkForgetEmailRateLimit(email)).success) return;
  await sendEmail({ to: email, ...forgetEmailMessage(forgetUrl(email), locale) });
}

/** Forgets that the address confirmed, and drops results emails still
 * waiting to go to it. */
export async function forgetResultsAddress(email: string): Promise<void> {
  const db = getDb();
  const address = normalize(email);
  await forgetConfirmedAddress(address);
  await db.delete(pollReminders).where(sql`lower(${pollReminders.email}) = ${address}`);
  await db.delete(voteReminders).where(sql`lower(${voteReminders.email}) = ${address}`);
}
