import "server-only";
import { timingSafeEqual } from "node:crypto";

/**
 * Checks a cron request's bearer token against CRON_SECRET. Returns the
 * response to send when the request must be rejected, or null to proceed.
 */
export function rejectUnlessCron(request: Request): Response | null {
  const secret = process.env.CRON_SECRET;
  if (!secret) return Response.json({ ok: false }, { status: 503 });

  const expected = Buffer.from(`Bearer ${secret}`);
  const actual = Buffer.from(request.headers.get("authorization") ?? "");
  const authorized = actual.length === expected.length && timingSafeEqual(actual, expected);
  return authorized ? null : Response.json({ ok: false }, { status: 401 });
}
