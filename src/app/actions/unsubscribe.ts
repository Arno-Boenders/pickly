"use server";

import { redirect } from "next/navigation";
import { optOut, verifyUnsubscribe } from "@/lib/invites";
import { forgetResultsAddress } from "@/lib/results-email";

/** Stops poll invites and reminders to the address an unsubscribe link was
 * made for. A confirm button rather than the link itself, so mail scanners
 * that open every link can't unsubscribe anyone. */
export async function unsubscribe(formData: FormData): Promise<void> {
  const email = verifyUnsubscribe(formData.get("e"), formData.get("s"));
  if (!email) redirect("/unsubscribe");
  await optOut(email);
  // Also drops results emails still waiting for the address.
  await forgetResultsAddress(email);
  redirect("/unsubscribe?done=1");
}
