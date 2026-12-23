import "server-only";
import { MAX_OPTIONS } from "@/lib/limits";
import { canManagePoll } from "@/lib/poll-access";
import { asc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { optionSuggestions } from "@/db/schema";
import type { OptionSuggestion } from "@/lib/types";

/** A proposal awaiting the creator's decision. */
export type PendingSuggestion = Pick<
  OptionSuggestion,
  "id" | "title" | "metadata" | "created_at"
>;

/** What this browser proposed here, and how it went. */
export type MySuggestion = Pick<OptionSuggestion, "id" | "title" | "status">;

export type SuggestionInbox = {
  /** Whether this request may approve or dismiss proposals. */
  canManage: boolean;
  pending: PendingSuggestion[];
  mine: MySuggestion[];
  /** No room left, counting everything still awaiting review. */
  full: boolean;
};

const EMPTY: SuggestionInbox = { canManage: false, pending: [], mine: [], full: false };

/**
 * A poll's suggestions, split by who's allowed to see what: the creator gets
 * everything still pending, a voter gets only their own. Shared by the voting
 * and results pages, which both show this.
 *
 * It hands back only the fields the pages render, never anyone else's
 * `participant_hash`. Client components may import the types
 * above, but only with `import type`: this module is server-only.
 */
export async function loadSuggestionInbox(
  poll: { id: string; owner_id: string | null; allow_suggestions: boolean },
  optionCount: number,
  participantHash: string | null,
): Promise<SuggestionInbox> {
  if (!poll.allow_suggestions) return EMPTY;

  const rows = await getDb()
    .select({
      id: optionSuggestions.id,
      participant_hash: optionSuggestions.participant_hash,
      title: optionSuggestions.title,
      metadata: optionSuggestions.metadata,
      status: optionSuggestions.status,
      created_at: optionSuggestions.created_at,
    })
    .from(optionSuggestions)
    .where(eq(optionSuggestions.poll_id, poll.id))
    .orderBy(asc(optionSuggestions.created_at));
  const pending = rows
    .filter((s) => s.status === "pending")
    .map(({ id, title, metadata, created_at }) => ({ id, title, metadata, created_at }));

  return {
    canManage: await canManagePoll(poll),
    pending,
    mine: participantHash
      ? rows
          .filter((s) => s.participant_hash === participantHash)
          .map(({ id, title, status }) => ({ id, title, status }))
      : [],
    full: optionCount + pending.length >= MAX_OPTIONS,
  };
}
