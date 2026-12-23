import { z } from "zod";
import { MAX_EXPIRY_MINUTES } from "@/lib/expiry";
import { MAX_NAMED_VOTERS, MAX_OPTIONS } from "@/lib/limits";
import { containsSlur } from "@/lib/content-filter";
import { duplicateDateIndexes } from "@/lib/options";

export const pollTypeSchema = z.enum(["ranked", "score", "swipe", "multi", "availability"]);

// Only allow http(s) — z.string().url() accepts anything URL-parseable,
// including "javascript:" URIs, which would be an XSS vector once rendered
// as a clickable link.
const httpUrl = z
  .string()
  .trim()
  .max(2048)
  .url()
  .refine((v) => /^https?:\/\//i.test(v), "Must be an http(s) link");

const urlOrEmpty = z
  .union([z.literal(""), httpUrl])
  .optional()
  .transform((v) => (v ? v : undefined));

/** Light moderation on free text: rejects slurs, see `lib/content-filter`. */
const allowedText = (what: string) =>
  [
    (v: string) => !containsSlur(v),
    `${what} contains language that isn't allowed. Please reword it.`,
  ] as const;

const OPTION = "An option";
const SUGGESTION = "Your suggestion";

const optionalText = (max: number, what: string) =>
  z
    .string()
    .trim()
    .max(max)
    .refine(...allowedText(what))
    .optional()
    .transform((v) => (v ? v : undefined));

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a date")
  .refine((v) => !Number.isNaN(new Date(`${v}T00:00:00Z`).getTime()), "Pick a valid date");

const clockTime = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Pick a time");

const optionalClockTime = z
  .union([z.literal(""), clockTime])
  .optional()
  .transform((v) => (v ? v : undefined));

export const textOptionSchema = z.object({
  kind: z.literal("text"),
  title: z
    .string()
    .trim()
    .min(1, "Every option needs a name")
    .max(200)
    .refine(...allowedText(OPTION)),
  url: urlOrEmpty,
  imageUrl: urlOrEmpty,
  price: optionalText(40, OPTION),
});

export const dateOptionSchema = z.object({
  kind: z.literal("date"),
  date: isoDate,
  time: optionalClockTime,
  note: optionalText(120, OPTION),
});

export const timeOptionSchema = z.object({
  kind: z.literal("time"),
  time: clockTime,
  note: optionalText(120, OPTION),
});

/** Set when a place was picked from search or the map; both or neither. */
const latitude = z.number().min(-90).max(90).nullable().optional();
const longitude = z.number().min(-180).max(180).nullable().optional();
const bothCoordinates = (o: { lat?: number | null; lng?: number | null }) =>
  (o.lat == null) === (o.lng == null);
const COORDINATE_PAIR = { message: "A location needs both coordinates", path: ["lat"] };

export const placeOptionSchema = z
  .object({
    kind: z.literal("place"),
    title: z
      .string()
      .trim()
      .min(1, "Every place needs a name")
      .max(200)
      .refine(...allowedText(OPTION)),
    address: optionalText(300, OPTION),
    url: urlOrEmpty,
    lat: latitude,
    lng: longitude,
  })
  .refine(bothCoordinates, COORDINATE_PAIR);

export const imageOptionSchema = z.object({
  kind: z.literal("image"),
  imageUrl: httpUrl,
  /** Optional caption; the stored title falls back to "Image N". */
  title: optionalText(200, OPTION),
});

export const optionInputSchema = z.discriminatedUnion("kind", [
  textOptionSchema,
  dateOptionSchema,
  timeOptionSchema,
  placeOptionSchema,
  imageOptionSchema,
]);

export type OptionInput = z.infer<typeof optionInputSchema>;

/** One name on a poll that shows who voted. */
export const voterNameSchema = z
  .string()
  // One form per name, so a lookalike (other Unicode form, doubled spaces)
  // can't sit next to the real one; invisible characters are refused.
  .transform((v) => v.normalize("NFKC").replace(/\s+/g, " ").trim())
  .pipe(
    z
      .string()
      .min(1, "A name can't be empty")
      .max(60, "Names can be 60 characters at most")
      .regex(/^[^\p{Cc}\p{Cf}]*$/u, "Names can only use visible characters")
      .refine(...allowedText("A name")),
  );

/** What a poll is made of, apart from when it runs: shared by new polls
 * and by the templates they can be started from. */
const pollContentFields = {
  title: z
    .string()
    .trim()
    .min(1, "Give your poll a question")
    .max(200)
    .refine(...allowedText("Your poll question")),
  description: z
    .string()
    .trim()
    .max(1000)
    .refine(...allowedText("Your description"))
    .optional()
    .transform((v) => (v ? v : undefined)),
  pollType: pollTypeSchema,
  options: z
    .array(optionInputSchema)
    .min(2, "Add at least 2 options")
    .max(MAX_OPTIONS, `${MAX_OPTIONS} options max`),
  /** Multi polls only: how many options a voter may pick (omit = unlimited). */
  maxSelections: z.number().int().min(1).max(MAX_OPTIONS).nullable().default(null),
  /** Whether voters may opt in to the results email. */
  allowVoterEmails: z.boolean().default(false),
  /** Whether voters may propose extra options for the creator to review. */
  allowSuggestions: z.boolean().default(false),
  /** Everyone sees who voted what; voters pick a name from `voterNames`.
   * Null = not chosen yet: a new poll has to choose (see `votersChosen`),
   * while templates saved before this existed still open. */
  showVoters: z.boolean().nullable().default(null),
  /** The names voters pick from, when `showVoters` is on. */
  voterNames: z.array(voterNameSchema).max(MAX_NAMED_VOTERS, `${MAX_NAMED_VOTERS} names max`).default([]),
};

const votersChosen = (data: { showVoters: boolean | null }) => data.showVoters !== null;
const VOTERS_CHOSEN_ISSUE = {
  message: "Choose whether people see who voted what",
  path: ["showVoters"],
};
const votersListed = (data: { showVoters: boolean | null; voterNames: string[] }) =>
  !data.showVoters || data.voterNames.length > 0;
const VOTERS_LISTED_ISSUE = {
  message: "Add the names of the people who can vote",
  path: ["voterNames"],
};
const votersDistinct = (data: { voterNames: string[] }) =>
  new Set(data.voterNames.map((n) => n.toLowerCase())).size === data.voterNames.length;
const VOTERS_DISTINCT_ISSUE = {
  message: "Each name can only be on the list once",
  path: ["voterNames"],
};

const choiceLimitFits = (data: { maxSelections: number | null; pollType: string; options: unknown[] }) =>
  data.maxSelections === null ||
  (data.pollType === "multi" && data.maxSelections <= data.options.length);
const CHOICE_LIMIT_ISSUE = {
  message: "The choice limit can't exceed the number of options",
  path: ["maxSelections"],
};

/** Voters can't tell two "Sat 26 Sep" options apart. Templates skip this
 * check so one saved before it still opens; the poll it starts can't. */
const datesAreDistinct = (data: { options: { kind: string; date?: string; time?: string }[] }) =>
  duplicateDateIndexes(data.options).size === 0;
const DUPLICATE_DATE_ISSUE = {
  message: "The same date is in the poll twice. Add a time to tell them apart, or remove one.",
  path: ["options"],
};

/** A poll's password: a shared code, not an account password, so short is fine. */
export const pollPasswordSchema = z
  .string()
  .min(4, "Poll passwords need at least 4 characters")
  .max(100, "Poll passwords can be 100 characters at most");

/** An optional new password; blank means none (or, when editing, keep it). */
const newPollPassword = z
  .union([z.literal(""), pollPasswordSchema])
  .optional()
  .transform((v) => (v ? v : undefined));

export const unlockPollSchema = z.object({
  pollId: z.string().uuid(),
  password: z.string().min(1, "Enter the password").max(100),
});

export const unlockWithInviteSchema = z.object({
  pollId: z.string().uuid(),
  inviteToken: z.string().max(200),
});

export const createPollSchema = z.object({
  ...pollContentFields,
  /** Minutes until the poll closes; null keeps it open until closed manually. */
  expiresInMinutes: z
    .number()
    .int()
    .min(1, "Polls need to stay open for at least a minute")
    .max(MAX_EXPIRY_MINUTES, "Polls can stay open for at most 1 year")
    .nullable(),
  /** ISO timestamp; omit to open voting immediately. */
  startsAt: z
    .union([z.literal(""), z.iso.datetime({ offset: true })])
    .optional()
    .transform((v) => (v ? v : undefined)),
  /** Creator's address for a one-off "voting has closed" email. */
  reminderEmail: z
    .union([z.literal(""), z.string().trim().email("Enter a valid email address").max(254)])
    .optional()
    .transform((v) => (v ? v : undefined)),
  /** Voters need this to open the poll; omit for an open link. */
  password: newPollPassword,
})
  .refine((data) => !data.reminderEmail || data.expiresInMinutes !== null, {
    message: "A closing reminder needs a closing time",
    path: ["reminderEmail"],
  })
  .refine(choiceLimitFits, CHOICE_LIMIT_ISSUE)
  .refine(datesAreDistinct, DUPLICATE_DATE_ISSUE)
  .refine(votersChosen, VOTERS_CHOSEN_ISSUE)
  .refine(votersListed, VOTERS_LISTED_ISSUE)
  .refine(votersDistinct, VOTERS_DISTINCT_ISSUE)
  .refine(
    (data) => {
      if (!data.startsAt) return true;
      const t = new Date(data.startsAt).getTime();
      const now = Date.now();
      return t > now - 5 * 60 * 1000 && t < now + MAX_EXPIRY_MINUTES * 60 * 1000;
    },
    { message: "The opening time must be in the future and within a year", path: ["startsAt"] },
  );

export type CreatePollInput = z.infer<typeof createPollSchema>;

/**
 * An existing poll after editing. `optionIds` runs alongside `options`: the
 * id of the stored option each one was edited from, or null for a new one.
 * Stored options missing from it are removed. Opening times and reminders
 * aren't edited here.
 */
export const editPollSchema = z
  .object({
    pollId: z.string().uuid(),
    ...pollContentFields,
    optionIds: z.array(z.string().uuid().nullable()),
    /** ISO timestamp; null keeps the poll open until closed by hand. */
    closesAt: z.iso.datetime({ offset: true }).nullable(),
    /** Off removes the password; on with no `password` keeps the current one. */
    passwordProtected: z.boolean(),
    password: newPollPassword,
  })
  .refine(choiceLimitFits, CHOICE_LIMIT_ISSUE)
  .refine(datesAreDistinct, DUPLICATE_DATE_ISSUE)
  .refine(votersChosen, VOTERS_CHOSEN_ISSUE)
  .refine(votersListed, VOTERS_LISTED_ISSUE)
  .refine(votersDistinct, VOTERS_DISTINCT_ISSUE)
  .refine((data) => data.optionIds.length === data.options.length, {
    message: "Something was off with the options. Reload and try again.",
    path: ["optionIds"],
  })
  .refine(
    (data) => {
      const ids = data.optionIds.filter((id) => id !== null);
      return new Set(ids).size === ids.length;
    },
    { message: "Something was off with the options. Reload and try again.", path: ["optionIds"] },
  );

export type EditPollInput = z.infer<typeof editPollSchema>;

/**
 * A saved template: everything about a poll except when it runs (closing
 * and opening times) and who gets reminded. Stored as `poll_templates.payload`
 * and parsed again on the way back into the create form.
 */
export const pollTemplateSchema = z
  .object(pollContentFields)
  .refine(choiceLimitFits, CHOICE_LIMIT_ISSUE);

export type PollTemplateInput = z.infer<typeof pollTemplateSchema>;

export const templateNameSchema = z
  .string()
  .trim()
  .min(1, "Give the template a name")
  .max(100, "Template names can be 100 characters at most")
  .refine(...allowedText("The template name"));

export const saveTemplateSchema = z.object({
  name: templateNameSchema,
  template: pollTemplateSchema,
});

export const rankedVoteSchema = z.object({
  kind: z.literal("ranked"),
  // Each option once: a repeated or padded order would count one ballot
  // several times in the points and the runoff.
  order: z
    .array(z.string().uuid())
    .min(1)
    .max(MAX_OPTIONS)
    .refine((order) => new Set(order).size === order.length, "Rank each option once"),
});

export const scoreVoteSchema = z.object({
  kind: z.literal("score"),
  scores: z.record(z.string().uuid(), z.number().int().min(1).max(5)),
});

export const swipeVoteSchema = z.object({
  kind: z.literal("swipe"),
  likes: z.record(z.string().uuid(), z.boolean()),
});

export const multiVoteSchema = z.object({
  kind: z.literal("multi"),
  // Empty means "none of these work for me".
  selected: z.array(z.string().uuid()).max(MAX_OPTIONS),
});

export const availabilityVoteSchema = z.object({
  kind: z.literal("availability"),
  answers: z.record(z.string().uuid(), z.enum(["yes", "maybe", "no"])),
});

export const voteValueSchema = z.discriminatedUnion("kind", [
  rankedVoteSchema,
  scoreVoteSchema,
  swipeVoteSchema,
  multiVoteSchema,
  availabilityVoteSchema,
]);

export const submitVoteSchema = z.object({
  pollId: z.string().uuid(),
  value: voteValueSchema,
  /** Optional: email me the results when the poll closes. Empty string means
   * "no / unsubscribe". Only honoured when the poll allows voter emails. */
  reminderEmail: z
    .union([z.literal(""), z.string().trim().email().max(254)])
    .optional()
    .transform((v) => v ?? ""),
  /** From a personal invite link (src/lib/invites.ts): ticks the invite off. */
  inviteToken: z.string().max(200).optional(),
  /** On polls that show who voted: the name this voter picked. */
  voterId: z.string().uuid().optional(),
});

/**
 * What a voter may propose on someone else's poll: a name, and for place
 * polls the address and coordinates that come with picking one off the map.
 * Deliberately narrower than `optionInputSchema` — no links or image URLs,
 * so a proposal can never smuggle third-party content onto the poll.
 */
export const suggestedOptionSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("text"),
    title: z
      .string()
      .trim()
      .min(1, "Give your suggestion a name")
      .max(200)
      .refine(...allowedText(SUGGESTION)),
  }),
  z
    .object({
      kind: z.literal("place"),
      title: z
        .string()
        .trim()
        .min(1, "Give the place a name")
        .max(200)
        .refine(...allowedText(SUGGESTION)),
      address: optionalText(300, SUGGESTION),
      lat: latitude,
      lng: longitude,
    })
    .refine(bothCoordinates, COORDINATE_PAIR),
]);

export type SuggestedOptionInput = z.infer<typeof suggestedOptionSchema>;

export const suggestOptionSchema = z.object({
  pollId: z.string().uuid(),
  option: suggestedOptionSchema,
});

export const resolveSuggestionSchema = z.object({
  suggestionId: z.string().uuid(),
  /** True adds it to the poll, false turns it down; both are final. */
  approve: z.boolean(),
});

export const contactSchema = z.object({
  email: z.string().trim().email("Enter an email address so we can reply").max(254),
  message: z
    .string()
    .trim()
    .min(10, "Write a little more so we know how to help")
    .max(2000, "Keep it under 2000 characters"),
  /** Hidden from people; bots that fill in every field give themselves away. */
  website: z.string().optional(),
  turnstileToken: z.string().optional(),
});

/** Why a voter reports a poll; the labels live in the report dialog. */
export const REPORT_REASONS = ["images", "hateful", "spam", "other"] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];

export const reportPollSchema = z.object({
  pollId: z.string().uuid(),
  reason: z.enum(REPORT_REASONS),
  details: z.string().trim().max(1000, "Keep it under 1000 characters").optional(),
});
