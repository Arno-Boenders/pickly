export type PollType = "ranked" | "score" | "swipe" | "multi" | "availability";

export type OptionKind = "text" | "date" | "time" | "place" | "image";

/**
 * Stored as jsonb. `kind` is absent on options created before kinds existed;
 * treat those as "text". Which other fields are present depends on the kind:
 *   text  — url, imageUrl, price
 *   date  — date (YYYY-MM-DD), time (HH:MM, optional), note
 *   time  — time (HH:MM), note
 *   place — address, url, lat + lng (only when picked from place search)
 *   image — imageUrl (required; the title is an optional caption)
 */
export type OptionMetadata = {
  kind?: OptionKind;
  url?: string;
  imageUrl?: string;
  price?: string;
  date?: string;
  time?: string;
  note?: string;
  address?: string;
  lat?: number;
  lng?: number;
};

export type RankedVoteValue = { kind: "ranked"; order: string[] };
export type ScoreVoteValue = { kind: "score"; scores: Record<string, number> };
export type SwipeVoteValue = { kind: "swipe"; likes: Record<string, boolean> };
/** An empty `selected` is an answer too: none of the options work. */
export type MultiVoteValue = { kind: "multi"; selected: string[] };
export type Availability = "yes" | "maybe" | "no";
export type AvailabilityVoteValue = { kind: "availability"; answers: Record<string, Availability> };
export type VoteValue =
  | RankedVoteValue
  | ScoreVoteValue
  | SwipeVoteValue
  | MultiVoteValue
  | AvailabilityVoteValue;


export type SubscriptionStatus = "active" | "canceled";
export type SuggestionStatus = "pending" | "approved" | "rejected";

// Row types, inferred from src/db/schema.ts so they can't drift from it.
// Timestamps are ISO strings; see isoTimestamp there.

type Row<T extends { $inferSelect: unknown }> = T["$inferSelect"];

/** A row makes the account Pro. */
export type Subscription = Row<typeof import("@/db/schema").subscriptions>;
export type Poll = Row<typeof import("@/db/schema").polls>;
export type PollOption = Row<typeof import("@/db/schema").options>;
export type Vote = Row<typeof import("@/db/schema").votes>;
/** Server-only: the creator's closing email. */
export type PollReminder = Row<typeof import("@/db/schema").pollReminders>;
/** Server-only: a voter's opt-in for the results email. */
export type VoteReminder = Row<typeof import("@/db/schema").voteReminders>;
/**
 * Server-only: an option a voter proposed for a poll they don't own.
 * Approving copies it into `options`; the row stays as the record.
 */
export type OptionSuggestion = Row<typeof import("@/db/schema").optionSuggestions>;
/** A signed-in user voted in this poll. */
export type PollParticipation = Row<typeof import("@/db/schema").pollParticipations>;
/**
 * A signed-in user's saved template. `payload` is a `PollTemplateInput`
 * (src/lib/schemas.ts): parse it before trusting it.
 */
export type PollTemplate = Row<typeof import("@/db/schema").pollTemplates>;

/** What the results page and the tally need from a vote: never whose it is. */
/** A ballot as the results see it. `voter_id` is set only on polls that show
 * who voted: it points at one of the poll's names (`PollVoterName`). */
export type Ballot = Pick<Vote, "id" | "value" | "voter_id">;

/** A name on a poll that shows who voted. */
export type PollVoterName = { id: string; name: string };
