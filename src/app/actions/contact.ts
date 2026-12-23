"use server";

import { contactSchema } from "@/lib/schemas";
import { checkContactRateLimit } from "@/lib/ratelimit";
import { getClientIp } from "@/lib/identity";
import { sendEmail } from "@/lib/email";
import { escapeHtml } from "@/lib/email-layout";
import { verifyTurnstile } from "@/lib/turnstile";

export type ContactResult = { ok: true } | { ok: false; error: string };

/**
 * The contact form: emails the message to CONTACT_EMAIL (or REPORTS_EMAIL),
 * with the sender as reply-to, so no address has to appear on the site.
 * Guarded by a rate limit, a honeypot field and Cloudflare Turnstile.
 */
export async function sendContactMessage(input: unknown): Promise<ContactResult> {
  const ip = await getClientIp();
  const { success } = await checkContactRateLimit(ip);
  if (!success) return { ok: false, error: "Too many messages from this connection. Try again later." };

  const parsed = contactSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "That message didn't look right." };
  }
  const { email, message, website, turnstileToken } = parsed.data;

  // A filled-in honeypot is a bot: act as if it worked so it doesn't adapt.
  if (website) return { ok: true };
  if (!(await verifyTurnstile(turnstileToken, ip))) {
    return { ok: false, error: "We couldn't check that you're not a bot. Try again." };
  }

  const to = process.env.CONTACT_EMAIL ?? process.env.REPORTS_EMAIL;
  if (!to) {
    console.warn("[contact] CONTACT_EMAIL and REPORTS_EMAIL not set: message not sent");
    return { ok: false, error: "The contact form isn't available right now." };
  }
  const sent = await sendEmail({
    to,
    replyTo: email,
    subject: `Pickly contact form: ${email}`,
    text: `From: ${email}\n\n${message}`,
    html: `<p>From: ${escapeHtml(email)}</p><p style="white-space: pre-wrap">${escapeHtml(message)}</p>`,
  });
  return sent.ok ? { ok: true } : { ok: false, error: "Your message couldn't be sent. Try again later." };
}
