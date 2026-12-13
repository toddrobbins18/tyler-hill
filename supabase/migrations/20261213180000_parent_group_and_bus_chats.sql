-- Family portal chats follow camp assignments.
-- A camper's group plus a division leader checked for that group opens a private
-- chat and a shared group chat. A camper on a bus plus the counselor assigned to
-- that bus opens a shared bus chat.

ALTER TABLE public.messages
  ADD COLUMN IF NOT EXISTS audience_key text;

CREATE INDEX IF NOT EXISTS idx_messages_parent_audience_chat
  ON public.messages (company_id, thread_kind, audience_key)
  WHERE parent_message_id IS NULL
    AND thread_kind IN ('parent_group_chat', 'parent_bus_chat');

COMMENT ON COLUMN public.messages.audience_key IS
  'Normalized group name or bus key for parent_group_chat and parent_bus_chat.';

CREATE OR REPLACE FUNCTION public.normalize_portal_label(value text)
RETURNS text
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT lower(trim(regexp_replace(COALESCE(value, ''), '\s+', ' ', 'g')));
$$;

CREATE OR REPLACE FUNCTION public.normalize_portal_bus_key(value text)
RETURNS text
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE
    WHEN public.normalize_portal_label(value) ~ '^bus\s+[0-9]+$' THEN public.normalize_portal_label(value)
    WHEN public.normalize_portal_label(value) ~ '^[0-9]+$' THEN 'bus ' || public.normalize_portal_label(value)
    ELSE public.normalize_portal_label(value)
  END;
$$;

CREATE TABLE IF NOT EXISTS public.group_leader_permissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  group_name text NOT NULL,
  can_access boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS group_leader_permissions_user_group_key
  ON public.group_leader_permissions (user_id, company_id, public.normalize_portal_label(group_name));

ALTER TABLE public.group_leader_permissions ENABLE ROW LEVEL SECURITY;

COMMENT ON TABLE public.group_leader_permissions IS
  'Division leader checked on a day-camp group name. Chat resolution also accepts a division of the same name.';

CREATE OR REPLACE FUNCTION public.portal_permission_admin(_company_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    auth.uid() IS NOT NULL
    AND (
      public.is_super_admin(auth.uid())
      OR (
        public.has_role(auth.uid(), 'admin'::public.app_role)
        AND (
          public.get_user_company(auth.uid()) = _company_id
          OR public.get_user_company(auth.uid()) IS NULL
        )
      )
    );
$$;

CREATE OR REPLACE FUNCTION public.list_day_camp_group_names(_company_id uuid)
RETURNS TABLE (group_name text)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.portal_permission_admin(_company_id) THEN
    RAISE EXCEPTION 'Forbidden';
  END IF;

  RETURN QUERY
  SELECT MIN(trim(c.group_name)) AS group_name
  FROM public.children c
  WHERE c.company_id = _company_id
    AND public.normalize_portal_label(c.group_name) <> ''
    AND public.normalize_portal_label(c.group_name) <> 'unassigned'
    AND COALESCE(c.status, 'active') <> 'inactive'
  GROUP BY public.normalize_portal_label(c.group_name)
  ORDER BY 1;
END;
$$;

CREATE OR REPLACE FUNCTION public.list_group_leader_permissions(_company_id uuid)
RETURNS TABLE (user_id uuid, group_name text, can_access boolean)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.portal_permission_admin(_company_id) THEN
    RAISE EXCEPTION 'Forbidden';
  END IF;

  RETURN QUERY
  SELECT gl.user_id, gl.group_name, gl.can_access
  FROM public.group_leader_permissions gl
  WHERE gl.company_id = _company_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.set_group_leader_permission(
  _user_id uuid,
  _company_id uuid,
  _group_name text,
  _can_access boolean
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  label text := trim(COALESCE(_group_name, ''));
BEGIN
  IF NOT public.portal_permission_admin(_company_id) THEN
    RAISE EXCEPTION 'Forbidden';
  END IF;
  IF public.normalize_portal_label(label) = '' THEN
    RAISE EXCEPTION 'Choose a group';
  END IF;

  DELETE FROM public.group_leader_permissions gl
  WHERE gl.user_id = _user_id
    AND gl.company_id = _company_id
    AND public.normalize_portal_label(gl.group_name) = public.normalize_portal_label(label);

  INSERT INTO public.group_leader_permissions (user_id, company_id, group_name, can_access)
  VALUES (_user_id, _company_id, label, COALESCE(_can_access, false));
END;
$$;

CREATE OR REPLACE FUNCTION public.resolve_group_leader(_company_id uuid, _group_name text)
RETURNS TABLE (user_id uuid, display_name text)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  key text := public.normalize_portal_label(_group_name);
BEGIN
  IF _company_id IS NULL OR key = '' OR key = 'unassigned' THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT
    pr.id,
    COALESCE(NULLIF(trim(pr.full_name), ''), split_part(pr.email, '@', 1), 'Division leader')
  FROM public.group_leader_permissions gl
  JOIN public.user_roles ur
    ON ur.user_id = gl.user_id
   AND ur.company_id = _company_id
   AND ur.role = 'division_leader'
  JOIN public.profiles pr ON pr.id = gl.user_id
  WHERE gl.company_id = _company_id
    AND gl.can_access = true
    AND public.normalize_portal_label(gl.group_name) = key
  ORDER BY pr.full_name NULLS LAST
  LIMIT 1;
  IF FOUND THEN RETURN; END IF;

  RETURN QUERY
  SELECT
    pr.id,
    COALESCE(NULLIF(trim(pr.full_name), ''), split_part(pr.email, '@', 1), 'Division leader')
  FROM public.division_permissions dp
  JOIN public.divisions d ON d.id = dp.division_id AND d.company_id = _company_id
  JOIN public.user_roles ur
    ON ur.user_id = dp.user_id
   AND ur.company_id = _company_id
   AND ur.role = 'division_leader'
  JOIN public.profiles pr ON pr.id = dp.user_id
  WHERE dp.company_id = _company_id
    AND dp.can_access = true
    AND public.normalize_portal_label(d.name) = key
    AND NOT EXISTS (
      SELECT 1
      FROM public.group_leader_permissions blocked
      WHERE blocked.user_id = dp.user_id
        AND blocked.company_id = _company_id
        AND public.normalize_portal_label(blocked.group_name) = key
        AND blocked.can_access = false
    )
  ORDER BY pr.full_name NULLS LAST
  LIMIT 1;
  IF FOUND THEN RETURN; END IF;

  RETURN QUERY
  SELECT
    pr.id,
    COALESCE(NULLIF(trim(pr.full_name), ''), split_part(pr.email, '@', 1), 'Division leader')
  FROM public.profiles pr
  JOIN public.user_roles ur
    ON ur.user_id = pr.id
   AND ur.company_id = _company_id
   AND ur.role = 'division_leader'
  WHERE pr.company_id = _company_id
    AND EXISTS (
      SELECT 1
      FROM unnest(COALESCE(pr.assigned_groups, '{}'::text[])) AS assigned(name)
      WHERE public.normalize_portal_label(assigned.name) = key
    )
    AND NOT EXISTS (
      SELECT 1
      FROM public.group_leader_permissions blocked
      WHERE blocked.user_id = pr.id
        AND blocked.company_id = _company_id
        AND public.normalize_portal_label(blocked.group_name) = key
        AND blocked.can_access = false
    )
  ORDER BY pr.full_name NULLS LAST
  LIMIT 1;
END;
$$;

CREATE OR REPLACE FUNCTION public.resolve_division_leader_for_camper(_child_id uuid)
RETURNS TABLE (
  user_id uuid,
  display_name text,
  resolution_source text
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  cid uuid := _child_id;
  camp_id uuid;
  div_id uuid;
  leader_staff_id uuid;
  camper_group text;
BEGIN
  IF cid IS NULL OR NOT public.parent_owns_child(cid) THEN
    RETURN;
  END IF;

  SELECT c.company_id, c.division_id, c.leader_id, c.group_name
  INTO camp_id, div_id, leader_staff_id, camper_group
  FROM public.children c
  WHERE c.id = cid;

  IF leader_staff_id IS NOT NULL THEN
    RETURN QUERY
    SELECT
      p.id,
      COALESCE(NULLIF(trim(s.name), ''), NULLIF(trim(p.full_name), ''), split_part(p.email, '@', 1)),
      'camper_leader'::text
    FROM public.staff s
    LEFT JOIN public.profiles p
      ON lower(trim(coalesce(p.email, ''))) = lower(trim(coalesce(s.email, '')))
    WHERE s.id = leader_staff_id
      AND p.id IS NOT NULL
    LIMIT 1;
    IF FOUND THEN RETURN; END IF;
  END IF;

  IF public.normalize_portal_label(camper_group) <> '' THEN
    RETURN QUERY
    SELECT
      r.user_id,
      r.display_name,
      'group_permissions'::text
    FROM public.resolve_group_leader(camp_id, camper_group) r
    LIMIT 1;
    IF FOUND THEN RETURN; END IF;
  END IF;

  IF div_id IS NOT NULL THEN
    RETURN QUERY
    SELECT
      dp.user_id,
      COALESCE(NULLIF(trim(pr.full_name), ''), split_part(pr.email, '@', 1), 'Division leader'),
      'division_permissions'::text
    FROM public.division_permissions dp
    JOIN public.user_roles ur
      ON ur.user_id = dp.user_id
     AND ur.role = 'division_leader'
     AND ur.company_id = camp_id
    JOIN public.profiles pr ON pr.id = dp.user_id
    WHERE dp.division_id = div_id
      AND dp.can_access = true
    ORDER BY pr.full_name NULLS LAST
    LIMIT 1;
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.camp_bus_assignments(_company_id uuid)
RETURNS TABLE (
  season text,
  bus_key text,
  bus_label text,
  camper_name text,
  counselor_staff_id text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH boards AS (
    SELECT tb.season, tb.data
    FROM public.transport_boards tb
    WHERE tb.company_id = _company_id
      AND jsonb_typeof(tb.data) = 'object'
  ),
  routes AS (
    SELECT
      b.season,
      CASE
        WHEN NULLIF(trim(meta.route->>'bus'), '') ~ '^[0-9]+$' THEN 'Bus ' || trim(meta.route->>'bus')
        WHEN NULLIF(trim(meta.route->>'bus'), '') IS NOT NULL THEN trim(meta.route->>'bus')
        WHEN NULLIF(trim(meta.route->>'name'), '') IS NOT NULL THEN trim(meta.route->>'name')
        ELSE 'Route ' || stopmap.key
      END AS bus_label,
      NULLIF(trim(meta.route->'counselorPickup'->>'staffId'), '') AS counselor_staff_id,
      CASE
        WHEN jsonb_typeof(stopmap.value) = 'array' THEN stopmap.value
        ELSE '[]'::jsonb
      END AS stops
    FROM boards b
    CROSS JOIN LATERAL jsonb_each(
      CASE
        WHEN jsonb_typeof(b.data->'coreStops') = 'object' THEN b.data->'coreStops'
        ELSE '{}'::jsonb
      END
    ) AS stopmap(key, value)
    LEFT JOIN LATERAL (
      SELECT elem AS route
      FROM jsonb_array_elements(
        CASE
          WHEN jsonb_typeof(b.data->'routeMeta') = 'array' THEN b.data->'routeMeta'
          ELSE '[]'::jsonb
        END
      ) AS elem
      WHERE elem->>'id' = stopmap.key
      LIMIT 1
    ) meta ON true
  ),
  named AS (
    SELECT
      r.season,
      public.normalize_portal_bus_key(r.bus_label) AS bus_key,
      r.bus_label,
      r.counselor_staff_id,
      trim(person.camper_name) AS camper_name
    FROM routes r
    CROSS JOIN LATERAL jsonb_array_elements(r.stops) AS stop(value)
    CROSS JOIN LATERAL jsonb_array_elements_text(
      CASE
        WHEN jsonb_typeof(stop.value->'camperNames') = 'array'
         AND jsonb_array_length(stop.value->'camperNames') > 0
          THEN stop.value->'camperNames'
        WHEN NULLIF(trim(stop.value->>'name'), '') IS NULL THEN '[]'::jsonb
        ELSE jsonb_build_array(stop.value->>'name')
      END
    ) AS person(camper_name)
    WHERE NULLIF(trim(person.camper_name), '') IS NOT NULL
      AND lower(trim(person.camper_name)) <> 'camp'
  )
  SELECT season, bus_key, bus_label, camper_name, counselor_staff_id
  FROM named
  WHERE bus_key <> '';
$$;

CREATE OR REPLACE FUNCTION public.resolve_bus_counselor(_company_id uuid, _bus_label text)
RETURNS TABLE (user_id uuid, display_name text)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  key text := public.normalize_portal_bus_key(_bus_label);
BEGIN
  IF _company_id IS NULL OR key = '' THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT
    pr.id,
    COALESCE(NULLIF(trim(pr.full_name), ''), split_part(pr.email, '@', 1), 'Bus counselor')
  FROM public.profiles pr
  WHERE pr.company_id = _company_id
    AND public.normalize_portal_bus_key(pr.assigned_transport_bus) = key
  ORDER BY pr.full_name NULLS LAST
  LIMIT 1;
  IF FOUND THEN RETURN; END IF;

  RETURN QUERY
  SELECT
    pr.id,
    COALESCE(NULLIF(trim(pr.full_name), ''), split_part(pr.email, '@', 1), 'Bus counselor')
  FROM public.camp_bus_assignments(_company_id) a
  JOIN public.staff s ON s.id::text = a.counselor_staff_id
  JOIN public.profiles pr
    ON pr.company_id = _company_id
   AND lower(trim(coalesce(pr.email, ''))) = lower(trim(coalesce(s.email, '')))
  WHERE a.bus_key = key
    AND a.counselor_staff_id IS NOT NULL
  ORDER BY pr.full_name NULLS LAST
  LIMIT 1;
END;
$$;

CREATE OR REPLACE FUNCTION public.user_in_parent_audience_chat(
  _company_id uuid,
  _thread_kind text,
  _audience_key text
)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  uid uuid := auth.uid();
  key text := COALESCE(_audience_key, '');
BEGIN
  IF uid IS NULL OR _company_id IS NULL OR key = '' THEN
    RETURN false;
  END IF;

  IF _thread_kind = 'parent_group_chat' THEN
    RETURN EXISTS (
      SELECT 1
      FROM public.families f
      JOIN public.family_children fc ON fc.family_id = f.id
      JOIN public.children c ON c.id = fc.child_id
      WHERE f.user_id = uid
        AND f.company_id = _company_id
        AND c.company_id = _company_id
        AND COALESCE(c.status, 'active') <> 'inactive'
        AND public.normalize_portal_label(c.group_name) = key
    )
    OR EXISTS (
      SELECT 1
      FROM public.resolve_group_leader(_company_id, key) r
      WHERE r.user_id = uid
    );
  END IF;

  IF _thread_kind = 'parent_bus_chat' THEN
    RETURN EXISTS (
      SELECT 1
      FROM public.families f
      JOIN public.family_children fc ON fc.family_id = f.id
      JOIN public.children c ON c.id = fc.child_id
      JOIN public.camp_bus_assignments(_company_id) a
        ON a.season = c.season
       AND a.bus_key = key
       AND lower(trim(a.camper_name)) = lower(trim(c.name))
      WHERE f.user_id = uid
        AND f.company_id = _company_id
        AND c.company_id = _company_id
        AND COALESCE(c.status, 'active') <> 'inactive'
    )
    OR EXISTS (
      SELECT 1
      FROM public.resolve_bus_counselor(_company_id, key) r
      WHERE r.user_id = uid
    );
  END IF;

  RETURN false;
END;
$$;

CREATE OR REPLACE FUNCTION public.list_parent_portal_audience_chats(_company_id uuid, _kind text)
RETURNS TABLE (
  audience_label text,
  leader_user_id uuid,
  leader_name text,
  camper_names text,
  thread_root_id uuid,
  latest_preview text,
  latest_at timestamptz
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  uid uuid := auth.uid();
  fam_id uuid;
  thread_kind text;
BEGIN
  IF uid IS NULL THEN RETURN; END IF;
  IF _kind NOT IN ('group', 'bus') THEN RETURN; END IF;

  thread_kind := CASE WHEN _kind = 'bus' THEN 'parent_bus_chat' ELSE 'parent_group_chat' END;

  SELECT f.id INTO fam_id
  FROM public.families f
  WHERE f.user_id = uid AND f.company_id = _company_id
  LIMIT 1;
  IF fam_id IS NULL THEN RETURN; END IF;

  IF _kind = 'group' THEN
    RETURN QUERY
    WITH grouped AS (
      SELECT
        public.normalize_portal_label(c.group_name) AS audience_key,
        MIN(trim(c.group_name)) AS label,
        string_agg(DISTINCT c.name, ', ' ORDER BY c.name) AS campers
      FROM public.family_children fc
      JOIN public.children c ON c.id = fc.child_id
      WHERE fc.family_id = fam_id
        AND c.company_id = _company_id
        AND COALESCE(c.status, 'active') <> 'inactive'
        AND public.normalize_portal_label(c.group_name) <> ''
        AND public.normalize_portal_label(c.group_name) <> 'unassigned'
      GROUP BY public.normalize_portal_label(c.group_name)
    )
    SELECT
      g.label,
      leader.user_id,
      leader.display_name,
      g.campers,
      root.id,
      COALESCE(latest.content, root.content, '') ,
      COALESCE(latest.created_at, root.created_at)
    FROM grouped g
    JOIN LATERAL (
      SELECT r.user_id, r.display_name
      FROM public.resolve_group_leader(_company_id, g.label) r
      LIMIT 1
    ) leader ON leader.user_id IS NOT NULL
    LEFT JOIN LATERAL (
      SELECT m.id, m.content, m.created_at
      FROM public.messages m
      WHERE m.parent_message_id IS NULL
        AND m.thread_kind = 'parent_group_chat'
        AND m.company_id = _company_id
        AND m.audience_key = g.audience_key
      ORDER BY m.created_at ASC
      LIMIT 1
    ) root ON true
    LEFT JOIN LATERAL (
      SELECT m.content, m.created_at
      FROM public.messages m
      WHERE m.parent_message_id = root.id
      ORDER BY m.created_at DESC
      LIMIT 1
    ) latest ON root.id IS NOT NULL
    ORDER BY g.label;
    RETURN;
  END IF;

  RETURN QUERY
  WITH rides AS (
    SELECT
      a.bus_key AS audience_key,
      MIN(a.bus_label) AS label,
      string_agg(DISTINCT c.name, ', ' ORDER BY c.name) AS campers
    FROM public.family_children fc
    JOIN public.children c ON c.id = fc.child_id
    JOIN public.camp_bus_assignments(_company_id) a
      ON a.season = c.season
     AND lower(trim(a.camper_name)) = lower(trim(c.name))
    WHERE fc.family_id = fam_id
      AND c.company_id = _company_id
      AND COALESCE(c.status, 'active') <> 'inactive'
    GROUP BY a.bus_key
  )
  SELECT
    rides.label,
    leader.user_id,
    leader.display_name,
    rides.campers,
    root.id,
    COALESCE(latest.content, root.content, ''),
    COALESCE(latest.created_at, root.created_at)
  FROM rides
  JOIN LATERAL (
    SELECT r.user_id, r.display_name
    FROM public.resolve_bus_counselor(_company_id, rides.label) r
    LIMIT 1
  ) leader ON leader.user_id IS NOT NULL
  LEFT JOIN LATERAL (
    SELECT m.id, m.content, m.created_at
    FROM public.messages m
    WHERE m.parent_message_id IS NULL
      AND m.thread_kind = 'parent_bus_chat'
      AND m.company_id = _company_id
      AND m.audience_key = rides.audience_key
    ORDER BY m.created_at ASC
    LIMIT 1
  ) root ON true
  LEFT JOIN LATERAL (
    SELECT m.content, m.created_at
    FROM public.messages m
    WHERE m.parent_message_id = root.id
    ORDER BY m.created_at DESC
    LIMIT 1
  ) latest ON root.id IS NOT NULL
  ORDER BY rides.label;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_or_create_parent_audience_chat(
  _company_id uuid,
  _kind text,
  _label text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  parent_id uuid := auth.uid();
  kind text := lower(trim(COALESCE(_kind, '')));
  label text := trim(COALESCE(_label, ''));
  thread_kind text;
  key text;
  leader_id uuid;
  leader_name text;
  existing_id uuid;
BEGIN
  IF parent_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;
  IF kind NOT IN ('group', 'bus') THEN
    RAISE EXCEPTION 'Choose a group or a bus';
  END IF;
  IF label = '' THEN
    RAISE EXCEPTION 'Choose who to message';
  END IF;

  thread_kind := CASE WHEN kind = 'bus' THEN 'parent_bus_chat' ELSE 'parent_group_chat' END;
  key := CASE
    WHEN kind = 'bus' THEN public.normalize_portal_bus_key(label)
    ELSE public.normalize_portal_label(label)
  END;

  IF NOT public.user_in_parent_audience_chat(_company_id, thread_kind, key) THEN
    RAISE EXCEPTION 'This chat is not available for your family';
  END IF;

  IF kind = 'bus' THEN
    SELECT r.user_id, r.display_name INTO leader_id, leader_name
    FROM public.resolve_bus_counselor(_company_id, label) r
    LIMIT 1;
  ELSE
    SELECT r.user_id, r.display_name INTO leader_id, leader_name
    FROM public.resolve_group_leader(_company_id, label) r
    LIMIT 1;
  END IF;

  IF leader_id IS NULL THEN
    RAISE EXCEPTION 'No one is assigned to this chat yet';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtext(_company_id::text), hashtext(thread_kind || ':' || key));

  SELECT m.id INTO existing_id
  FROM public.messages m
  WHERE m.parent_message_id IS NULL
    AND m.company_id = _company_id
    AND m.thread_kind = thread_kind
    AND m.audience_key = key
  ORDER BY m.created_at ASC
  LIMIT 1;

  IF existing_id IS NOT NULL THEN
    UPDATE public.messages
    SET recipient_id = leader_id
    WHERE id = existing_id
      AND recipient_id IS DISTINCT FROM leader_id;
    RETURN existing_id;
  END IF;

  INSERT INTO public.messages (
    sender_id,
    recipient_id,
    subject,
    content,
    parent_message_id,
    notification_type,
    read,
    company_id,
    thread_kind,
    audience_key
  ) VALUES (
    parent_id,
    leader_id,
    CASE WHEN kind = 'bus' THEN 'Bus: ' ELSE 'Group: ' END || label,
    CASE WHEN kind = 'bus' THEN 'Bus chat for ' ELSE 'Group chat for ' END || label
      || COALESCE(' · ' || leader_name, ''),
    NULL,
    'message',
    true,
    _company_id,
    thread_kind,
    key
  )
  RETURNING id INTO existing_id;

  RETURN existing_id;
END;
$$;

DROP POLICY IF EXISTS "Read parent audience chats" ON public.messages;
CREATE POLICY "Read parent audience chats"
  ON public.messages
  FOR SELECT
  TO authenticated
  USING (
    thread_kind IN ('parent_group_chat', 'parent_bus_chat')
    AND audience_key IS NOT NULL
    AND company_id IS NOT NULL
    AND public.user_in_parent_audience_chat(company_id, thread_kind, audience_key)
  );

CREATE OR REPLACE FUNCTION public.list_staff_parent_portal_inbox(_company_id uuid)
RETURNS TABLE (
  thread_root_id uuid,
  child_id uuid,
  child_name text,
  family_id uuid,
  parent_user_id uuid,
  parent_display_name text,
  subject text,
  latest_preview text,
  latest_at timestamptz,
  unread_for_staff bigint
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  uid uuid := auth.uid();
BEGIN
  IF uid IS NULL THEN RETURN; END IF;

  RETURN QUERY
  WITH roots AS (
    SELECT m.*
    FROM public.messages m
    WHERE m.company_id = _company_id
      AND m.parent_message_id IS NULL
      AND m.thread_kind IN ('parent_division_leader', 'parent_group_chat', 'parent_bus_chat')
      AND (m.sender_id = uid OR m.recipient_id = uid)
  ),
  latest AS (
    SELECT DISTINCT ON (r.id)
      r.id AS root_id,
      COALESCE(reply.content, r.content) AS preview,
      COALESCE(reply.created_at, r.created_at) AS at
    FROM roots r
    LEFT JOIN public.messages reply ON reply.parent_message_id = r.id
    ORDER BY r.id, reply.created_at DESC NULLS LAST
  ),
  unread AS (
    SELECT reply.parent_message_id AS root_id, COUNT(*)::bigint AS cnt
    FROM public.messages reply
    JOIN roots r ON r.id = reply.parent_message_id
    WHERE reply.recipient_id = uid
      AND COALESCE(reply.read, false) = false
    GROUP BY reply.parent_message_id
  )
  SELECT
    r.id,
    r.child_id,
    c.name,
    r.family_id,
    CASE WHEN r.sender_id = uid THEN r.recipient_id ELSE r.sender_id END AS parent_user_id,
    CASE
      WHEN r.thread_kind IN ('parent_group_chat', 'parent_bus_chat') THEN COALESCE(NULLIF(trim(r.subject), ''), 'Camp chat')
      ELSE COALESCE(
        NULLIF(trim(p.full_name), ''),
        split_part(p.email, '@', 1),
        'Parent'
      )
    END AS parent_display_name,
    r.subject,
    l.preview,
    l.at,
    COALESCE(u.cnt, 0)
  FROM roots r
  LEFT JOIN public.children c ON c.id = r.child_id
  LEFT JOIN public.profiles p ON p.id = CASE WHEN r.sender_id = uid THEN r.recipient_id ELSE r.sender_id END
  LEFT JOIN latest l ON l.root_id = r.id
  LEFT JOIN unread u ON u.root_id = r.id
  ORDER BY l.at DESC NULLS LAST;
END;
$$;

REVOKE ALL ON FUNCTION public.normalize_portal_label(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.normalize_portal_bus_key(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.portal_permission_admin(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.camp_bus_assignments(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.resolve_group_leader(uuid, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.resolve_bus_counselor(uuid, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.user_in_parent_audience_chat(uuid, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.list_day_camp_group_names(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.list_group_leader_permissions(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.set_group_leader_permission(uuid, uuid, text, boolean) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.list_parent_portal_audience_chats(uuid, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_or_create_parent_audience_chat(uuid, text, text) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.user_in_parent_audience_chat(uuid, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.list_day_camp_group_names(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.list_group_leader_permissions(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.set_group_leader_permission(uuid, uuid, text, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.list_parent_portal_audience_chats(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_or_create_parent_audience_chat(uuid, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.resolve_division_leader_for_camper(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.list_staff_parent_portal_inbox(uuid) TO authenticated;

NOTIFY pgrst, 'reload schema';
