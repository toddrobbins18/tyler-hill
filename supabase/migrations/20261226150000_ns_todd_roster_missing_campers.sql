-- Todd roster alignment: re-activate Harris sisters and add four campers missing from Nest 2027.

UPDATE public.children
SET
  status = 'active',
  guardian_email = 'deskofharris@gmail.com',
  updated_at = now()
WHERE company_id = '0d98861f-d956-4bfb-b273-851b3ae56d5c'
  AND season = '2027'
  AND person_id IN ('12456765', '12456782')
  AND status = 'inactive';

INSERT INTO public.children (
  name,
  company_id,
  season,
  person_id,
  status,
  session,
  enrolled_weeks
)
SELECT v.name, v.company_id, v.season, v.person_id, 'active', v.session, v.enrolled_weeks
FROM (
  VALUES
    ('Gabriel Iskhakov', '0d98861f-d956-4bfb-b273-851b3ae56d5c'::uuid, '2027', '22276652', '1, 2, 3, 4, 5, 6, 7, 8', ARRAY[1,2,3,4,5,6,7,8]::int[]),
    ('Joshua Benmayor', '0d98861f-d956-4bfb-b273-851b3ae56d5c'::uuid, '2027', '22276653', '1, 2, 3, 4, 5, 6, 7, 8', ARRAY[1,2,3,4,5,6,7,8]::int[]),
    ('Mia Iskhakov', '0d98861f-d956-4bfb-b273-851b3ae56d5c'::uuid, '2027', '22276654', '1, 2, 3, 4, 5, 6, 7, 8', ARRAY[1,2,3,4,5,6,7,8]::int[]),
    ('Millie Douglas', '0d98861f-d956-4bfb-b273-851b3ae56d5c'::uuid, '2027', '22276655', '1, 2, 3, 4, 5, 6, 7, 8', ARRAY[1,2,3,4,5,6,7,8]::int[])
) AS v(name, company_id, season, person_id, session, enrolled_weeks)
WHERE NOT EXISTS (
  SELECT 1
  FROM public.children c
  WHERE c.company_id = v.company_id
    AND c.season = v.season
    AND c.person_id = v.person_id
);