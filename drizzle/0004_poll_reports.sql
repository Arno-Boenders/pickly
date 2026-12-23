-- Idempotent: this table first shipped as a stranded 0003 (PR #39) that may
-- have been run by hand on production, so every step tolerates it existing.
CREATE TABLE IF NOT EXISTS "poll_reports" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"poll_id" uuid NOT NULL,
	"participant_hash" text NOT NULL,
	"reason" text NOT NULL,
	"details" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "poll_reports_reason_check" CHECK ("poll_reports"."reason" in ('images', 'hateful', 'spam', 'other')),
	CONSTRAINT "poll_reports_details_check" CHECK (char_length("poll_reports"."details") <= 1000)
);
--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "poll_reports" ADD CONSTRAINT "poll_reports_poll_id_polls_id_fk" FOREIGN KEY ("poll_id") REFERENCES "public"."polls"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "poll_reports_poll_id_participant_hash_idx" ON "poll_reports" USING btree ("poll_id","participant_hash");
