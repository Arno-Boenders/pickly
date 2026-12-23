"use server";

import { refresh } from "next/cache";
import { resolveSuggestionSchema, suggestOptionSchema } from "@/lib/schemas";
import { compactMetadata, toOptionRow } from "@/lib/options";
import { MAX_OPTIONS, MAX_PENDING_SUGGESTIONS_PER_VOTER } from "@/lib/limits";
import { checkSuggestionRateLimit } from "@/lib/ratelimit";
import { getClientIp, getOrCreateParticipantHash } from "@/lib/identity";
import { canManagePoll } from "@/lib/poll-access";
import { reviewSuggestion, type SuggestionResult } from "@/lib/suggestion-review";
import { hasPollAccess } from "@/lib/poll-password";
import { and, count, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { optionSuggestions, options, polls } from "@/db/schema";

export type { SuggestionResult };

/**
 * A voter proposes an extra option on a poll they don't own. It waits in
 * `option_suggestions` until the creator approves it, so the ballot never
 * changes behind the creator's back.
 */
export async function suggestOption(input: unknown): Promise<SuggestionResult> {
  const { success } = await checkSuggestionRateLimit(await getClientIp());
  if (!success) {
    return { ok: false, error: "Too many suggestions from this connection. Try again later." };
  }

  const parsed = suggestOptionSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "That suggestion didn't look right." };
  }
  const { pollId, option } = parsed.data;

  const db = getDb();
  const [poll] = await db
    .select({
      id: polls.id,
      owner_id: polls.owner_id,
      password_hash: polls.password_hash,
      allow_suggestions: polls.allow_suggestions,
      starts_at: polls.starts_at,
      expires_at: polls.expires_at,
    })
    .from(polls)
    .where(eq(polls.id, pollId));

  if (!poll) return { ok: false, error: "This poll couldn't be found." };
  if (!(await hasPollAccess(poll))) {
    return { ok: false, error: "This poll needs its password. Reload the page to enter it." };
  }
  if (!poll.allow_suggestions) {
    return { ok: false, error: "This poll isn't taking suggestions." };
  }
  if (poll.starts_at && new Date(poll.starts_at) > new Date()) {
    return { ok: false, error: "Voting hasn't opened yet." };
  }
  if (poll.expires_at && new Date(poll.expires_at) < new Date()) {
    return { ok: false, error: "This poll has closed." };
  }

  const participantHash = await getOrCreateParticipantHash();

  const pending = and(eq(optionSuggestions.poll_id, pollId), eq(optionSuggestions.status, "pending"));
  const [[{ n: optionCount }], [{ n: pendingCount }], [{ n: mineCount }]] = await Promise.all([
    db.select({ n: count() }).from(options).where(eq(options.poll_id, pollId)),
    db.select({ n: count() }).from(optionSuggestions).where(pending),
    db
      .select({ n: count() })
      .from(optionSuggestions)
      .where(and(pending, eq(optionSuggestions.participant_hash, participantHash))),
  ]);

  // Everything waiting could still be approved, so it counts against the cap.
  if (optionCount + pendingCount >= MAX_OPTIONS) {
    return { ok: false, error: `This poll is full at ${MAX_OPTIONS} options.` };
  }
  if (mineCount >= MAX_PENDING_SUGGESTIONS_PER_VOTER) {
    return {
      ok: false,
      error: `You already have ${MAX_PENDING_SUGGESTIONS_PER_VOTER} suggestions waiting on this poll.`,
    };
  }

  const { title, metadata } = toOptionRow(option, 0);
  try {
    await db.insert(optionSuggestions).values({
      poll_id: pollId,
      participant_hash: participantHash,
      title,
      metadata: compactMetadata(metadata),
    });
  } catch {
    return { ok: false, error: "Could not save your suggestion. Please try again." };
  }

  refresh();
  return { ok: true };
}

/** The creator approves or turns down a suggestion (see `reviewSuggestion`). */
export async function resolveSuggestion(input: unknown): Promise<SuggestionResult> {
  const parsed = resolveSuggestionSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Unknown suggestion." };
  const result = await reviewSuggestion(parsed.data.suggestionId, parsed.data.approve, canManagePoll);
  if (result.ok) refresh();
  return result;
}
