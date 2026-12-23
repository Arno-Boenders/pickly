"use server";

import { redirect } from "next/navigation";
import { confirmResultsEmail, verifyConfirmLink } from "@/lib/results-email";

/** Confirms from the page itself, once it runs in a browser: mail scanners
 * that only fetch every link in an email don't run it, so the link alone
 * doesn't confirm anyone. Returns the poll to show, or null. */
export async function confirmResultsLink(input: { p: unknown; e: unknown; s: unknown }): Promise<{ pollId: string } | null> {
  const link = verifyConfirmLink(input?.p, input?.e, input?.s);
  if (!link) return null;
  return (await confirmResultsEmail(link.pollId, link.email)) ? { pollId: link.pollId } : null;
}

/** The same with a button, for browsers that don't run the page's script. */
export async function confirmResults(formData: FormData): Promise<void> {
  const link = verifyConfirmLink(formData.get("p"), formData.get("e"), formData.get("s"));
  if (!link) redirect("/results-email");
  const confirmed = await confirmResultsEmail(link.pollId, link.email);
  redirect(confirmed ? `/results-email?done=${link.pollId}` : "/results-email");
}
