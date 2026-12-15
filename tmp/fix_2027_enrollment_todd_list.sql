-- North Shore Day Camp 2027: reconcile Todd's CampMinder enrolled list (2026-12-15)
-- Run: npx supabase db query --remote qjbkvnzeejbqxbcbskdu --yes -f tmp/fix_2027_enrollment_todd_list.sql

-- 17 campers on CM enrolled list but wrongly inactive after 2026-12-15 sync
UPDATE children
SET status = 'active', updated_at = now()
WHERE company_id = '0d98861f-d956-4bfb-b273-851b3ae56d5c'
  AND season = '2027'
  AND name IN (
    'Bruer Bush', 'Callum Gleckler', 'Daniel Raichstain', 'David Porat', 'Ella Frankel',
    'Elon Porat', 'Emma Stathopoulos', 'Gemma Adams-Gilman', 'Gemma Gleckler', 'Hunter Frankel',
    'Itai Raichstain', 'Jack Stathopoulos', 'Kellan Trautmann', 'Liam Porat', 'Marni Fishkind',
    'Nicholas Stathopoulos', 'Parker Frankel'
  );

-- Test/group row (not a camper on Todd's list)
UPDATE children
SET status = 'inactive', updated_at = now()
WHERE company_id = '0d98861f-d956-4bfb-b273-851b3ae56d5c'
  AND season = '2027'
  AND name = 'Sage Group';