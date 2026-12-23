"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { rememberCreatedPoll } from "@/lib/created-polls";
import { manageKeyMatches } from "@/lib/manage-key";
import { getPoll } from "@/lib/poll-data";

const inputSchema = z.object({ pollId: z.string().uuid(), key: z.string().max(100) });

/**
 * Uses a manage link: a matching key puts the poll in this browser's
 * `pickly_created` cookie, so it's managed like any poll made here while
 * signed out. Runs only from the button on the manage page.
 */
export async function openManageLink(input: unknown): Promise<{ error: string } | void> {
  const parsed = inputSchema.safeParse(input);
  const poll = parsed.success ? await getPoll(parsed.data.pollId) : null;
  if (!parsed.success || !poll || !(await manageKeyMatches(poll, parsed.data.key))) {
    return { error: "This manage link doesn't work. It may be incomplete, or the poll may already be in an account." };
  }
  await rememberCreatedPoll(poll.id);
  redirect(`/p/${poll.id}`);
}
