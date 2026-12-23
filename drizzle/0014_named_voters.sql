CREATE TABLE "poll_voters" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"poll_id" uuid NOT NULL,
	"name" text NOT NULL,
	"position" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "poll_voters_name_check" CHECK (char_length("poll_voters"."name") between 1 and 60)
);
--> statement-breakpoint
ALTER TABLE "polls" ADD COLUMN "show_voters" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "votes" ADD COLUMN "voter_id" uuid;--> statement-breakpoint
ALTER TABLE "poll_voters" ADD CONSTRAINT "poll_voters_poll_id_polls_id_fk" FOREIGN KEY ("poll_id") REFERENCES "public"."polls"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "poll_voters_poll_id_name_key" ON "poll_voters" USING btree ("poll_id",lower("name"));--> statement-breakpoint
CREATE INDEX "poll_voters_poll_id_idx" ON "poll_voters" USING btree ("poll_id");--> statement-breakpoint
ALTER TABLE "votes" ADD CONSTRAINT "votes_voter_id_poll_voters_id_fk" FOREIGN KEY ("voter_id") REFERENCES "public"."poll_voters"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "votes_voter_id_key" ON "votes" USING btree ("voter_id") WHERE "votes"."voter_id" is not null;