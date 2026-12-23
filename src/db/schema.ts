import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  customType,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  real,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import type {
  OptionMetadata,
  PollType,
  SubscriptionStatus,
  SuggestionStatus,
  VoteValue,
} from "@/lib/types";
import type { ReportReason } from "@/lib/schemas";

// One Postgres database, reached only from the server. There is no RLS: every
// read and write goes through server actions and route handlers, which check
// ownership themselves. The plan triggers in drizzle/0001_plan_functions.sql
// are the safety net that stays in the database.

const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();

/**
 * timestamptz as an ISO string ("2026-10-01T19:03:59.323Z"), the shape the
 * app has always used (Supabase returned these), so rows can go straight to
 * Client Components and through `new Date()`.
 */
const isoTimestamp = customType<{ data: string; driverData: string | Date }>({
  dataType: () => "timestamp with time zone",
  fromDriver: (value) => new Date(value).toISOString(),
  toDriver: (value) => value,
});
const isoCreatedAt = () => isoTimestamp("created_at").notNull().default(sql`now()`);

// --- Accounts (Better Auth) ------------------------------------------------
// Property names are the field names Better Auth expects; ids are UUIDs
// (`advanced.database.generateId: "uuid"`) so polls.owner_id stays a uuid.

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  createdAt: createdAt(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const sessions = pgTable(
  "sessions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    token: text("token").notNull().unique(),
    createdAt: createdAt(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
  },
  (t) => [index("sessions_user_id_idx").on(t.userId)],
);

export const accounts = pgTable(
  "accounts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at", { withTimezone: true }),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { withTimezone: true }),
    scope: text("scope"),
    password: text("password"),
    createdAt: createdAt(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull(),
  },
  (t) => [index("accounts_user_id_idx").on(t.userId)],
);

export const verifications = pgTable(
  "verifications",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: createdAt(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("verifications_identifier_idx").on(t.identifier)],
);

// A row makes an account Pro. Added by hand until payments write it.
// Keep the active check in sync with private.is_pro_user and src/lib/plan.ts.
export const subscriptions = pgTable(
  "subscriptions",
  {
    user_id: uuid("user_id")
      .primaryKey()
      .references(() => users.id, { onDelete: "cascade" }),
    status: text("status").$type<SubscriptionStatus>().notNull().default("active"),
    // Null = no end date (manual grants); otherwise Pro lapses after this.
    current_period_end: isoTimestamp("current_period_end"),
    created_at: isoCreatedAt(),
  },
  (t) => [check("subscriptions_status_check", sql`${t.status} in ('active', 'canceled')`)],
);

// --- Polls -------------------------------------------------------------------
// Field names match the columns (snake_case), as the app's types always have.

export const polls = pgTable(
  "polls",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    title: text("title").notNull(),
    description: text("description"),
    poll_type: text("poll_type").$type<PollType>().notNull(),
    is_pro: boolean("is_pro").notNull().default(false),
    max_voters: integer("max_voters").notNull().default(20),
    // Only meaningful for multi polls: null = pick as many as you like.
    max_selections: integer("max_selections"),
    // Null = voting is open from creation.
    starts_at: isoTimestamp("starts_at"),
    expires_at: isoTimestamp("expires_at"),
    // Null = anonymous poll.
    owner_id: uuid("owner_id").references(() => users.id, { onDelete: "set null" }),
    allow_voter_emails: boolean("allow_voter_emails").notNull().default(false),
    allow_suggestions: boolean("allow_suggestions").notNull().default(false),
    // Voters pick their name from poll_voters, and everyone sees who voted
    // what. Off = anonymous ballots.
    show_voters: boolean("show_voters").notNull().default(false),
    // One automatic reminder to invitees who haven't voted, shortly before
    // closing (src/lib/invites.ts); set once it has gone out.
    auto_remind_invites: boolean("auto_remind_invites").notNull().default(true),
    invites_auto_reminded_at: isoTimestamp("invites_auto_reminded_at"),
    // Voting closes by itself once every invitee has voted (src/lib/invites.ts).
    close_when_all_voted: boolean("close_when_all_voted").notNull().default(false),
    // Null = anyone with the link can open the poll. Otherwise a Better Auth
    // scrypt hash of the poll's password (src/lib/poll-password.ts).
    password_hash: text("password_hash"),
    // Polls made through the MCP server have no browser cookie or owner, so
    // whoever made them gets a manage key instead (src/lib/manage-key.ts).
    // Null = no key; only its SHA-256 is stored.
    manage_key_hash: text("manage_key_hash"),
    // The creator's language when they made it (src/lib/i18n): the emails
    // about the poll (closing results, invites) are written in it.
    locale: text("locale").notNull().default("en"),
    created_at: isoCreatedAt(),
  },
  (t) => [
    check("polls_title_check", sql`char_length(${t.title}) between 1 and 200`),
    check("polls_description_check", sql`char_length(${t.description}) <= 1000`),
    check("polls_poll_type_check", sql`${t.poll_type} in ('ranked', 'score', 'swipe', 'multi', 'availability')`),
    check("polls_max_voters_check", sql`${t.max_voters} > 0`),
    check("polls_locale_check", sql`${t.locale} in ('en', 'nl', 'fr')`),
    check("polls_max_selections_check", sql`${t.max_selections} is null or ${t.max_selections} >= 1`),
    check(
      "polls_starts_before_expires",
      sql`${t.starts_at} is null or ${t.expires_at} is null or ${t.starts_at} < ${t.expires_at}`,
    ),
    // Lets the reminder cron find polls that just closed.
    index("polls_expires_at_idx").on(t.expires_at).where(sql`${t.expires_at} is not null`),
    index("polls_owner_id_idx").on(t.owner_id).where(sql`${t.owner_id} is not null`),
  ],
);

export const options = pgTable(
  "options",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    poll_id: uuid("poll_id")
      .notNull()
      .references(() => polls.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    metadata: jsonb("metadata").$type<OptionMetadata>().notNull().default({}),
    position: integer("position").notNull().default(0),
    created_at: isoCreatedAt(),
  },
  (t) => [
    check("options_title_check", sql`char_length(${t.title}) between 1 and 200`),
    index("options_poll_id_idx").on(t.poll_id),
  ],
);

// participant_hash is an opaque hash of the voter cookie, or of the user id
// for signed-in voters (src/lib/identity.ts). One ballot per poll per voter.
export const votes = pgTable(
  "votes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    poll_id: uuid("poll_id")
      .notNull()
      .references(() => polls.id, { onDelete: "cascade" }),
    participant_hash: text("participant_hash").notNull(),
    // Which name from poll_voters cast it, on polls that show voters. Unique,
    // so a name can only hold one ballot. Removing the name removes its vote.
    voter_id: uuid("voter_id").references(() => pollVoters.id, { onDelete: "cascade" }),
    value: jsonb("value").$type<VoteValue>().notNull(),
    created_at: isoCreatedAt(),
    updated_at: isoTimestamp("updated_at").notNull().default(sql`now()`),
  },
  (t) => [
    uniqueIndex("votes_poll_id_participant_hash_key").on(t.poll_id, t.participant_hash),
    uniqueIndex("votes_voter_id_key").on(t.voter_id).where(sql`${t.voter_id} is not null`),
    index("votes_poll_id_idx").on(t.poll_id),
    index("votes_participant_hash_idx").on(t.participant_hash),
  ],
);

// The creator's one "voting has closed" email. Deleted once sent.
export const pollReminders = pgTable(
  "poll_reminders",
  {
    poll_id: uuid("poll_id")
      .primaryKey()
      .references(() => polls.id, { onDelete: "cascade" }),
    email: text("email").notNull(),
    created_at: isoCreatedAt(),
    // A failed send is left alone for an hour before the next try.
    last_attempt_at: isoTimestamp("last_attempt_at"),
    // Set once the address's owner clicked the confirmation link (or it's the
    // signed-in creator's own account address). Only confirmed rows are mailed.
    confirmed_at: isoTimestamp("confirmed_at"),
  },
  (t) => [check("poll_reminders_email_check", sql`char_length(${t.email}) between 3 and 254`)],
);

// Voters who asked for the results email (when the poll allows it).
export const voteReminders = pgTable(
  "vote_reminders",
  {
    poll_id: uuid("poll_id")
      .notNull()
      .references(() => polls.id, { onDelete: "cascade" }),
    participant_hash: text("participant_hash").notNull(),
    email: text("email").notNull(),
    // The voter's language when they asked: their results email is in it.
    locale: text("locale").notNull().default("en"),
    created_at: isoCreatedAt(),
    last_attempt_at: isoTimestamp("last_attempt_at"),
    confirmed_at: isoTimestamp("confirmed_at"),
  },
  (t) => [
    primaryKey({ columns: [t.poll_id, t.participant_hash] }),
    check("vote_reminders_email_check", sql`char_length(${t.email}) between 3 and 254`),
    check("vote_reminders_locale_check", sql`${t.locale} in ('en', 'nl', 'fr')`),
    index("vote_reminders_poll_id_idx").on(t.poll_id),
  ],
);

// People a poll's creator invited by email (src/lib/invites.ts).
// Each gets a personal voting link, signed from the row's id, so voting
// through it can tick them off without tying the invite to a ballot.
// Deleted once the poll closes.
export const pollInvites = pgTable(
  "poll_invites",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    poll_id: uuid("poll_id")
      .notNull()
      .references(() => polls.id, { onDelete: "cascade" }),
    email: text("email").notNull(),
    // Null until the invite email went out.
    invited_at: isoTimestamp("invited_at"),
    // A flag, not a time, so it can't be lined up with a ballot's timestamps.
    voted: boolean("voted").notNull().default(false),
    nudge_count: integer("nudge_count").notNull().default(0),
    last_nudged_at: isoTimestamp("last_nudged_at"),
    // On a poll that shows who voted: the name this invite is for. Only this
    // invite's link can vote under it.
    voter_id: uuid("voter_id").references(() => pollVoters.id, { onDelete: "set null" }),
    created_at: isoCreatedAt(),
  },
  (t) => [
    check("poll_invites_email_check", sql`char_length(${t.email}) between 3 and 254`),
    uniqueIndex("poll_invites_poll_id_email_key").on(t.poll_id, sql`lower(${t.email})`),
    uniqueIndex("poll_invites_voter_id_key").on(t.voter_id).where(sql`${t.voter_id} is not null`),
  ],
);

// Addresses that asked never to get poll invites or reminders again, kept
// only as a keyed hash (emailOptOutHash) so the list holds no addresses.
export const emailOptOuts = pgTable("email_opt_outs", {
  email_hash: text("email_hash").primaryKey(),
  created_at: isoCreatedAt(),
});

// Addresses whose owner confirmed once that they want poll results
// (src/lib/results-email.ts), so later polls needn't ask again. Keyed hashes,
// like email_opt_outs: the list can't be read back as addresses.
export const confirmedEmails = pgTable("confirmed_emails", {
  email_hash: text("email_hash").primaryKey(),
  created_at: isoCreatedAt(),
});

// Options voters propose; the creator approves (copied into `options`) or not.
export const optionSuggestions = pgTable(
  "option_suggestions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    poll_id: uuid("poll_id")
      .notNull()
      .references(() => polls.id, { onDelete: "cascade" }),
    participant_hash: text("participant_hash").notNull(),
    title: text("title").notNull(),
    metadata: jsonb("metadata").$type<OptionMetadata>().notNull().default({}),
    status: text("status").$type<SuggestionStatus>().notNull().default("pending"),
    created_at: isoCreatedAt(),
    // When the creator approved or rejected it; null while pending.
    resolved_at: isoTimestamp("resolved_at"),
  },
  (t) => [
    check("option_suggestions_title_check", sql`char_length(${t.title}) between 1 and 200`),
    check("option_suggestions_status_check", sql`${t.status} in ('pending', 'approved', 'rejected')`),
    index("option_suggestions_poll_id_status_idx").on(t.poll_id, t.status),
  ],
);

// Polls a signed-in user voted in, for "My polls". Votes themselves carry no
// user column.
export const pollParticipations = pgTable(
  "poll_participations",
  {
    user_id: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    poll_id: uuid("poll_id")
      .notNull()
      .references(() => polls.id, { onDelete: "cascade" }),
    created_at: isoCreatedAt(),
  },
  (t) => [
    primaryKey({ columns: [t.user_id, t.poll_id] }),
    index("poll_participations_poll_id_idx").on(t.poll_id),
  ],
);

// Private templates. `payload` is validated by pollTemplateSchema on the way
// in and out (it may come from an older schema); it holds no closing times
// or reminder addresses.
export const pollTemplates = pgTable(
  "poll_templates",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    owner_id: uuid("owner_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    payload: jsonb("payload").$type<unknown>().notNull(),
    created_at: isoCreatedAt(),
    updated_at: isoTimestamp("updated_at").notNull().default(sql`now()`),
  },
  (t) => [
    check("poll_templates_name_check", sql`char_length(${t.name}) between 1 and 100`),
    check("poll_templates_payload_check", sql`pg_column_size(${t.payload}) <= 65536`),
    index("poll_templates_owner_id_idx").on(t.owner_id, t.created_at.desc()),
  ],
);

// A voter's report that a poll breaks the rules (bad pictures, hate, spam).
// One per browser (or account) per poll; each new one is emailed to
// REPORTS_EMAIL.
export const pollReports = pgTable(
  "poll_reports",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    poll_id: uuid("poll_id")
      .notNull()
      .references(() => polls.id, { onDelete: "cascade" }),
    participant_hash: text("participant_hash").notNull(),
    reason: text("reason").$type<ReportReason>().notNull(),
    details: text("details"),
    created_at: isoCreatedAt(),
  },
  (t) => [
    check("poll_reports_reason_check", sql`${t.reason} in ('images', 'hateful', 'spam', 'other')`),
    check("poll_reports_details_check", sql`char_length(${t.details}) <= 1000`),
    uniqueIndex("poll_reports_poll_id_participant_hash_idx").on(t.poll_id, t.participant_hash),
  ],
);

// --- Analytics ---------------------------------------------------------------
// First-party, cookieless usage counts (src/lib/analytics.ts): page views,
// clicks and a few server-side events like a poll being created. `visitor` is
// a hash of the connection that changes every day, so it can count unique
// visitors per day and nothing more. `user_id` is set only when someone is
// signed in, and cleared when they delete their account. Rows older than
// ANALYTICS_RETENTION_DAYS are deleted by the daily cron.
export const analyticsEvents = pgTable(
  "analytics_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    // "pageview", "click", "poll_created", "vote_cast", ...
    name: text("name").notNull(),
    // The page it happened on, with ids replaced ("/p/:id").
    path: text("path"),
    // Event details: a click's target, a poll's type and template, ...
    props: jsonb("props").$type<Record<string, string | number | boolean>>().notNull().default({}),
    // The other site that linked here, host only; null for direct visits.
    referrer: text("referrer"),
    device: text("device").$type<"mobile" | "tablet" | "desktop">(),
    country: text("country"),
    visitor: text("visitor"),
    // The signed-in account, if any.
    user_id: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    created_at: isoCreatedAt(),
  },
  (t) => [
    check("analytics_events_name_check", sql`char_length(${t.name}) between 1 and 40`),
    check("analytics_events_props_check", sql`pg_column_size(${t.props}) <= 2048`),
    index("analytics_events_created_at_idx").on(t.created_at),
    index("analytics_events_name_created_at_idx").on(t.name, t.created_at),
    index("analytics_events_user_id_idx").on(t.user_id),
  ],
);

// Places from Overture Maps (restaurants, bars, gyms, venues, ...), which has
// many that OpenStreetMap lacks. Filled per country by
// scripts/load-places.py, not by the app; place search and the map picker
// read it before falling back to OpenStreetMap. Needs the pg_trgm extension.
export const places = pgTable(
  "places",
  {
    // Overture's id, stable across releases.
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    // Overture's category, e.g. "restaurant", "gym".
    category: text("category"),
    // Which map picker chip lists it: "restaurant", "bar", "cafe", "sport", "activity".
    chip: text("chip"),
    street: text("street"),
    postcode: text("postcode"),
    city: text("city"),
    // ISO code, e.g. "BE"; a reload replaces a whole country.
    country: text("country").notNull(),
    lat: doublePrecision("lat").notNull(),
    lng: doublePrecision("lng").notNull(),
    confidence: real("confidence").notNull(),
    // Name, street and city, lowercased without accents, for search.
    search: text("search").notNull(),
  },
  (t) => [
    index("places_search_idx").using("gin", t.search.op("gin_trgm_ops")),
    index("places_lat_lng_idx").on(t.lat, t.lng),
  ],
);

// Which features are Pro-only, switched on /stats without a deploy. A
// feature with no row uses its default in src/lib/pro-features.ts.
export const planFeatures = pgTable("plan_features", {
  feature: text("feature").primaryKey(),
  pro_only: boolean("pro_only").notNull(),
  updated_at: isoTimestamp("updated_at").notNull().default(sql`now()`),
});

// The names a creator lists on a poll that shows who voted. A voter picks
// one; a vote with that voter_id locks it for everyone else.
export const pollVoters = pgTable(
  "poll_voters",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    poll_id: uuid("poll_id")
      .notNull()
      .references(() => polls.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    position: integer("position").notNull(),
    created_at: isoCreatedAt(),
  },
  (t) => [
    check("poll_voters_name_check", sql`char_length(${t.name}) between 1 and 60`),
    uniqueIndex("poll_voters_poll_id_name_key").on(t.poll_id, sql`lower(${t.name})`),
    index("poll_voters_poll_id_idx").on(t.poll_id),
  ],
);

// Someone not on a named poll's list asking to be added. Waits for the
// creator, like a suggested option; approving adds the name to poll_voters.
export const voterRequests = pgTable(
  "voter_requests",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    poll_id: uuid("poll_id")
      .notNull()
      .references(() => polls.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    // The browser that asked, so it gets its name picked once approved.
    participant_hash: text("participant_hash").notNull(),
    status: text("status").$type<"pending" | "approved" | "rejected">().notNull().default("pending"),
    // Set on approval: the name it became.
    voter_id: uuid("voter_id").references(() => pollVoters.id, { onDelete: "set null" }),
    created_at: isoCreatedAt(),
    resolved_at: isoTimestamp("resolved_at"),
  },
  (t) => [
    check("voter_requests_name_check", sql`char_length(${t.name}) between 1 and 60`),
    check("voter_requests_status_check", sql`${t.status} in ('pending', 'approved', 'rejected')`),
    // One open request per browser per poll.
    uniqueIndex("voter_requests_pending_key")
      .on(t.poll_id, t.participant_hash)
      .where(sql`${t.status} = 'pending'`),
    index("voter_requests_poll_id_idx").on(t.poll_id),
  ],
);
