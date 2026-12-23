-- Scheduled opening and voter suggestions are free for everyone, like the
-- other features in src/lib/pro-features.ts. The server checks PRO_ONLY, so
-- moving one back to Pro is that flag; the database no longer holds this
-- line. The rest of the plan rules (voter cap, open-poll cap, fixed opening
-- time) stay as they were.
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
  IF new.owner_id IS NOT NULL AND private.open_poll_count(new.owner_id) >= 5 THEN
    RAISE EXCEPTION 'Free accounts can have 5 open polls'
      USING errcode = 'P0001', hint = 'poll_limit';
  END IF;
  RETURN new;
END;
$$;
