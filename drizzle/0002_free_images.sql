-- Pictures (image options, or an image on a text option) are free for every
-- poll now, signed in or not, so the option check from 0001 goes.
DROP TRIGGER IF EXISTS options_enforce_plan ON options;
--> statement-breakpoint
DROP FUNCTION IF EXISTS private.enforce_option_plan();
