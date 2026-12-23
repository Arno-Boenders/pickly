CREATE TABLE "email_opt_outs" (
	"email_hash" text PRIMARY KEY NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "poll_invites" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"poll_id" uuid NOT NULL,
	"email" text NOT NULL,
	"invited_at" timestamp with time zone,
	"voted" boolean DEFAULT false NOT NULL,
	"nudge_count" integer DEFAULT 0 NOT NULL,
	"last_nudged_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "poll_invites_email_check" CHECK (char_length("poll_invites"."email") between 3 and 254)
);
--> statement-breakpoint
ALTER TABLE "polls" ADD COLUMN "auto_remind_invites" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "polls" ADD COLUMN "invites_auto_reminded_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "poll_invites" ADD CONSTRAINT "poll_invites_poll_id_polls_id_fk" FOREIGN KEY ("poll_id") REFERENCES "public"."polls"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "poll_invites_poll_id_email_key" ON "poll_invites" USING btree ("poll_id",lower("email"));