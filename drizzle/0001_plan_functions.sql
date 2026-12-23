-- Plan rules, kept in the database as the safety net under the server
-- actions (which check the same things first, for readable errors).
--
-- On Supabase these triggers let the service role through. Here every write
-- comes from the one server connection, so they always apply, and the server
-- code has to stay within them. For deliberate manual fixes in psql, turn
-- them off for the session: SET session_replication_role = replica;

CREATE SCHEMA IF NOT EXISTS private;
--> statement-breakpoint

-- Keep in sync with isActiveSubscription in src/lib/plan.ts.
CREATE OR REPLACE FUNCTION private.is_pro_user(uid uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.subscriptions s
    WHERE s.user_id = uid
      AND s.status = 'active'
      AND (s.current_period_end IS NULL OR s.current_period_end > now())
  );
$$;
--> statement-breakpoint

-- Polls that haven't closed yet, scheduled ones included. Keep in sync with
-- countOpenPolls in src/lib/plan.ts.
CREATE OR REPLACE FUNCTION private.open_poll_count(uid uuid)
RETURNS bigint
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT count(*) FROM public.polls p
  WHERE p.owner_id = uid AND (p.expires_at IS NULL OR p.expires_at > now());
$$;
--> statement-breakpoint

CREATE OR REPLACE FUNCTION private.enforce_poll_plan()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF tg_op = 'UPDATE' THEN
    -- Pro follows the poll: it can't be upgraded or downgraded after the
    -- fact, and its opening time is fixed once set.
    new.is_pro := old.is_pro;
    new.max_voters := old.max_voters;
    new.starts_at := old.starts_at;

    -- A poll may be claimed (null -> owner) or orphaned (owner deleted),
    -- never handed from one owner to another.
    IF old.owner_id IS NOT NULL AND new.owner_id IS NOT NULL
      AND new.owner_id <> old.owner_id THEN
      RAISE EXCEPTION 'A poll can''t change owner'
        USING errcode = 'P0001', hint = 'owner_change';
    END IF;

    IF NOT new.is_pro AND new.allow_suggestions THEN
      RAISE EXCEPTION 'Voter suggestions are a Pro feature'
        USING errcode = 'P0001', hint = 'pro_required';
    END IF;

    -- Reopening a closed poll is held to the free cap on open polls.
    -- Keep in sync with FREE_POLL_LIMIT in src/lib/limits.ts.
    IF NOT new.is_pro
      AND new.owner_id IS NOT NULL
      AND old.expires_at IS NOT NULL AND old.expires_at <= now()
      AND (new.expires_at IS NULL OR new.expires_at > now())
      AND NOT private.is_pro_user(new.owner_id)
      AND private.open_poll_count(new.owner_id) >= 5 THEN
      RAISE EXCEPTION 'Free accounts can have 5 open polls'
        USING errcode = 'P0001', hint = 'poll_limit';
    END IF;
    RETURN new;
  END IF;

  new.is_pro := new.owner_id IS NOT NULL AND private.is_pro_user(new.owner_id);
  IF new.is_pro THEN
    RETURN new;
  END IF;

  new.max_voters := 20;
  IF new.starts_at IS NOT NULL OR new.allow_suggestions THEN
    RAISE EXCEPTION 'Scheduled opening and voter suggestions are Pro features'
      USING errcode = 'P0001', hint = 'pro_required';
  END IF;
  IF new.owner_id IS NOT NULL AND private.open_poll_count(new.owner_id) >= 5 THEN
    RAISE EXCEPTION 'Free accounts can have 5 open polls'
      USING errcode = 'P0001', hint = 'poll_limit';
  END IF;
  RETURN new;
END;
$$;
--> statement-breakpoint

CREATE TRIGGER polls_enforce_plan
  BEFORE INSERT OR UPDATE ON polls
  FOR EACH ROW EXECUTE FUNCTION private.enforce_poll_plan();
--> statement-breakpoint

-- Pictures (image options, or an image on a text option) need a Pro poll,
-- also when an option is edited.
CREATE OR REPLACE FUNCTION private.enforce_option_plan()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF (new.metadata ->> 'kind' = 'image' OR coalesce(new.metadata ->> 'imageUrl', '') <> '')
    AND NOT EXISTS (SELECT 1 FROM public.polls p WHERE p.id = new.poll_id AND p.is_pro) THEN
    RAISE EXCEPTION 'Image options are a Pro feature'
      USING errcode = 'P0001', hint = 'pro_required';
  END IF;
  RETURN new;
END;
$$;
--> statement-breakpoint

CREATE TRIGGER options_enforce_plan
  BEFORE INSERT OR UPDATE ON options
  FOR EACH ROW EXECUTE FUNCTION private.enforce_option_plan();
--> statement-breakpoint

-- Free accounts keep 3 templates, Pro unlimited. Keep in sync with
-- FREE_TEMPLATE_LIMIT in src/lib/limits.ts.
CREATE OR REPLACE FUNCTION private.enforce_template_plan()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF tg_op = 'UPDATE' THEN
    new.owner_id := old.owner_id;
    new.created_at := old.created_at;
    new.updated_at := now();
    RETURN new;
  END IF;

  IF NOT private.is_pro_user(new.owner_id)
    AND (SELECT count(*) FROM public.poll_templates t WHERE t.owner_id = new.owner_id) >= 3 THEN
    RAISE EXCEPTION 'Free accounts can have 3 templates'
      USING errcode = 'P0001', hint = 'template_limit';
  END IF;
  RETURN new;
END;
$$;
--> statement-breakpoint

CREATE TRIGGER poll_templates_enforce_plan
  BEFORE INSERT OR UPDATE ON poll_templates
  FOR EACH ROW EXECUTE FUNCTION private.enforce_template_plan();
