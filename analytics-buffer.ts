// Holds analytics events until the daily cron (or opening /stats) moves them
// into Neon in one go; see flushAnalytics in src/lib/analytics.ts. Writing
// each page view straight to Postgres woke Neon for every visit, around the
// clock, which used up the free compute allowance. One instance ("main"),
// with its own SQLite storage.

import { DurableObject, type DurableObjectState } from "cloudflare:workers";
import type { BufferedEvent } from "./src/lib/analytics-event";

export class AnalyticsBuffer extends DurableObject {
  constructor(ctx: DurableObjectState, env: unknown) {
    super(ctx, env);
    ctx.storage.sql.exec("create table if not exists events (seq integer primary key autoincrement, event text not null)");
  }

  record(event: BufferedEvent): void {
    this.ctx.storage.sql.exec("insert into events (event) values (?)", JSON.stringify(event));
  }

  /** The oldest events, without removing them: ack once they're stored. */
  take(limit: number): { lastSeq: number; events: BufferedEvent[] } {
    const rows = this.ctx.storage.sql
      .exec<{ seq: number; event: string }>("select seq, event from events order by seq limit ?", limit)
      .toArray();
    return { lastSeq: rows.at(-1)?.seq ?? 0, events: rows.map((row) => JSON.parse(row.event) as BufferedEvent) };
  }

  ack(lastSeq: number): void {
    this.ctx.storage.sql.exec("delete from events where seq <= ?", lastSeq);
  }
}
