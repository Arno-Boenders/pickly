/**
 * The use-case landing pages, written for specific searches rather than
 * "poll". Listed here once, with the guides below, for the sitemap, the
 * footer and the cross-links between them.
 */
export const USE_CASES = [
  {
    href: "/pick-a-restaurant",
    name: "Where to eat",
    blurb: "Pick restaurants from a map and let the group rank them.",
  },
  {
    href: "/find-a-date",
    name: "Find a date",
    blurb: "Everyone ticks the days they can make. No sign-ups.",
  },
  {
    href: "/ranked-choice-poll",
    name: "Ranked choice poll",
    blurb: "Rank the options and let an instant runoff pick the winner.",
  },
  {
    href: "/group-decision-maker",
    name: "Group decision maker",
    blurb: "Four ways to vote, one link, and a result the whole group can live with.",
  },
  {
    href: "/movie-night-poll",
    name: "Movie night",
    blurb: "Rank the films, or swipe through a long list, and press play sooner.",
  },
  {
    href: "/holiday-poll",
    name: "Plan a group trip",
    blurb: "Everyone rates the trip ideas, so you book the one the group likes most.",
  },
  {
    href: "/compare-designs",
    name: "Compare designs",
    blurb: "Upload the designs and let people give each one 1 to 5 stars.",
  },
] as const;

/** Explainers for questions people search, each pointing back at a poll. */
export const GUIDES = [
  {
    href: "/ranked-choice-voting",
    name: "What is ranked-choice voting?",
    blurb: "How an instant runoff works, round by round, and when it beats a simple vote.",
  },
  {
    href: "/fair-group-decisions",
    name: "How to make a fair group decision",
    blurb: "Four voting methods, when each one fits, and the habits that keep a group happy.",
  },
  {
    href: "/claude",
    name: "Use Pickly in Claude",
    blurb: "Ask Claude to set up a poll and get a link to share, without leaving the chat.",
  },
] as const;
