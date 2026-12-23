import "server-only";
import { and, count, desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { optionSuggestions, options, polls } from "@/db/schema";
import { MAX_OPTIONS } from "@/lib/limits";

export type SuggestionResult = { ok: true } | { ok: false; error: string };

/**
 * The creator accepts a suggestion (copying it into `options`) or turns it
 * down. Either way the decision is final — a rejected suggestion isn't
 * reopened, and an approved one becomes an ordinary option. `mayManage`
 * decides who counts as the creator: the browser or account on the site, the
 * manage key in the MCP server.
 */
export async function reviewSuggestion(
  suggestionId: string,
  approve: boolean,
  mayManage: (poll: { id: string; owner_id: string | null }) => Promise<boolean>,
): Promise<SuggestionResult> {
  const db = getDb();
  const [suggestion] = await db
    .select({
      poll_id: optionSuggestions.poll_id,
      title: optionSuggestions.title,
      metadata: optionSuggestions.metadata,
      status: optionSuggestions.status,
    })
    .from(optionSuggestions)
    .where(eq(optionSuggestions.id, suggestionId));

  if (!suggestion) return { ok: false, error: "That suggestion no longer exists." };
  if (suggestion.status !== "pending") {
    return { ok: false, error: "That suggestion has already been reviewed." };
  }

  const [poll] = await db
    .select({ id: polls.id, owner_id: polls.owner_id, expires_at: polls.expires_at })
    .from(polls)
    .where(eq(polls.id, suggestion.poll_id));

  if (!poll) return { ok: false, error: "This poll couldn't be found." };
  if (!(await mayManage(poll))) {
    return { ok: false, error: "Only the poll's creator can review suggestions." };
  }

  // Only a still-pending suggestion is updated: two quick clicks race for one
  // row and only the winner does anything.
  const stillPending = and(eq(optionSuggestions.id, suggestionId), eq(optionSuggestions.status, "pending"));
  const ALREADY_REVIEWED = { ok: false, error: "That suggestion has already been reviewed." } as const;

  if (approve) {
    // Adding an option to a closed poll would give it a result nobody could
    // have voted on; rejecting stays possible so the list can be cleared.
    if (poll.expires_at && new Date(poll.expires_at) < new Date()) {
      return { ok: false, error: "This poll has closed, so options can't be added." };
    }

    // Claiming the suggestion and adding the option happen together, so a
    // failure leaves it pending for another try.
    const outcome = await db
      .transaction(async (tx) => {
        const [{ n }] = await tx
          .select({ n: count() })
          .from(options)
          .where(eq(options.poll_id, suggestion.poll_id));
        if (n >= MAX_OPTIONS) return "full" as const;

        const claimed = await tx
          .update(optionSuggestions)
          .set({ status: "approved", resolved_at: new Date().toISOString() })
          .where(stillPending)
          .returning({ id: optionSuggestions.id });
        if (claimed.length === 0) return "reviewed" as const;

        const [last] = await tx
          .select({ position: options.position })
          .from(options)
          .where(eq(options.poll_id, suggestion.poll_id))
          .orderBy(desc(options.position))
          .limit(1);
        await tx.insert(options).values({
          poll_id: suggestion.poll_id,
          title: suggestion.title,
          metadata: suggestion.metadata,
          position: (last?.position ?? -1) + 1,
        });
        return "added" as const;
      })
      .catch(() => "failed" as const);

    if (outcome === "full") return { ok: false, error: `This poll is full at ${MAX_OPTIONS} options.` };
    if (outcome === "reviewed") return ALREADY_REVIEWED;
    if (outcome === "failed") return { ok: false, error: "Could not add that option. Please try again." };
  } else {
    const rejected = await db
      .update(optionSuggestions)
      .set({ status: "rejected", resolved_at: new Date().toISOString() })
      .where(stillPending)
      .returning({ id: optionSuggestions.id });
    if (rejected.length === 0) return ALREADY_REVIEWED;
  }

  return { ok: true };
}
