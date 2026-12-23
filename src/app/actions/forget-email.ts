"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { getClientIp } from "@/lib/identity";
import { checkAuthRateLimit } from "@/lib/ratelimit";
import { getRequestLocale } from "@/lib/i18n/request";
import { forgetResultsAddress, sendForgetLink, verifyForgetLink } from "@/lib/results-email";

const emailSchema = z.string().trim().email("Enter a valid email address").max(254);

/** Step one: mails a removal link to the address, if it confirmed. Answers
 * the same whether or not it did, so this can't check who uses Pickly. */
export async function requestEmailRemoval(email: unknown): Promise<{ error: string } | { ok: true }> {
  const parsed = emailSchema.safeParse(email);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Enter a valid email address" };
  if (!(await checkAuthRateLimit(await getClientIp())).success) {
    return { error: "Too many tries. Wait a few minutes and try again." };
  }
  await sendForgetLink(parsed.data, await getRequestLocale());
  return { ok: true };
}

/** Step two, from the emailed link: the page calls this once it runs in a
 * browser, so a scanner fetching the link removes nothing. */
export async function removeEmailFromLink(input: { e: unknown; t: unknown; s: unknown }): Promise<{ ok: boolean }> {
  const email = verifyForgetLink(input?.e, input?.t, input?.s);
  if (!email) return { ok: false };
  await forgetResultsAddress(email);
  return { ok: true };
}

/** The same with a button, for browsers that don't run the page's script. */
export async function removeEmailForm(formData: FormData): Promise<void> {
  const email = verifyForgetLink(formData.get("e"), formData.get("t"), formData.get("s"));
  if (!email) redirect("/forget-email");
  await forgetResultsAddress(email);
  redirect("/forget-email?done=1");
}
