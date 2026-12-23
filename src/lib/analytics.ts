import "server-only";
import { createHash } from "node:crypto";
import { cookies, headers } from "next/headers";
import { inArray } from "drizzle-orm";
import { getDb } from "@/db";
import { analyticsEvents, users } from "@/db/schema";
import type { BufferedEvent } from "@/lib/analytics-event";
import { getUser } from "@/lib/auth";
import { cloudflareEnv } from "@/lib/cloudflare";
import { hashSecret } from "@/lib/signing";
import { getClientIp } from "@/lib/identity";

/** Events older than this are deleted by the daily cron. */
export const ANALYTICS_RETENTION_DAYS = 400;

export type EventProps = Record<string, string | number | boolean>;

const BOT_UA = /bot|crawl|spider|slurp|preview|facebookexternalhit|headless|lighthouse|monitor|curl|wget|python|node-fetch/i;

/**
 * Today's stand-in for "this visitor": a hash of the connection and browser
 * with a salt that changes every UTC day. It counts unique visitors per day,
 * can't be traced back to an address, and can't follow anyone across days.
 * No cookie or storage is involved, so there's nothing to consent to.
 */
function dailyVisitor(ip: string, userAgent: string): string {
  const secret = hashSecret();
  const day = new Date().toISOString().slice(0, 10);
  return createHash("sha256").update(`analytics:${secret}:${day}:${ip}:${userAgent}`).digest("hex").slice(0, 16);
}

function deviceOf(userAgent: string): "mobile" | "tablet" | "desktop" {
  if (/ipad|tablet/i.test(userAgent)) return "tablet";
  if (/mobi|iphone|android/i.test(userAgent)) return "mobile";
  return "desktop";
}

/** Only the host of another site, so no search terms or tokens are kept. */
function referrerHost(referrer: string | null | undefined, ownHost: string | null): string | null {
  if (!referrer) return null;
  try {
    const host = new URL(referrer).hostname.replace(/^www\./, "");
    return host && host !== ownHost?.replace(/^www\./, "").split(":")[0] ? host : null;
  } catch {
    return null;
  }
}

/**
 * The signed-in account, if any. Most visitors have no session cookie, so they
 * cost no session lookup.
 */
async function signedInUserId(): Promise<string | null> {
  const cookieStore = await cookies();
  const hasSession = cookieStore.getAll().some((c) => c.name.endsWith("better-auth.session_token"));
  return hasSession ? ((await getUser())?.id ?? null) : null;
}

/**
 * The Durable Object that holds events until they're flushed into Neon
 * (analytics-buffer.ts), or null outside the production Worker: previews,
 * `next start` and the e2e tests write straight to the database.
 */
function analyticsBuffer() {
  const all = cloudflareEnv()?.ANALYTICS_BUFFER;
  if (!all) return null;
  // The EU jurisdiction keeps the stored events inside the EU, like Neon's
  // Frankfurt database they move to. Local workerd (`wrangler dev`) doesn't
  // implement jurisdictions and throws.
  let namespace: typeof all;
  try {
    namespace = all.jurisdiction("eu");
  } catch {
    namespace = all;
  }
  return namespace.get(namespace.idFromName("main"));
}

async function insertEvents(events: BufferedEvent[]): Promise<void> {
  const db = getDb();
  // An account deleted while its events waited in the buffer: keep the events,
  // anonymously, as the foreign key's "set null" would have.
  const userIds = [...new Set(events.flatMap((e) => (e.user_id ? [e.user_id] : [])))];
  const known = new Set(
    userIds.length > 0
      ? (await db.select({ id: users.id }).from(users).where(inArray(users.id, userIds))).map((u) => u.id)
      : [],
  );
  await db
    .insert(analyticsEvents)
    .values(events.map((e) => ({ ...e, user_id: e.user_id && known.has(e.user_id) ? e.user_id : null })))
    // Ids are made when recording, so a flush that's retried can't double count.
    .onConflictDoNothing();
}

/**
 * Moves buffered events into analytics_events: once a day from the cron, and
 * whenever /stats is opened so it's up to date. Returns how many moved.
 */
export async function flushAnalytics(): Promise<number> {
  const buffer = analyticsBuffer();
  if (!buffer) return 0;
  let moved = 0;
  // 500 rows of 10 columns stays well under Postgres' 65,535 parameters.
  for (let batch = 0; batch < 100; batch++) {
    const { lastSeq, events } = await buffer.take(500);
    if (events.length === 0) break;
    try {
      await insertEvents(events);
    } catch {
      // One event the table refuses mustn't hold up the rest for good: retry
      // one by one and drop only what still fails.
      for (const event of events) {
        await insertEvents([event]).catch((error) => console.error(`[analytics] dropped ${event.name}`, error));
      }
    }
    await buffer.ack(lastSeq);
    moved += events.length;
  }
  return moved;
}

/**
 * Records one event, with the account when someone is signed in. Never
 * throws: analytics must not break the thing being counted. Bots are skipped,
 * unless `countBots` says the caller is a program on purpose (an AI assistant
 * creating a poll over MCP). In production the event waits in the buffer, so
 * a visit doesn't wake the database.
 */
export async function recordEvent(
  name: string,
  {
    path = null,
    props = {},
    referrer,
    countBots = false,
  }: { path?: string | null; props?: EventProps; referrer?: string | null; countBots?: boolean } = {},
): Promise<void> {
  try {
    const headerList = await headers();
    const userAgent = headerList.get("user-agent") ?? "";
    if (!countBots && (!userAgent || BOT_UA.test(userAgent))) return;
    const [ip, userId] = await Promise.all([getClientIp(), signedInUserId()]);
    const event: BufferedEvent = {
      id: crypto.randomUUID(),
      name,
      path,
      props,
      referrer: referrerHost(referrer, headerList.get("host")),
      device: deviceOf(userAgent),
      country: headerList.get("cf-ipcountry"),
      visitor: dailyVisitor(ip, userAgent),
      user_id: userId,
      created_at: new Date().toISOString(),
    };
    const buffer = analyticsBuffer();
    if (buffer) {
      try {
        await buffer.record(event);
        return;
      } catch (error) {
        console.error(`[analytics] buffer unavailable, writing ${name} directly`, error);
      }
    }
    await insertEvents([event]);
  } catch (error) {
    console.error(`[analytics] could not record ${name}`, error);
  }
}
