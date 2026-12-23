import type { Ballot, PollOption, PollType } from "@/lib/types";

export type TallyRow = {
  optionId: string;
  title: string;
  /** 1-based standing. Options level on the metric share a place, so a tie at
   * the top makes both "1" and the next one "3". */
  rank: number;
  /** 0-1, share of the "winning" metric for this poll type, for bar widths. */
  share: number;
  /** Human-readable stat in English, e.g. "4.2 avg", "12 points", "8 likes". */
  stat: string;
  /** The numbers behind `stat`, for showing it in another language. */
  count: StatCount;
};

export type StatCount =
  | { kind: "points" | "likes" | "picks"; n: number }
  | { kind: "average"; n: number | null }
  | { kind: "availability"; yes: number; maybe: number };

export type TallyResult = {
  rows: TallyRow[];
  /** Usually one option, but every option tied at the top when they share it.
   * Ranked polls pick theirs by instant runoff, breaking level rounds on
   * points, so they only tie when the ballots can't separate the options at
   * all. Empty when nothing has any support yet. */
  winnerOptionIds: string[];
  ballotCount: number;
  /** Only present for multi polls: ballots that picked none of the options. */
  noneCount?: number;
  /** Only present for ranked polls: the instant-runoff elimination rounds. */
  irvRounds?: { optionId: string; title: string; votes: number }[][];
};

/** A row before it knows where it placed. */
type ScoredRow = Omit<TallyRow, "rank">;

function byOption(options: PollOption[]) {
  return new Map(options.map((o) => [o.id, o]));
}

/** A ranked ballot's order with options the poll doesn't have and repeats
 * dropped, so a ballot saved before votes were checked for those still
 * counts once per option. */
function rankedOrder(vote: Ballot, options: Map<string, PollOption>): string[] {
  if (vote.value.kind !== "ranked") return [];
  return [...new Set(vote.value.order)].filter((id) => options.has(id));
}

/** Points per option: last place on a ballot scores 0, each place higher 1 more. */
function bordaPoints(options: PollOption[], votes: Ballot[]): Map<string, number> {
  const points = new Map(options.map((o) => [o.id, 0]));
  const n = options.length;

  const known = byOption(options);
  for (const vote of votes) {
    rankedOrder(vote, known).forEach((optionId, index) => {
      points.set(optionId, (points.get(optionId) ?? 0) + (n - 1 - index));
    });
  }
  return points;
}

function bordaTally(options: PollOption[], votes: Ballot[]): ScoredRow[] {
  const points = bordaPoints(options, votes);
  const max = Math.max(1, ...points.values());
  return options.map((o) => ({
    optionId: o.id,
    title: o.title,
    share: (points.get(o.id) ?? 0) / max,
    stat: `${points.get(o.id) ?? 0} ${points.get(o.id) === 1 ? "pt" : "pts"}`,
    count: { kind: "points", n: points.get(o.id) ?? 0 },
  }));
}

/** Instant-runoff: repeatedly eliminate the option with the fewest
 * first-choice votes among those still standing, transferring each ballot
 * to its next surviving preference, until one option has a majority.
 *
 * When several options share the fewest votes, only the ones with the fewest
 * points across the whole ballots drop out, so a level round (two voters,
 * each with a different first choice) goes to the option the group ranked
 * higher overall rather than to whichever was listed first. Options still
 * level on points too are a genuine tie and all win. */
function instantRunoff(options: PollOption[], votes: Ballot[]) {
  const options_ = byOption(options);
  const rankings = votes.filter((v) => v.value.kind === "ranked").map((v) => rankedOrder(v, options_));

  const points = bordaPoints(options, votes);
  const standing = new Set(options.map((o) => o.id));
  const rounds: { optionId: string; title: string; votes: number }[][] = [];
  let winners: string[] = [];

  while (standing.size > 0) {
    const counts = new Map<string, number>([...standing].map((id) => [id, 0]));
    for (const order of rankings) {
      const topChoice = order.find((id) => standing.has(id));
      if (topChoice) counts.set(topChoice, (counts.get(topChoice) ?? 0) + 1);
    }

    rounds.push(
      [...counts.entries()]
        .sort((a, b) => b[1] - a[1])
        .map(([optionId, v]) => ({
          optionId,
          title: options_.get(optionId)?.title ?? "",
          votes: v,
        })),
    );

    const totalVotes = [...counts.values()].reduce((a, b) => a + b, 0);
    if (totalVotes === 0) break;

    const leader = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
    if (leader[1] > totalVotes / 2 || standing.size === 1) {
      winners = [leader[0]];
      break;
    }

    const fewestVotes = Math.min(...counts.values());
    const last = [...counts.entries()].filter(([, v]) => v === fewestVotes).map(([id]) => id);
    const fewestPoints = Math.min(...last.map((id) => points.get(id) ?? 0));
    const eliminated = last.filter((id) => (points.get(id) ?? 0) === fewestPoints);

    // Everyone left is level on votes and points: nothing separates them.
    if (eliminated.length === standing.size) {
      winners = eliminated;
      break;
    }
    for (const id of eliminated) standing.delete(id);
  }

  return { winners, rounds };
}

function scoreTally(options: PollOption[], votes: Ballot[]): ScoredRow[] {
  const sums = new Map(options.map((o) => [o.id, 0]));
  const counts = new Map(options.map((o) => [o.id, 0]));

  for (const vote of votes) {
    if (vote.value.kind !== "score") continue;
    for (const [optionId, score] of Object.entries(vote.value.scores)) {
      if (!sums.has(optionId)) continue;
      sums.set(optionId, (sums.get(optionId) ?? 0) + score);
      counts.set(optionId, (counts.get(optionId) ?? 0) + 1);
    }
  }

  const averages = options.map((o) => {
    const count = counts.get(o.id) ?? 0;
    return count > 0 ? (sums.get(o.id) ?? 0) / count : 0;
  });
  const max = Math.max(1, ...averages);

  return options.map((o, i) => ({
    optionId: o.id,
    title: o.title,
    share: averages[i] / max,
    stat: (counts.get(o.id) ?? 0) > 0 ? `${averages[i].toFixed(1)} avg` : "no ratings",
    count: { kind: "average", n: (counts.get(o.id) ?? 0) > 0 ? averages[i] : null },
  }));
}

function swipeTally(options: PollOption[], votes: Ballot[]): ScoredRow[] {
  const likes = new Map(options.map((o) => [o.id, 0]));

  for (const vote of votes) {
    if (vote.value.kind !== "swipe") continue;
    for (const [optionId, liked] of Object.entries(vote.value.likes)) {
      if (!liked || !likes.has(optionId)) continue;
      likes.set(optionId, (likes.get(optionId) ?? 0) + 1);
    }
  }

  const max = Math.max(1, ...likes.values());
  return options.map((o) => ({
    optionId: o.id,
    title: o.title,
    share: (likes.get(o.id) ?? 0) / max,
    stat: `${likes.get(o.id) ?? 0} likes`,
    count: { kind: "likes", n: likes.get(o.id) ?? 0 },
  }));
}

function multiTally(options: PollOption[], votes: Ballot[]): ScoredRow[] {
  const picks = new Map(options.map((o) => [o.id, 0]));

  for (const vote of votes) {
    if (vote.value.kind !== "multi") continue;
    for (const optionId of new Set(vote.value.selected)) {
      if (!picks.has(optionId)) continue;
      picks.set(optionId, (picks.get(optionId) ?? 0) + 1);
    }
  }

  const max = Math.max(1, ...picks.values());
  return options.map((o) => ({
    optionId: o.id,
    title: o.title,
    share: (picks.get(o.id) ?? 0) / max,
    stat: `${picks.get(o.id) ?? 0} ${picks.get(o.id) === 1 ? "pick" : "picks"}`,
    count: { kind: "picks", n: picks.get(o.id) ?? 0 },
  }));
}

/** Yes counts 1 and "if need be" half, so the day most people can make
 * wins, and one that suits everyone grudgingly beats one only half want. */
function availabilityTally(options: PollOption[], votes: Ballot[]): ScoredRow[] {
  const yes = new Map(options.map((o) => [o.id, 0]));
  const maybe = new Map(options.map((o) => [o.id, 0]));

  for (const vote of votes) {
    if (vote.value.kind !== "availability") continue;
    for (const [optionId, answer] of Object.entries(vote.value.answers)) {
      const counts = answer === "yes" ? yes : answer === "maybe" ? maybe : null;
      if (!counts?.has(optionId)) continue;
      counts.set(optionId, (counts.get(optionId) ?? 0) + 1);
    }
  }

  const points = (id: string) => (yes.get(id) ?? 0) + (maybe.get(id) ?? 0) / 2;
  const max = Math.max(1, ...options.map((o) => points(o.id)));
  return options.map((o) => {
    const y = yes.get(o.id) ?? 0;
    const m = maybe.get(o.id) ?? 0;
    return {
      optionId: o.id,
      title: o.title,
      share: points(o.id) / max,
      stat: m > 0 ? `${y} yes, ${m} if need be` : `${y} yes`,
      count: { kind: "availability", yes: y, maybe: m },
    };
  });
}

/** Numbers already-sorted rows by standing, sharing a place on a tie. */
function ranked(rows: ScoredRow[]): TallyRow[] {
  return rows.map((row) => ({
    ...row,
    rank: rows.filter((other) => other.share > row.share).length + 1,
  }));
}

/** Every option level with the best score, which is one unless it's a tie. */
function leaders(rows: TallyRow[]): string[] {
  return rows.filter((r) => r.rank === 1 && r.share > 0).map((r) => r.optionId);
}

export function tallyVotes(
  pollType: PollType,
  options: PollOption[],
  votes: Ballot[],
): TallyResult {
  const ballotCount = votes.length;

  if (pollType === "ranked") {
    const rows = ranked(bordaTally(options, votes).sort((a, b) => b.share - a.share));
    const { winners, rounds } = instantRunoff(options, votes);
    return {
      rows,
      winnerOptionIds: winners,
      ballotCount,
      irvRounds: rounds,
    };
  }

  if (pollType === "score") {
    const rows = ranked(scoreTally(options, votes).sort((a, b) => b.share - a.share));
    return { rows, winnerOptionIds: leaders(rows), ballotCount };
  }

  if (pollType === "multi") {
    const rows = ranked(multiTally(options, votes).sort((a, b) => b.share - a.share));
    const noneCount = votes.filter((v) => v.value.kind === "multi" && v.value.selected.length === 0).length;
    return { rows, winnerOptionIds: leaders(rows), ballotCount, noneCount };
  }

  if (pollType === "availability") {
    const rows = ranked(availabilityTally(options, votes).sort((a, b) => b.share - a.share));
    return { rows, winnerOptionIds: leaders(rows), ballotCount };
  }

  const rows = ranked(swipeTally(options, votes).sort((a, b) => b.share - a.share));
  return { rows, winnerOptionIds: leaders(rows), ballotCount };
}
