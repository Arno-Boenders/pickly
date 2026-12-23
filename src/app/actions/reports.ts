"use server";

import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { pollReports, polls } from "@/db/schema";
import { reportPollSchema } from "@/lib/schemas";
import { checkReportRateLimit } from "@/lib/ratelimit";
import { getClientIp, getOrCreateParticipantHash } from "@/lib/identity";
import { sendEmail } from "@/lib/email";
import { reportEmail } from "@/lib/report-email";
import { pollUrl } from "@/lib/site-url";

export type ReportResult = { ok: true } | { ok: false; error: string };

/**
 * Anyone who can open a poll can report it. Each report is stored and the
 * first one per browser is emailed to REPORTS_EMAIL; reporting the same poll
 * again just says thanks.
 */
export async function reportPoll(input: unknown): Promise<ReportResult> {
  const { success } = await checkReportRateLimit(await getClientIp());
  if (!success) return { ok: false, error: "Too many reports from this connection. Try again later." };

  const parsed = reportPollSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "That report didn't look right." };
  }
  const { pollId, reason } = parsed.data;
  const details = parsed.data.details || undefined;

  const db = getDb();
  const [poll] = await db.select({ title: polls.title }).from(polls).where(eq(polls.id, pollId));
  if (!poll) return { ok: false, error: "This poll couldn't be found." };

  const inserted = await db
    .insert(pollReports)
    .values({ poll_id: pollId, participant_hash: await getOrCreateParticipantHash(), reason, details })
    .onConflictDoNothing()
    .returning({ id: pollReports.id });

  const to = process.env.REPORTS_EMAIL;
  if (inserted.length > 0) {
    if (to) {
      await sendEmail({
        to,
        ...reportEmail({ pollId, pollTitle: poll.title, pollUrl: pollUrl(pollId), reason, details }),
      });
    } else {
      console.warn(`[reports] REPORTS_EMAIL not set: poll ${pollId} reported (${reason})`);
    }
  }
  return { ok: true };
}
