ALTER TABLE "polls" ADD COLUMN "locale" text DEFAULT 'en' NOT NULL;--> statement-breakpoint
ALTER TABLE "vote_reminders" ADD COLUMN "locale" text DEFAULT 'en' NOT NULL;--> statement-breakpoint
ALTER TABLE "polls" ADD CONSTRAINT "polls_locale_check" CHECK ("polls"."locale" in ('en', 'nl', 'fr'));--> statement-breakpoint
ALTER TABLE "vote_reminders" ADD CONSTRAINT "vote_reminders_locale_check" CHECK ("vote_reminders"."locale" in ('en', 'nl', 'fr'));