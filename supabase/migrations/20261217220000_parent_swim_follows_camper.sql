-- A swim lesson booked on any season row of a linked camper is visible to that parent.

DROP POLICY IF EXISTS "Parents view family swim lessons" ON public.swim_lessons;
CREATE POLICY "Parents view family swim lessons" ON public.swim_lessons
  FOR SELECT TO authenticated
  USING (
    camper_id IN (
      SELECT fc.child_id
      FROM public.family_children fc
      JOIN public.families f ON f.id = fc.family_id
      WHERE f.user_id = auth.uid()
    )
    OR camper_id IN (
      SELECT sib.id
      FROM public.children sib
      JOIN public.children mine
        ON mine.person_id IS NOT NULL
       AND mine.person_id = sib.person_id
       AND mine.company_id = sib.company_id
      JOIN public.family_children fc ON fc.child_id = mine.id
      JOIN public.families f ON f.id = fc.family_id
      WHERE f.user_id = auth.uid()
    )
  );
