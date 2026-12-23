import { sql } from "drizzle-orm";
import { getDb } from "@/db";

/** Liveness check that also touches the database. */
export async function GET() {
  try {
    await getDb().execute(sql`select 1`);
  } catch (error) {
    // Public endpoint: signal the outage, keep the details in the logs.
    console.error("health check: database unreachable", error);
    return Response.json({ ok: false, db: "down" }, { status: 503 });
  }
  return Response.json({ ok: true, db: "up" });
}
