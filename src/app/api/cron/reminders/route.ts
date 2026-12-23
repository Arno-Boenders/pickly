import { rejectUnlessCron } from "@/lib/cron-auth";
import { remindersMaybeDue, sendDueReminders } from "@/lib/reminders";

export const maxDuration = 60;

/**
 * Sends due closing reminders (see sendDueReminders). Called with the
 * CRON_SECRET bearer token by the Worker's Cron Triggers (worker.ts): every
 * minute with ?ifDue=1, which returns early unless a reminder may be due,
 * and daily without. .github/workflows/reminders.yml can trigger it by hand.
 */
export async function GET(request: Request) {
  const rejection = rejectUnlessCron(request);
  if (rejection) return rejection;

  try {
    if (new URL(request.url).searchParams.has("ifDue") && !(await remindersMaybeDue())) {
      return Response.json({ ok: true, skipped: true });
    }
    const { sent, failed } = await sendDueReminders();
    return Response.json({ ok: true, sent, failed });
  } catch (error) {
    console.error("[reminders] run failed", error);
    return Response.json({ ok: false }, { status: 500 });
  }
}
