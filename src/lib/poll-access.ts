import "server-only";
import { getUser } from "@/lib/auth";
import { getCreatedPollIds } from "@/lib/created-polls";

/**
 * Whether this request may act as the poll's creator — the thing that gates
 * reviewing voter suggestions.
 *
 * An owned poll is the signed-in owner's alone: `claimCreatedPolls` only ever
 * attaches unowned polls, so ownership can't be taken from someone. An
 * anonymous poll has no owner to check, so possession of the `pickly_created`
 * cookie stands in — the same trust the claim flow already places in it, and
 * the reason guessing a poll id isn't enough.
 */
export async function canManagePoll(poll: {
  id: string;
  owner_id: string | null;
}): Promise<boolean> {
  if (poll.owner_id) {
    const user = await getUser();
    return user?.id === poll.owner_id;
  }
  return (await getCreatedPollIds()).includes(poll.id);
}
