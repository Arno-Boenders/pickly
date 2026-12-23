import "server-only";
import type { Locale } from "@/lib/i18n/config";
import { getDb } from "@/db";
import { options, pollReminders, pollVoters, polls } from "@/db/schema";
import type { AuthUser } from "@/lib/auth";
import { isConfirmedAddress, isOwnAccountAddress, sendResultsConfirmation } from "@/lib/results-email";
import { compactMetadata, toOptionRow } from "@/lib/options";
import { onlyOwnImages } from "@/lib/image-store";
import { FREE_POLL_LIMIT } from "@/lib/limits";
import { countOpenPolls, getPlan } from "@/lib/plan";
import { hashPollPassword } from "@/lib/poll-password";
import { getProOnly } from "@/lib/plan-features";
import { canUse } from "@/lib/pro-features";
import { noteReminderDue } from "@/lib/reminders";
import { recordEvent } from "@/lib/analytics";
import { createPollSchema } from "@/lib/schemas";

export type InsertPollResult =
  | {
      pollId: string;
      expiresAt: string | null;
      /** A results address was given that its owner still has to confirm. */
      resultsEmailPending: boolean;
      error?: never;
    }
  | { error: string };

/**
 * Checks and stores a new poll for `user` (null when signed out): the shared
 * part of the create form and the MCP server. Rate limiting is the caller's,
 * since each has its own budget.
 */
export async function insertPoll(
  input: unknown,
  {
    user,
    source,
    then = "share",
    path,
    countBots = false,
    manageKeyHash = null,
    locale = "en",
  }: {
    user: AuthUser | null;
    /** What the poll started from, only for the analytics. */
    source: string;
    then?: "share" | "invite";
    path: string;
    /** For callers whose clients look like bots to the analytics (MCP). */
    countBots?: boolean;
    /** SHA-256 of a manage key, for polls made where no cookie can be set (MCP). */
    manageKeyHash?: string | null;
    /** The creator's language, for the emails about the poll. */
    locale?: Locale;
  },
): Promise<InsertPollResult> {
  const parsed = createPollSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid poll." };
  }
  const data = parsed.data;
  const resultsEmailConfirmed = Boolean(data.reminderEmail && (await isConfirmedAddress(data.reminderEmail, user)));
  if (!(await onlyOwnImages(data.options))) return { error: "Pictures have to be uploaded here. Add them again with the image button." };

  // A closing time counts from when voting opens, which is either now or the
  // scheduled start.
  const startsAt = data.startsAt ? new Date(data.startsAt) : null;
  const opensAtMs = startsAt ? startsAt.getTime() : Date.now();
  const expiresAt = data.expiresInMinutes
    ? new Date(opensAtMs + data.expiresInMinutes * 60 * 1000).toISOString()
    : null;

  const [plan, proOnly] = await Promise.all([getPlan(user), getProOnly()]);
  const isPro = plan === "pro";

  // Features that can be held back for Pro (src/lib/pro-features.ts).
  if (startsAt && !canUse("scheduling", isPro, proOnly)) {
    return { error: "Scheduled opening is a Pro feature. Open the poll right away to create it for free." };
  }
  if (data.allowSuggestions && !canUse("suggestions", isPro, proOnly)) {
    return { error: "Voter suggestions are a Pro feature. Turn them off to create this poll for free." };
  }
  if (data.password && !canUse("passwords", isPro, proOnly)) {
    return { error: "Password-protected polls are a Pro feature. Remove the password to create this poll for free." };
  }
  const passwordHash = data.password ? await hashPollPassword(data.password) : null;

  // Only the listed names can vote, so a free poll can't list more than it takes.
  if (data.showVoters && !isPro && data.voterNames.length > 20) {
    return { error: "Free polls take up to 20 voters, so list 20 names at most." };
  }

  if (user && !isPro && (await countOpenPolls(user.id)) >= FREE_POLL_LIMIT) {
    return {
      error: `Free accounts can have ${FREE_POLL_LIMIT} open polls. Close one from “My polls” to make room.`,
    };
  }

  // The poll, its options and the closing reminder land together or not at
  // all, so there's never a poll without its options.
  let pollId: string;
  try {
    pollId = await getDb().transaction(async (tx) => {
      const [poll] = await tx
        .insert(polls)
        .values({
          title: data.title,
          locale,
          owner_id: user?.id ?? null,
          allow_voter_emails: data.allowVoterEmails,
          allow_suggestions: data.allowSuggestions,
          show_voters: Boolean(data.showVoters),
          description: data.description ?? null,
          poll_type: data.pollType,
          is_pro: isPro,
          max_voters: 20,
          max_selections: data.pollType === "multi" ? data.maxSelections : null,
          starts_at: startsAt ? startsAt.toISOString() : null,
          expires_at: expiresAt,
          password_hash: passwordHash,
          manage_key_hash: manageKeyHash,
        })
        .returning({ id: polls.id });

      await tx.insert(options).values(
        data.options.map((option, index) => {
          const { title, metadata } = toOptionRow(option, index);
          return { poll_id: poll.id, title, position: index, metadata: compactMetadata(metadata) };
        }),
      );

      if (data.showVoters) {
        await tx
          .insert(pollVoters)
          .values(data.voterNames.map((name, position) => ({ poll_id: poll.id, name, position })));
      }

      if (data.reminderEmail) {
        await tx.insert(pollReminders).values({
          poll_id: poll.id,
          email: data.reminderEmail,
          confirmed_at: resultsEmailConfirmed ? new Date().toISOString() : null,
        });
      }
      return poll.id;
    });
  } catch (error) {
    console.error("[poll] create failed", error);
    return { error: "Could not create the poll. Please try again." };
  }

  // Another address than the account's own is mailed only once its owner
  // confirms; the link goes out now.
  if (data.reminderEmail && resultsEmailConfirmed) await noteReminderDue(expiresAt);
  if (data.reminderEmail && !resultsEmailConfirmed) await sendResultsConfirmation(pollId, data.title, data.reminderEmail, locale);

  await recordEvent("poll_created", {
    path,
    countBots,
    props: {
      source: source.slice(0, 60),
      poll_type: data.pollType,
      option_kind: data.options[0]?.kind ?? "text",
      // Pinned ones came from search or the map; the rest were typed by hand.
      places: data.options.filter((o) => o.kind === "place").length,
      pinned_places: data.options.filter((o) => o.kind === "place" && o.lat != null).length,
      options: data.options.length,
      then,
      signed_in: Boolean(user),
      closes: Boolean(expiresAt),
      password: Boolean(passwordHash),
      show_voters: Boolean(data.showVoters),
    },
  });

  // Only the signed-in owner of the address learns it needed no confirming;
  // for anyone else the answer is the same, so it doesn't reveal whether the
  // address confirmed for an earlier poll.
  return { pollId, expiresAt, resultsEmailPending: Boolean(data.reminderEmail && !isOwnAccountAddress(data.reminderEmail, user)) };
}
