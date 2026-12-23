import type { Ballot, PollVoterName, VoteValue } from "@/lib/types";

/** One voter on one option: a rank or a score as a badge, a "maybe" dimmed. */
export type VoterMark = {
  voterId: string;
  name: string;
  badge?: string;
  muted?: boolean;
  /** In English; `info` has what it says, for other languages. */
  detail: string;
  info: MarkInfo;
};

export type MarkInfo =
  | { kind: "picked" | "liked" | "canMake" | "ifNeedBe" | "first" }
  | { kind: "score" | "ranked"; n: number };

export type WhoVoted = {
  /** Per option, the voters who backed it, best first. */
  byOption: Map<string, VoterMark[]>;
  voted: PollVoterName[];
  /** Names on the list without a ballot yet. */
  waiting: PollVoterName[];
  /** On ranked and score polls, how many of each voter's favourites show
   * (1, or 3 with more than 3 options). Null where every answer is yes/no. */
  top: number | null;
};

/**
 * Ranked and score ballots cover every option, so showing everyone everywhere
 * says nothing: each voter shows only on their favourites. One with up to 3
 * options, their top 3 beyond that.
 */
export function favouritesShown(optionCount: number): number {
  return optionCount > 3 ? 3 : 1;
}

/** What one ballot says about one option, if it's worth showing. */
function markFor(value: VoteValue, optionId: string, top: number): Omit<VoterMark, "voterId" | "name"> | null {
  switch (value.kind) {
    case "multi":
      return value.selected.includes(optionId) ? { detail: "picked it", info: { kind: "picked" } } : null;
    case "swipe":
      return value.likes[optionId] ? { detail: "liked it", info: { kind: "liked" } } : null;
    case "availability": {
      const answer = value.answers[optionId];
      if (answer === "yes") return { detail: "can make it", info: { kind: "canMake" } };
      if (answer === "maybe") return { muted: true, badge: "?", detail: "if need be", info: { kind: "ifNeedBe" } };
      return null;
    }
    case "score": {
      const score = value.scores[optionId];
      if (!score) return null;
      // Among this voter's favourites: fewer than `top` options scored higher
      // (equal scores share a place).
      const higher = Object.values(value.scores).filter((s) => s > score).length;
      return higher < top
        ? { badge: String(score), detail: `${score} of 5`, info: { kind: "score", n: score } }
        : null;
    }
    case "ranked": {
      const place = value.order.indexOf(optionId);
      if (place < 0 || place >= top) return null;
      // With only first choices shown, a "1" on everyone says nothing.
      return {
        badge: top > 1 ? String(place + 1) : undefined,
        detail: place === 0 ? "first choice" : `ranked it #${place + 1}`,
        info: place === 0 ? { kind: "first" } : { kind: "ranked", n: place + 1 },
      };
    }
  }
}

/** Sort key: lower first (rank 1 before 2, a 5-star score before a 3). */
function order(value: VoteValue, optionId: string): number {
  if (value.kind === "ranked") return value.order.indexOf(optionId);
  if (value.kind === "score") return -(value.scores[optionId] ?? 0);
  if (value.kind === "availability") return value.answers[optionId] === "yes" ? 0 : 1;
  return 0;
}

/** Who voted for what on a poll that shows voters. Ballots without a name are left out. */
export function whoVoted(ballots: Ballot[], voters: PollVoterName[], optionIds: string[]): WhoVoted {
  const names = new Map(voters.map((v) => [v.id, v.name]));
  const named = ballots.filter((b): b is Ballot & { voter_id: string } => Boolean(b.voter_id && names.has(b.voter_id)));
  const ranksAll = named.some((b) => b.value.kind === "ranked" || b.value.kind === "score");
  const top = favouritesShown(optionIds.length);
  const byOption = new Map<string, VoterMark[]>();
  for (const optionId of optionIds) {
    const marks: VoterMark[] = [];
    for (const b of named) {
      const mark = markFor(b.value, optionId, top);
      if (mark) marks.push({ voterId: b.voter_id, name: names.get(b.voter_id)!, ...mark });
    }
    const ballotOf = new Map(named.map((b) => [b.voter_id, b.value]));
    marks.sort(
      (x, y) => order(ballotOf.get(x.voterId)!, optionId) - order(ballotOf.get(y.voterId)!, optionId) || x.name.localeCompare(y.name),
    );
    byOption.set(optionId, marks);
  }
  const votedIds = new Set(named.map((b) => b.voter_id));
  return {
    byOption,
    voted: voters.filter((v) => votedIds.has(v.id)),
    waiting: voters.filter((v) => !votedIds.has(v.id)),
    top: ranksAll ? top : null,
  };
}
