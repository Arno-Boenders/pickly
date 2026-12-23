"use server";

import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { polls } from "@/db/schema";
import { getClientIp } from "@/lib/identity";
import { isInviteTo } from "@/lib/invites";
import { checkPollPassword, rememberUnlocked } from "@/lib/poll-password";
import { checkPollPasswordRateLimit } from "@/lib/ratelimit";
import { unlockPollSchema, unlockWithInviteSchema } from "@/lib/schemas";

export type UnlockResult = { ok: true } | { ok: false; error: string };

/** Checks a password-protected poll's password and unlocks it in this browser. */
export async function unlockPoll(input: unknown): Promise<UnlockResult> {
  const parsed = unlockPollSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Enter the password." };
  }
  const { pollId, password } = parsed.data;

  const { success } = await checkPollPasswordRateLimit(await getClientIp(), pollId);
  if (!success) return { ok: false, error: "Too many tries. Wait a few minutes and try again." };

  const [poll] = await getDb()
    .select({ id: polls.id, password_hash: polls.password_hash })
    .from(polls)
    .where(eq(polls.id, pollId));
  if (!poll) return { ok: false, error: "This poll couldn't be found." };
  // The password was removed in the meantime: nothing left to unlock.
  if (!poll.password_hash) return { ok: true };

  if (!(await checkPollPassword(poll.password_hash, password))) {
    return { ok: false, error: "That's not the password. Check with whoever sent you the link." };
  }
  await rememberUnlocked({ id: poll.id, password_hash: poll.password_hash });
  return { ok: true };
}

/**
 * Invitees open a password-protected poll through their invite link; this
 * remembers it in their browser too, so the results page and suggestions
 * work without the link's token.
 */
export async function unlockWithInvite(pollId: unknown, inviteToken: unknown): Promise<void> {
  const parsed = unlockWithInviteSchema.safeParse({ pollId, inviteToken });
  if (!parsed.success) return;
  const [poll] = await getDb()
    .select({ id: polls.id, password_hash: polls.password_hash })
    .from(polls)
    .where(eq(polls.id, parsed.data.pollId));
  if (!poll?.password_hash || !(await isInviteTo(poll.id, parsed.data.inviteToken))) return;
  await rememberUnlocked({ id: poll.id, password_hash: poll.password_hash });
}
