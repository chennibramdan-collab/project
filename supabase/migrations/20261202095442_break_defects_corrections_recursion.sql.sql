/*
# Break remaining defects <-> corrections RLS recursion

## Problem
defects_select queried the corrections table, and corrections policies
queried the defects table — a second mutual recursion cycle causing
HTTP 500 on /rest/v1/defects.

## Solution
New SECURITY DEFINER helper can_access_defect(p_defect_id) that checks all
access paths (declarer, building access, assigned inspection, correction
company) in one RLS-bypassing function. defects_select and corrections
policies now call it instead of cross-table subqueries.
*/

CREATE OR REPLACE FUNCTION can_access_defect(p_defect_id uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.defects d
    WHERE d.id = p_defect_id
      AND (
        d.declared_by = auth.uid()
        OR is_admin()
        OR can_access_building(d.building_id)
        OR EXISTS (
          SELECT 1 FROM public.inspections i
          WHERE i.defect_id = p_defect_id AND i.assigned_to = auth.uid()
        )
        OR EXISTS (
          SELECT 1 FROM public.corrections c
          WHERE c.defect_id = p_defect_id AND c.company_id = auth.uid()
        )
      )
  );
$$;

REVOKE EXECUTE ON FUNCTION can_access_defect(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION can_access_defect(uuid) TO authenticated;

-- defects: no more direct reads of corrections/inspections/buildings
DROP POLICY IF EXISTS "defects_select" ON defects;
CREATE POLICY "defects_select"
ON defects FOR SELECT
TO authenticated
USING (can_access_defect(defects.id));

DROP POLICY IF EXISTS "defects_update" ON defects;
CREATE POLICY "defects_update"
ON defects FOR UPDATE
TO authenticated
USING (
  is_admin()
  OR declared_by = auth.uid()
  OR can_access_defect(defects.id)
)
WITH CHECK (
  is_admin()
  OR declared_by = auth.uid()
  OR can_access_defect(defects.id)
);

-- corrections: no more direct reads of defects
DROP POLICY IF EXISTS "corr_select" ON corrections;
CREATE POLICY "corr_select"
ON corrections FOR SELECT
TO authenticated
USING (
  is_admin()
  OR company_id = auth.uid()
  OR can_access_defect(corrections.defect_id)
);

DROP POLICY IF EXISTS "corr_insert" ON corrections;
CREATE POLICY "corr_insert"
ON corrections FOR INSERT
TO authenticated
WITH CHECK (
  is_admin()
  OR company_id = auth.uid()
  OR (get_my_role() = 'gestionnaire' AND can_access_defect(corrections.defect_id))
);

DROP POLICY IF EXISTS "corr_update" ON corrections;
CREATE POLICY "corr_update"
ON corrections FOR UPDATE
TO authenticated
USING (
  is_admin()
  OR company_id = auth.uid()
  OR (get_my_role() = 'gestionnaire' AND can_access_defect(corrections.defect_id))
)
WITH CHECK (
  is_admin()
  OR company_id = auth.uid()
  OR (get_my_role() = 'gestionnaire' AND can_access_defect(corrections.defect_id))
);

-- defect_photos: use the helper instead of reading defects
DROP POLICY IF EXISTS "dphotos_select" ON defect_photos;
CREATE POLICY "dphotos_select"
ON defect_photos FOR SELECT
TO authenticated
USING (
  is_admin()
  OR uploaded_by = auth.uid()
  OR can_access_defect(defect_photos.defect_id)
);

DROP POLICY IF EXISTS "dphotos_insert" ON defect_photos;
CREATE POLICY "dphotos_insert"
ON defect_photos FOR INSERT
TO authenticated
WITH CHECK (
  is_admin()
  OR uploaded_by = auth.uid()
  OR can_access_defect(defect_photos.defect_id)
);

-- ai_results: same
DROP POLICY IF EXISTS "ai_select" ON ai_results;
CREATE POLICY "ai_select"
ON ai_results FOR SELECT
TO authenticated
USING (
  is_admin()
  OR can_access_defect(ai_results.defect_id)
);

DROP POLICY IF EXISTS "ai_insert" ON ai_results;
CREATE POLICY "ai_insert"
ON ai_results FOR INSERT
TO authenticated
WITH CHECK (
  is_admin()
  OR can_access_defect(ai_results.defect_id)
);

-- correction_proofs: use helpers, no direct defects/corrections reads
DROP POLICY IF EXISTS "cproof_select" ON correction_proofs;
CREATE POLICY "cproof_select"
ON correction_proofs FOR SELECT
TO authenticated
USING (
  is_admin()
  OR uploaded_by = auth.uid()
  OR EXISTS (
    SELECT 1 FROM corrections c
    WHERE c.id = correction_proofs.correction_id AND c.company_id = auth.uid()
  )
  OR EXISTS (
    SELECT 1 FROM corrections c
    WHERE c.id = correction_proofs.correction_id AND can_access_defect(c.defect_id)
  )
);

DROP POLICY IF EXISTS "cproof_insert" ON correction_proofs;
CREATE POLICY "cproof_insert"
ON correction_proofs FOR INSERT
TO authenticated
WITH CHECK (
  is_admin()
  OR uploaded_by = auth.uid()
  OR EXISTS (
    SELECT 1 FROM corrections c
    WHERE c.id = correction_proofs.correction_id AND c.company_id = auth.uid()
  )
);
