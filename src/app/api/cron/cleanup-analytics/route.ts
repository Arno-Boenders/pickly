import { lt, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { analyticsEvents } from "@/db/schema";
import { rejectUnlessCron } from "@/lib/cron-auth";
import { ANALYTICS_RETENTION_DAYS, flushAnalytics } from "@/lib/analytics";

/**
 * Moves the day's buffered events into the database and deletes events past
 * their retention. Runs daily from the Worker's cron.
 */
export async function GET(request: Request) {
  const rejection = rejectUnlessCron(request);
  if (rejection) return rejection;

  try {
    // A failed flush leaves the events buffered for tomorrow; retention still runs.
    const flushed = await flushAnalytics().catch((error) => {
      console.error("[cleanup-analytics] flush failed", error);
      return 0;
    });
    const result = await getDb()
      .delete(analyticsEvents)
      .where(lt(analyticsEvents.created_at, sql`now() - make_interval(days => ${ANALYTICS_RETENTION_DAYS})`));
    return Response.json({ ok: true, flushed, removed: result.rowCount ?? 0 });
  } catch (error) {
    console.error("[cleanup-analytics] failed", error);
    return Response.json({ ok: false }, { status: 500 });
  }
}
