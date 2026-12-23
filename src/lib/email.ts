import "server-only";
import { cloudflareEnv } from "@/lib/cloudflare";

export type EmailMessage = {
  to: string;
  subject: string;
  text: string;
  html: string;
  /** Where replies go, when that isn't Pickly (e.g. the poll's creator). */
  replyTo?: string;
  headers?: Record<string, string>;
};

type EmailBinding = NonNullable<CloudflareEnv["EMAIL"]>;

// Reserved for testing and documentation (RFC 2606/6761): nothing there can
// receive mail, so a real send only bounces and hurts the sender reputation.
const UNDELIVERABLE = /(^|\.)example\.(com|net|org)$|\.(test|example|invalid|localhost)$/i;

/**
 * Sends through Cloudflare Email Service (the Worker's EMAIL binding). Off
 * the Worker (local development, `next start`, tests), or to a reserved
 * test domain, the message is logged instead of sent, so those never mail
 * anyone.
 */
export async function sendEmail(message: EmailMessage): Promise<{ ok: boolean }> {
  const { ok } = await sendEmails([message]);
  return { ok };
}

/**
 * Sends a list of messages (up to 100) one by one and reports whether all of
 * them went out, and the addresses that didn't, so callers retry only those.
 */
export async function sendEmails(messages: EmailMessage[]): Promise<{ ok: boolean; failed: string[] }> {
  const binding = cloudflareEnv()?.EMAIL;
  const from = process.env.EMAIL_FROM ?? "Pickly <hello@mail.usepickly.com>";

  const deliverable = messages.filter((message) => {
    const domain = message.to.split("@").pop() ?? "";
    if (binding && !UNDELIVERABLE.test(domain)) return true;
    // The text too, so links in it (like account confirmation) can be used.
    console.info(
      `[email] not sent (${binding ? "test address" : "no EMAIL binding"}) — to ${message.to}: ${message.subject}\n${message.text}`,
    );
    return false;
  });

  if (!binding || deliverable.length === 0) return { ok: true, failed: [] };
  const failed = await sendWithCloudflare(binding, from, deliverable);
  return { ok: failed.length === 0, failed };
}

/** The addresses Cloudflare didn't take (a suppressed recipient counts as done). */
async function sendWithCloudflare(binding: EmailBinding, from: string, messages: EmailMessage[]): Promise<string[]> {
  const sender = parseAddress(from);
  const results = await Promise.all(
    messages.map(async ({ to, subject, text, html, replyTo, headers }) => {
      try {
        await binding.send({ to, from: sender, subject, text, html, replyTo, headers });
        return true;
      } catch (error) {
        const code = (error as { code?: string }).code;
        // Bounced or complained before: retrying won't change that.
        if (code === "E_RECIPIENT_SUPPRESSED") {
          console.warn(`[email] not sent: recipient suppressed after a bounce or complaint — ${subject}`);
          return true;
        }
        console.error(`[email] Cloudflare send failed (${code ?? "unknown"}): ${(error as Error).message}`);
        return false;
      }
    }),
  );
  return messages.filter((_, i) => !results[i]).map((message) => message.to);
}

/** "Pickly <hello@mail.usepickly.com>" → { name: "Pickly", email: "hello@…" }. */
function parseAddress(address: string): { email: string; name?: string } {
  const match = /^\s*(.*?)\s*<([^>]+)>\s*$/.exec(address);
  if (!match) return { email: address.trim() };
  const name = match[1].replace(/^"(.*)"$/, "$1");
  return name ? { email: match[2], name } : { email: match[2] };
}
