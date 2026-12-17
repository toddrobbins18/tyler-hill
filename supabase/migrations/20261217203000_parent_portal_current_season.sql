-- Parent portal: current-season camper (not last year's group), swim lessons on that row,
-- camp lookup from the guardian email, and the group-leader column the chat function reads.

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS group_attendance_only boolean NOT NULL DEFAULT false;

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS assigned_groups text[] NOT NULL DEFAULT '{}';

CREATE OR REPLACE FUNCTION public.link_family_children_by_guardian_email(_family_id uuid)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _company_id uuid;
  _email text;
  _linked int := 0;
  _more int := 0;
  _season int := 0;
  _removed int := 0;
BEGIN
  SELECT f.company_id, lower(trim(f.email))
  INTO _company_id, _email
  FROM public.families f
  WHERE f.id = _family_id;

  IF _company_id IS NULL THEN
    RETURN 0;
  END IF;

  IF _email IS NOT NULL AND _email <> '' THEN
    WITH inserted AS (
      INSERT INTO public.family_children (company_id, family_id, child_id)
      SELECT DISTINCT c.company_id, _family_id, c.id
      FROM public.children c
      WHERE c.company_id = _company_id
        AND coalesce(c.status, 'active') <> 'inactive'
        AND lower(trim(c.guardian_email)) = _email
      ON CONFLICT (family_id, child_id) DO NOTHING
      RETURNING 1
    )
    SELECT count(*)::int INTO _linked FROM inserted;
  END IF;

  -- Siblings: same P1 name + phone as a child already linked to this family.
  WITH linked_guardians AS (
    SELECT DISTINCT
      lower(trim(c.guardian_name)) AS gname,
      regexp_replace(coalesce(c.guardian_phone, ''), '[^0-9]', '', 'g') AS gphone
    FROM public.family_children fc
    JOIN public.children c ON c.id = fc.child_id
    WHERE fc.family_id = _family_id
      AND trim(coalesce(c.guardian_name, '')) <> ''
      AND trim(coalesce(c.guardian_phone, '')) <> ''
  ),
  inserted AS (
    INSERT INTO public.family_children (company_id, family_id, child_id)
    SELECT DISTINCT c.company_id, _family_id, c.id
    FROM public.children c
    JOIN linked_guardians lg
      ON lower(trim(c.guardian_name)) = lg.gname
     AND regexp_replace(coalesce(c.guardian_phone, ''), '[^0-9]', '', 'g') = lg.gphone
    WHERE c.company_id = _company_id
      AND coalesce(c.status, 'active') <> 'inactive'
      AND NOT EXISTS (
        SELECT 1
        FROM public.family_children fc2
        WHERE fc2.family_id = _family_id
          AND fc2.child_id = c.id
      )
    ON CONFLICT (family_id, child_id) DO NOTHING
    RETURNING 1
  )
  SELECT count(*)::int INTO _more FROM inserted;

  -- Same camper in a later season often has no guardian email yet (Bruer 2027).
  -- Link that current row so the portal shows this summer, including swim lessons.
  WITH inserted AS (
    INSERT INTO public.family_children (company_id, family_id, child_id)
    SELECT DISTINCT newer.company_id, _family_id, newer.id
    FROM public.children newer
    JOIN public.children older
      ON older.company_id = newer.company_id
     AND older.person_id IS NOT NULL
     AND older.person_id = newer.person_id
     AND older.season < newer.season
    JOIN public.family_children fc ON fc.child_id = older.id AND fc.family_id = _family_id
    WHERE newer.company_id = _company_id
      AND coalesce(newer.status, 'active') <> 'inactive'
      AND newer.season = (
        SELECT max(c3.season)
        FROM public.children c3
        WHERE c3.company_id = newer.company_id
          AND c3.person_id = newer.person_id
          AND coalesce(c3.status, 'active') <> 'inactive'
      )
    ON CONFLICT (family_id, child_id) DO NOTHING
    RETURNING 1
  )
  SELECT count(*)::int INTO _season FROM inserted;

  -- Drop the older season link so last year's group is not the camper parents see.
  WITH removed AS (
    DELETE FROM public.family_children fc
    USING public.children oldc
    WHERE fc.family_id = _family_id
      AND fc.child_id = oldc.id
      AND oldc.person_id IS NOT NULL
      AND EXISTS (
        SELECT 1
        FROM public.children newc
        JOIN public.family_children fc2
          ON fc2.child_id = newc.id
         AND fc2.family_id = _family_id
        WHERE newc.person_id = oldc.person_id
          AND newc.company_id = oldc.company_id
          AND newc.season > oldc.season
          AND coalesce(newc.status, 'active') <> 'inactive'
      )
    RETURNING 1
  )
  SELECT count(*)::int INTO _removed FROM removed;

  RETURN _linked + _more + _season;
END;
$$;

CREATE OR REPLACE FUNCTION public.parent_camp_for_my_email()
RETURNS TABLE (
  company_id uuid,
  slug text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT c.company_id, co.slug
  FROM public.children c
  JOIN public.companies co ON co.id = c.company_id
  WHERE auth.uid() IS NOT NULL
    AND coalesce(c.status, 'active') <> 'inactive'
    AND lower(trim(c.guardian_email)) = lower(trim(auth.jwt() ->> 'email'))
  ORDER BY c.season DESC NULLS LAST
  LIMIT 1;
$$;

-- Sign-in screen: the email they type decides the camp. No camp dropdown.
CREATE OR REPLACE FUNCTION public.lookup_parent_camp_by_email(_email text)
RETURNS TABLE (
  company_id uuid,
  slug text,
  name text,
  theme_color text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT co.id, co.slug, co.name, co.theme_color
  FROM public.children c
  JOIN public.companies co ON co.id = c.company_id
  WHERE coalesce(c.status, 'active') <> 'inactive'
    AND _email IS NOT NULL
    AND length(trim(_email)) > 3
    AND position('@' in _email) > 1
    AND lower(trim(c.guardian_email)) = lower(trim(_email))
  ORDER BY c.season DESC NULLS LAST
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.lookup_parent_camp_by_email(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.lookup_parent_camp_by_email(text) TO anon, authenticated;
