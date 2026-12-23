ALTER TABLE "poll_reminders" ADD COLUMN "confirmed_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "vote_reminders" ADD COLUMN "confirmed_at" timestamp with time zone;--> statement-breakpoint
-- Of the addresses saved before confirmation existed, only a signed-in
-- creator's own verified account address counts as confirmed; any other
-- was typed in by someone unproven and stays unconfirmed (so unmailed).
UPDATE "poll_reminders" r SET "confirmed_at" = r."created_at"
  FROM "polls" p JOIN "users" u ON u."id" = p."owner_id"
  WHERE p."id" = r."poll_id" AND u."email_verified" AND lower(u."email") = lower(r."email");
