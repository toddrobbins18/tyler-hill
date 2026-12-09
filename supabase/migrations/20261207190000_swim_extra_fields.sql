-- Admin-added swim checklist fields. Kept off swim_program_records.levels
-- so a website save of the Red Cross sheet does not erase them.

CREATE TABLE IF NOT EXISTS public.swim_extra_fields (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  label text NOT NULL,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT swim_extra_fields_label_not_blank CHECK (length(trim(label)) > 0)
);

CREATE UNIQUE INDEX IF NOT EXISTS swim_extra_fields_company_label
  ON public.swim_extra_fields (company_id, lower(label));

CREATE TABLE IF NOT EXISTS public.swim_extra_marks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  child_id uuid NOT NULL REFERENCES public.children(id) ON DELETE CASCADE,
  season text NOT NULL,
  field_id uuid NOT NULL REFERENCES public.swim_extra_fields(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT '—',
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (child_id, season, field_id)
);

CREATE INDEX IF NOT EXISTS idx_swim_extra_marks_company_season
  ON public.swim_extra_marks (company_id, season);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.swim_extra_fields TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.swim_extra_marks TO authenticated;
GRANT ALL ON public.swim_extra_fields TO service_role;
GRANT ALL ON public.swim_extra_marks TO service_role;

ALTER TABLE public.swim_extra_fields ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.swim_extra_marks ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Staff manage swim extra fields" ON public.swim_extra_fields;
CREATE POLICY "Staff manage swim extra fields"
  ON public.swim_extra_fields
  FOR ALL
  USING (company_id = public.get_user_company(auth.uid()))
  WITH CHECK (company_id = public.get_user_company(auth.uid()));

DROP POLICY IF EXISTS "Staff manage swim extra marks" ON public.swim_extra_marks;
CREATE POLICY "Staff manage swim extra marks"
  ON public.swim_extra_marks
  FOR ALL
  USING (company_id = public.get_user_company(auth.uid()))
  WITH CHECK (company_id = public.get_user_company(auth.uid()));
