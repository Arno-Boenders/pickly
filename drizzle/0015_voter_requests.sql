CREATE TABLE "voter_requests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"poll_id" uuid NOT NULL,
	"name" text NOT NULL,
	"participant_hash" text NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"voter_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"resolved_at" timestamp with time zone,
	CONSTRAINT "voter_requests_name_check" CHECK (char_length("voter_requests"."name") between 1 and 60),
	CONSTRAINT "voter_requests_status_check" CHECK ("voter_requests"."status" in ('pending', 'approved', 'rejected'))
);
--> statement-breakpoint
ALTER TABLE "voter_requests" ADD CONSTRAINT "voter_requests_poll_id_polls_id_fk" FOREIGN KEY ("poll_id") REFERENCES "public"."polls"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "voter_requests" ADD CONSTRAINT "voter_requests_voter_id_poll_voters_id_fk" FOREIGN KEY ("voter_id") REFERENCES "public"."poll_voters"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "voter_requests_pending_key" ON "voter_requests" USING btree ("poll_id","participant_hash") WHERE "voter_requests"."status" = 'pending';--> statement-breakpoint
CREATE INDEX "voter_requests_poll_id_idx" ON "voter_requests" USING btree ("poll_id");