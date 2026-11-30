BEGIN;

CREATE TABLE IF NOT EXISTS public.trendkit_queue_rooms (
  code text PRIMARY KEY CHECK (code ~ '^[0-9a-f]{20}$'),
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 64),
  owner_hash text NOT NULL UNIQUE,
  is_open boolean NOT NULL DEFAULT true,
  session_number integer NOT NULL DEFAULT 1,
  last_number integer NOT NULL DEFAULT 0,
  revision bigint NOT NULL DEFAULT 0,
  call_serial bigint NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS public.trendkit_queue_tickets (
  room_code text NOT NULL REFERENCES public.trendkit_queue_rooms(code) ON DELETE CASCADE,
  session_number integer NOT NULL,
  number integer NOT NULL CHECK (number > 0),
  visitor_hash text NOT NULL,
  join_request uuid NOT NULL,
  status text NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting', 'called', 'admitted', 'cancelled', 'skipped')),
  PRIMARY KEY (room_code, session_number, number),
  UNIQUE (room_code, join_request)
);

CREATE UNIQUE INDEX IF NOT EXISTS trendkit_queue_one_called
  ON public.trendkit_queue_tickets(room_code, session_number) WHERE status = 'called';
CREATE UNIQUE INDEX IF NOT EXISTS trendkit_queue_one_active_visitor
  ON public.trendkit_queue_tickets(room_code, session_number, visitor_hash) WHERE status IN ('waiting', 'called');
CREATE INDEX IF NOT EXISTS trendkit_queue_status_number
  ON public.trendkit_queue_tickets(room_code, session_number, status, number);
CREATE INDEX IF NOT EXISTS trendkit_queue_visitor_number
  ON public.trendkit_queue_tickets(room_code, session_number, visitor_hash, number DESC);

ALTER TABLE public.trendkit_queue_rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trendkit_queue_tickets ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.trendkit_queue_rooms, public.trendkit_queue_tickets FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.trendkit_queue_v1(
  operation text, room_code text, actor_hash text, room_name text, expected integer, join_id uuid, expected_session integer
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public
AS $$
DECLARE
  room public.trendkit_queue_rooms%ROWTYPE;
  visitor public.trendkit_queue_tickets%ROWTYPE;
  target integer;
  joining_duplicate boolean;
  waiting_count integer;
  currently_called integer;
  next_number integer;
  ahead integer;
  is_admin boolean;
BEGIN
  IF operation = 'create' THEN
    IF actor_hash IS NULL OR actor_hash !~ '^[0-9a-f]{64}$' OR room_name IS NULL OR char_length(room_name) NOT BETWEEN 1 AND 64 THEN
      RETURN jsonb_build_object('error', 'invalid');
    END IF;
    INSERT INTO public.trendkit_queue_rooms(code, name, owner_hash)
      VALUES (room_code, room_name, actor_hash)
      ON CONFLICT (owner_hash) DO NOTHING;
    SELECT * INTO room FROM public.trendkit_queue_rooms AS q WHERE q.owner_hash = actor_hash;
    RETURN jsonb_build_object('code', room.code, 'name', room.name);
  END IF;

  IF operation IN ('status', 'operator') THEN
    SELECT * INTO room FROM public.trendkit_queue_rooms AS q WHERE q.code = room_code FOR SHARE;
  ELSE
    SELECT * INTO room FROM public.trendkit_queue_rooms AS q WHERE q.code = room_code FOR UPDATE;
  END IF;
  IF NOT FOUND THEN RETURN jsonb_build_object('error', 'missing'); END IF;
  is_admin := COALESCE(actor_hash = room.owner_hash, false);
  IF operation IN ('operator', 'call', 'recall', 'admit', 'skip', 'close', 'open', 'restart') AND NOT is_admin THEN
    RETURN jsonb_build_object('error', 'forbidden');
  END IF;

  IF operation NOT IN ('status', 'operator') AND expected_session IS DISTINCT FROM room.session_number THEN
    RETURN jsonb_build_object('error', 'changed');
  END IF;

  IF operation IN ('join', 'cancel') AND (actor_hash IS NULL OR actor_hash !~ '^[0-9a-f]{64}$') THEN
    RETURN jsonb_build_object('error', 'invalid');
  END IF;

  IF operation = 'join' THEN
    IF join_id IS NULL THEN RETURN jsonb_build_object('error', 'invalid'); END IF;
    SELECT EXISTS (
      SELECT 1 FROM public.trendkit_queue_tickets AS t WHERE t.room_code = room.code AND t.join_request = join_id
    ) INTO joining_duplicate;
    IF NOT joining_duplicate AND NOT EXISTS (
      SELECT 1 FROM public.trendkit_queue_tickets AS t
      WHERE t.room_code = room.code AND t.session_number = room.session_number AND t.visitor_hash = actor_hash
        AND t.status IN ('waiting', 'called')
    ) THEN
      IF NOT room.is_open THEN RETURN jsonb_build_object('error', 'closed'); END IF;
      IF room.last_number >= 5000 OR (
        SELECT count(*) FROM public.trendkit_queue_tickets AS t WHERE t.room_code = room.code
          AND t.session_number = room.session_number AND t.status IN ('waiting', 'called')
      ) >= 200 THEN RETURN jsonb_build_object('error', 'full'); END IF;
      INSERT INTO public.trendkit_queue_tickets(room_code, session_number, number, visitor_hash, join_request)
        VALUES (room.code, room.session_number, room.last_number + 1, actor_hash, join_id);
      UPDATE public.trendkit_queue_rooms AS q SET last_number = last_number + 1, revision = revision + 1
        WHERE q.code = room.code RETURNING * INTO room;
    END IF;
  ELSIF operation = 'cancel' THEN
    UPDATE public.trendkit_queue_tickets AS t SET status = 'cancelled'
      WHERE t.room_code = room.code AND t.session_number = room.session_number AND t.visitor_hash = actor_hash
        AND t.number = expected AND t.status IN ('waiting', 'called');
    IF FOUND THEN
      UPDATE public.trendkit_queue_rooms AS q SET revision = revision + 1
        WHERE q.code = room.code RETURNING * INTO room;
    END IF;
  ELSIF operation = 'call' THEN
    IF EXISTS (
      SELECT 1 FROM public.trendkit_queue_tickets AS t WHERE t.room_code = room.code
        AND t.session_number = room.session_number AND t.status = 'called'
    ) THEN RETURN jsonb_build_object('error', 'changed'); END IF;
    SELECT min(t.number) INTO target FROM public.trendkit_queue_tickets AS t
      WHERE t.room_code = room.code AND t.session_number = room.session_number AND t.status = 'waiting';
    IF target IS NULL OR target IS DISTINCT FROM expected THEN RETURN jsonb_build_object('error', 'changed'); END IF;
    UPDATE public.trendkit_queue_tickets AS t SET status = 'called'
      WHERE t.room_code = room.code AND t.session_number = room.session_number AND t.number = target;
    UPDATE public.trendkit_queue_rooms AS q SET revision = revision + 1, call_serial = call_serial + 1
      WHERE q.code = room.code RETURNING * INTO room;
  ELSIF operation IN ('admit', 'skip', 'recall') THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.trendkit_queue_tickets AS t WHERE t.room_code = room.code
        AND t.session_number = room.session_number AND t.number = expected AND t.status = 'called'
    ) THEN RETURN jsonb_build_object('error', 'changed'); END IF;
    IF operation <> 'recall' THEN
      UPDATE public.trendkit_queue_tickets AS t SET status = CASE WHEN operation = 'admit' THEN 'admitted' ELSE 'skipped' END
        WHERE t.room_code = room.code AND t.session_number = room.session_number AND t.number = expected;
    END IF;
    UPDATE public.trendkit_queue_rooms AS q
      SET revision = revision + 1, call_serial = call_serial + CASE WHEN operation = 'recall' THEN 1 ELSE 0 END
      WHERE q.code = room.code RETURNING * INTO room;
  ELSIF operation IN ('open', 'close') THEN
    UPDATE public.trendkit_queue_rooms AS q SET is_open = (operation = 'open'), revision = revision + 1
      WHERE q.code = room.code AND is_open IS DISTINCT FROM (operation = 'open') RETURNING * INTO room;
    IF NOT FOUND THEN
      SELECT * INTO room FROM public.trendkit_queue_rooms AS q WHERE q.code = room_code;
    END IF;
  ELSIF operation = 'restart' THEN
    IF room.is_open OR room.session_number IS DISTINCT FROM expected OR EXISTS (
      SELECT 1 FROM public.trendkit_queue_tickets AS t WHERE t.room_code = room.code
        AND t.session_number = room.session_number AND t.status IN ('waiting', 'called')
    ) THEN RETURN jsonb_build_object('error', 'changed'); END IF;
    DELETE FROM public.trendkit_queue_tickets AS t WHERE t.room_code = room.code;
    UPDATE public.trendkit_queue_rooms AS q SET session_number = session_number + 1, last_number = 0,
      is_open = true, revision = revision + 1
      WHERE q.code = room.code RETURNING * INTO room;
  ELSIF operation NOT IN ('status', 'operator') THEN
    RETURN jsonb_build_object('error', 'invalid');
  END IF;

  SELECT * INTO visitor FROM public.trendkit_queue_tickets AS t WHERE t.room_code = room.code
    AND t.session_number = room.session_number AND t.visitor_hash = actor_hash ORDER BY t.number DESC LIMIT 1;
  SELECT count(*) FILTER (WHERE t.status = 'waiting'),
    min(t.number) FILTER (WHERE t.status = 'called'),
    min(t.number) FILTER (WHERE t.status = 'waiting'),
    count(*) FILTER (WHERE t.status IN ('waiting', 'called') AND t.number < visitor.number)
    INTO waiting_count, currently_called, next_number, ahead
    FROM public.trendkit_queue_tickets AS t
    WHERE t.room_code = room.code AND t.session_number = room.session_number AND t.status IN ('waiting', 'called');

  RETURN jsonb_build_object(
    'code', room.code, 'name', room.name, 'open', room.is_open, 'session', room.session_number,
    'revision', room.revision, 'callSerial', room.call_serial,
    'waiting', waiting_count, 'called', currently_called, 'next', CASE WHEN is_admin THEN next_number ELSE NULL END,
    'ticket', CASE WHEN visitor.number IS NULL THEN NULL ELSE
      jsonb_build_object('number', visitor.number, 'status', visitor.status, 'ahead', ahead) END
  );
END;
$$;

REVOKE ALL ON FUNCTION public.trendkit_queue_v1(text, text, text, text, integer, uuid, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.trendkit_queue_v1(text, text, text, text, integer, uuid, integer) TO service_role;
COMMIT;
