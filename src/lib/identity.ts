import { createHash, randomBytes } from "node:crypto";
import { cookies, headers } from "next/headers";
import { getUser } from "@/lib/auth";
import { hashSecret } from "@/lib/signing";
import { eq, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { optionSuggestions, pollParticipations, voteReminders, votes } from "@/db/schema";

const VOTER_COOKIE = "pickly_voter";
const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

/**
 * Anonymous voters are identified by a random token stored in an httpOnly
 * cookie, hashed with a server secret before it ever touches the database.
 * This is what lets someone come back and edit their vote (same browser,
 * same token) while keeping the stored `participant_hash` opaque.
 *
 * It's a soft anti-multi-vote measure, not an auth system: clearing cookies
 * yields a fresh identity. Rate limiting and per-poll voter caps back it up.
 *
 * Signed-in users vote as their account instead, so the same ballot follows
 * them to every device. The account hash is salted like the cookie one, so
 * the public `votes` table never reveals whose ballot is whose.
 */
function hashToken(token: string): string {
  const secret = hashSecret();
  return createHash("sha256").update(`${secret}:${token}`).digest("hex");
}

// Cookie tokens are base64url, which never contains ":", so the two kinds of
// identity can't collide.
function accountHash(userId: string): string {
  return hashToken(`user:${userId}`);
}

/**
 * Folds this browser's anonymous votes, results-email opt-ins and
 * suggestions into the signed-in account, so they follow it to other devices.
 * Where both identities voted in the same poll, the more recently updated
 * ballot wins and the other is dropped, so one person never counts twice.
 * Returns false when the move failed.
 */
async function adoptBrowserIdentity(userId: string, browserToken: string): Promise<boolean> {
  const from = hashToken(browserToken);
  const to = accountHash(userId);
  if (from === to) return true;
  try {
    await getDb().transaction(async (tx) => {
      // Polls both identities voted in: keep the newer ballot.
      await tx.execute(sql`
        delete from votes b using votes a
        where b.participant_hash = ${from} and a.participant_hash = ${to}
          and a.poll_id = b.poll_id and a.updated_at >= b.updated_at`);
      await tx.execute(sql`
        delete from votes a using votes b
        where a.participant_hash = ${to} and b.participant_hash = ${from}
          and a.poll_id = b.poll_id`);

      const voted = await tx
        .select({ poll_id: votes.poll_id })
        .from(votes)
        .where(eq(votes.participant_hash, from));
      if (voted.length > 0) {
        await tx
          .insert(pollParticipations)
          .values(voted.map(({ poll_id }) => ({ user_id: userId, poll_id })))
          .onConflictDoNothing();
      }
      await tx.update(votes).set({ participant_hash: to }).where(eq(votes.participant_hash, from));

      // The account's own results-email opt-in wins over the browser's.
      await tx.execute(sql`
        delete from vote_reminders b using vote_reminders a
        where b.participant_hash = ${from} and a.participant_hash = ${to}
          and a.poll_id = b.poll_id`);
      await tx
        .update(voteReminders)
        .set({ participant_hash: to })
        .where(eq(voteReminders.participant_hash, from));

      await tx
        .update(optionSuggestions)
        .set({ participant_hash: to })
        .where(eq(optionSuggestions.participant_hash, from));
    });
    return true;
  } catch (error) {
    console.error("[identity] adopting browser votes failed", error);
    return false;
  }
}

/**
 * Read-only lookup, safe to call while rendering a page. Returns null when
 * the visitor is signed out and this browser hasn't voted anywhere yet.
 */
export async function getParticipantHash(): Promise<string | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(VOTER_COOKIE)?.value;
  const user = await getUser();
  if (user) {
    // The cookie can't be cleared during render, so this may repeat until
    // the next Server Action does it; the move is a no-op once done.
    if (token) await adoptBrowserIdentity(user.id, token);
    return accountHash(user.id);
  }
  return token ? hashToken(token) : null;
}

/**
 * For Server Actions and Route Handlers, e.g. right after signing in: links
 * this browser's anonymous identity to the account.
 */
export async function linkBrowserToAccount(userId: string): Promise<void> {
  const cookieStore = await cookies();
  const token = cookieStore.get(VOTER_COOKIE)?.value;
  // Once adopted, the browser identity is empty; dropping the cookie means a
  // later signed-out vote here starts a fresh one instead of reusing it.
  if (token && (await adoptBrowserIdentity(userId, token))) {
    cookieStore.delete(VOTER_COOKIE);
  }
}

/**
 * For Server Actions and Route Handlers (cookies can't be set during render).
 * Signed in: links this browser to the account and returns the account hash.
 * Signed out: returns the browser's hash, minting a voter token and setting
 * the cookie on first use.
 */
export async function getOrCreateParticipantHash(): Promise<string> {
  const user = await getUser();
  if (user) {
    await linkBrowserToAccount(user.id);
    return accountHash(user.id);
  }

  const cookieStore = await cookies();
  let token = cookieStore.get(VOTER_COOKIE)?.value;
  if (!token) {
    token = randomBytes(32).toString("base64url");
    cookieStore.set(VOTER_COOKIE, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: ONE_YEAR_SECONDS,
    });
  }
  return hashToken(token);
}

export async function getClientIp(): Promise<string> {
  const headerList = await headers();
  // Cloudflare sets cf-connecting-ip itself. X-Forwarded-For keeps whatever
  // the client sent in front of the real address, so it's only a fallback
  // for local dev, where there's no Cloudflare in front.
  return (
    headerList.get("cf-connecting-ip") ??
    headerList.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    headerList.get("x-real-ip") ??
    "unknown"
  );
}
