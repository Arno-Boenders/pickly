/** Product limits shared between server actions and UI. Kept out of the
 * "use server" action files, which may only export async functions. */

/** Open polls a free account can have at once; closed ones don't count. Pro
 * lifts it; anonymous creation isn't counted, only rate limited. */
export const FREE_POLL_LIMIT = 5;

/** Templates a free account can keep; Pro is unlimited. Keep in sync with
 * private.enforce_template_plan in drizzle/0001_plan_functions.sql. */
export const FREE_TEMPLATE_LIMIT = 3;

/** Options one poll can hold. Approved voter suggestions count against it,
 * so a poll can't grow past what the create form allows. */
export const MAX_OPTIONS = 20;

/** Names a creator can list on a poll that shows who voted. */
export const MAX_NAMED_VOTERS = 50;

/** Requests to join a poll's names that can wait at once. Separate from the
 * list's limit, so a flood of requests can't fill the list for real people. */
export const MAX_PENDING_VOTER_REQUESTS = 10;

/** Proposals one voter may have waiting on a single poll. Stops a voter from
 * burying the creator in things to review. */
export const MAX_PENDING_SUGGESTIONS_PER_VOTER = 3;

/** People a poll's creator can invite by email. Kept small: every one is an
 * email to someone who never signed up for Pickly. */
export const MAX_INVITES_PER_POLL = 30;

/** A free poll can't take more voters than its cap, so no point inviting more. */
export function inviteLimit(poll: { is_pro: boolean; max_voters: number }): number {
  return poll.is_pro ? MAX_INVITES_PER_POLL : Math.min(MAX_INVITES_PER_POLL, poll.max_voters);
}

/** Reminders one invitee can get per poll, at most one per NUDGE_INTERVAL. */
export const MAX_NUDGES_PER_INVITE = 2;
export const NUDGE_INTERVAL_HOURS = 24;
