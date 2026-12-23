import "server-only";
import { and, count, eq, gt, isNull, or } from "drizzle-orm";
import { getDb } from "@/db";
import { polls, subscriptions } from "@/db/schema";
import type { AuthUser } from "@/lib/auth";
import type { Subscription } from "@/lib/types";

/** Who is creating: no account, a free account, or a paying one. */
export type Plan = "anonymous" | "free" | "pro";

/** Keep in sync with private.is_pro_user (drizzle/0001_plan_functions.sql). */
function isActiveSubscription(sub: Pick<Subscription, "status" | "current_period_end">) {
  return (
    sub.status === "active" &&
    (sub.current_period_end === null || new Date(sub.current_period_end) > new Date())
  );
}

/**
 * The user's plan. Any error counts as free, so a failure never unlocks Pro
 * features; the database triggers enforce the same rule.
 */
export async function getPlan(user: Pick<AuthUser, "id"> | null): Promise<Plan> {
  if (!user) return "anonymous";
  try {
    const [sub] = await getDb()
      .select({ status: subscriptions.status, current_period_end: subscriptions.current_period_end })
      .from(subscriptions)
      .where(eq(subscriptions.user_id, user.id));
    return sub && isActiveSubscription(sub) ? "pro" : "free";
  } catch {
    return "free";
  }
}

/**
 * Polls the user owns that haven't closed yet, scheduled ones included. Free
 * accounts are capped on these, not on every poll they ever made. Keep in
 * sync with private.open_poll_count.
 */
export async function countOpenPolls(userId: string): Promise<number> {
  const [row] = await getDb()
    .select({ n: count() })
    .from(polls)
    .where(
      and(
        eq(polls.owner_id, userId),
        or(isNull(polls.expires_at), gt(polls.expires_at, new Date().toISOString())),
      ),
    );
  return row?.n ?? 0;
}
