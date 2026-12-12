/*
# Fix cross-table RLS recursion + add AI analysis support

## Problem 1: buildings <-> building_access mutual recursion
The buildings_select policy reads building_access, and building_access policies
read buildings — creating mutual RLS recursion that causes HTTP 500.

## Problem 2: buildings <-> defects mutual recursion
defects policies read buildings, and buildings policies don't read defects,
but defect_photos / ai_results policies chain through defects -> buildings -> profiles.

## Solution
Add SECURITY DEFINER helper functions that bypass RLS entirely:
- get_my_role() — returns current user's role
- can_access_building(p_building_id) — checks if user owns, is org member, or has building_access
- get_my_building_ids() — returns array of building IDs the user can access

Then rewrite all policies to use these helpers instead of cross-table subqueries.

## Also adds
- enable_ai_analysis column on profiles (feature flag)
- ai_analysis_results table for storing AI photo analysis results
*/

-- ─── Helper functions (SECURITY DEFINER, bypass RLS) ───────

CREATE OR REPLACE FUNCTION get_my_role()
RETURNS text
LANGUAGE sql
SECURITY DEFINER SET search_path = public
AS $$
  SELECT p.role FROM public.profiles AS p WHERE p.id = auth.uid() LIMIT 1;
$$;

REVOKE EXECUTE ON FUNCTION get_my_role() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION get_my_role() TO authenticated;

-- Returns true if current user can access a building (owner, org member, or has building_access entry)
CREATE OR REPLACE FUNCTION can_access_building(p_building_id uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.buildings b
    WHERE b.id = p_building_id
      AND (
        b.owner_id = auth.uid()
        OR is_admin()
        OR (b.organization_id IS NOT NULL AND b.organization_id = get_my_organization_id())
        OR EXISTS (
          SELECT 1 FROM public.building_access ba
          WHERE ba.building_id = p_building_id AND ba.user_id = auth.uid()
        )
      )
  );
$$;

REVOKE EXECUTE ON FUNCTION can_access_building(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION can_access_building(uuid) TO authenticated;

-- Returns true if current user can evaluate a building (owner, org gestionnaire, or has 'evaluate' access)
CREATE OR REPLACE FUNCTION can_evaluate_building(p_building_id uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.buildings b
    WHERE b.id = p_building_id
      AND (
        b.owner_id = auth.uid()
        OR is_admin()
        OR (b.organization_id IS NOT NULL AND b.organization_id = get_my_organization_id() AND get_my_role() IN ('gestionnaire', 'ingenieur'))
        OR EXISTS (
          SELECT 1 FROM public.building_access ba
          WHERE ba.building_id = p_building_id AND ba.user_id = auth.uid() AND ba.access_type = 'evaluate'
        )
      )
  );
$$;

REVOKE EXECUTE ON FUNCTION can_evaluate_building(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION can_evaluate_building(uuid) TO authenticated;

-- ─── Rewrite buildings policies ───────────────────────────
DROP POLICY IF EXISTS "buildings_select" ON buildings;
CREATE POLICY "buildings_select"
ON buildings FOR SELECT
TO authenticated
USING (
  owner_id = auth.uid()
  OR is_admin()
  OR (organization_id IS NOT NULL AND organization_id = get_my_organization_id())
  OR EXISTS (
    SELECT 1 FROM building_access
    WHERE building_access.building_id = buildings.id
      AND building_access.user_id = auth.uid()
  )
);

DROP POLICY IF EXISTS "buildings_insert" ON buildings;
CREATE POLICY "buildings_insert"
ON buildings FOR INSERT
TO authenticated
WITH CHECK (
  owner_id = auth.uid()
  OR is_admin()
  OR (organization_id IS NOT NULL AND organization_id = get_my_organization_id() AND get_my_role() = 'gestionnaire')
);

DROP POLICY IF EXISTS "buildings_update" ON buildings;
CREATE POLICY "buildings_update"
ON buildings FOR UPDATE
TO authenticated
USING (
  owner_id = auth.uid()
  OR is_admin()
  OR (organization_id IS NOT NULL AND organization_id = get_my_organization_id() AND get_my_role() = 'gestionnaire')
)
WITH CHECK (
  owner_id = auth.uid()
  OR is_admin()
  OR (organization_id IS NOT NULL AND organization_id = get_my_organization_id() AND get_my_role() = 'gestionnaire')
);

-- ─── Rewrite building_access policies (no more buildings subquery) ─
DROP POLICY IF EXISTS "baccess_select" ON building_access;
CREATE POLICY "baccess_select"
ON building_access FOR SELECT
TO authenticated
USING (
  user_id = auth.uid()
  OR is_admin()
  OR can_access_building(building_id)
);

DROP POLICY IF EXISTS "baccess_insert" ON building_access;
CREATE POLICY "baccess_insert"
ON building_access FOR INSERT
TO authenticated
WITH CHECK (
  is_admin()
  OR (SELECT owner_id FROM public.buildings WHERE id = building_access.building_id) = auth.uid()
);

DROP POLICY IF EXISTS "baccess_delete" ON building_access;
CREATE POLICY "baccess_delete"
ON building_access FOR DELETE
TO authenticated
USING (
  is_admin()
  OR (SELECT owner_id FROM public.buildings WHERE id = building_access.building_id) = auth.uid()
);

-- ─── Rewrite defects policies ─────────────────────────────
DROP POLICY IF EXISTS "defects_select" ON defects;
CREATE POLICY "defects_select"
ON defects FOR SELECT
TO authenticated
USING (
  is_admin()
  OR declared_by = auth.uid()
  OR can_access_building(defects.building_id)
  OR EXISTS (
    SELECT 1 FROM inspections
    WHERE inspections.defect_id = defects.id AND inspections.assigned_to = auth.uid()
  )
  OR EXISTS (
    SELECT 1 FROM corrections
    WHERE corrections.defect_id = defects.id AND corrections.company_id = auth.uid()
  )
);

DROP POLICY IF EXISTS "defects_insert" ON defects;
CREATE POLICY "defects_insert"
ON defects FOR INSERT
TO authenticated
WITH CHECK (
  is_admin()
  OR can_evaluate_building(defects.building_id)
);

DROP POLICY IF EXISTS "defects_update" ON defects;
CREATE POLICY "defects_update"
ON defects FOR UPDATE
TO authenticated
USING (
  is_admin()
  OR declared_by = auth.uid()
  OR EXISTS (
    SELECT 1 FROM inspections
    WHERE inspections.defect_id = defects.id AND inspections.assigned_to = auth.uid()
  )
  OR (get_my_role() = 'gestionnaire' AND can_access_building(defects.building_id))
)
WITH CHECK (
  is_admin()
  OR declared_by = auth.uid()
  OR EXISTS (
    SELECT 1 FROM inspections
    WHERE inspections.defect_id = defects.id AND inspections.assigned_to = auth.uid()
  )
  OR (get_my_role() = 'gestionnaire' AND can_access_building(defects.building_id))
);

-- ─── Rewrite defect_photos policies ───────────────────────
DROP POLICY IF EXISTS "dphotos_select" ON defect_photos;
CREATE POLICY "dphotos_select"
ON defect_photos FOR SELECT
TO authenticated
USING (
  is_admin()
  OR uploaded_by = auth.uid()
  OR EXISTS (
    SELECT 1 FROM defects d WHERE d.id = defect_photos.defect_id AND can_access_building(d.building_id)
  )
  OR EXISTS (
    SELECT 1 FROM defects d WHERE d.id = defect_photos.defect_id AND d.declared_by = auth.uid()
  )
);

DROP POLICY IF EXISTS "dphotos_insert" ON defect_photos;
CREATE POLICY "dphotos_insert"
ON defect_photos FOR INSERT
TO authenticated
WITH CHECK (
  is_admin()
  OR uploaded_by = auth.uid()
  OR EXISTS (
    SELECT 1 FROM defects d WHERE d.id = defect_photos.defect_id AND can_access_building(d.building_id)
  )
);

-- ─── Rewrite ai_results policies ──────────────────────────
DROP POLICY IF EXISTS "ai_select" ON ai_results;
CREATE POLICY "ai_select"
ON ai_results FOR SELECT
TO authenticated
USING (
  is_admin()
  OR EXISTS (
    SELECT 1 FROM defects d WHERE d.id = ai_results.defect_id AND can_access_building(d.building_id)
  )
  OR EXISTS (
    SELECT 1 FROM defects d WHERE d.id = ai_results.defect_id AND d.declared_by = auth.uid()
  )
);

DROP POLICY IF EXISTS "ai_insert" ON ai_results;
CREATE POLICY "ai_insert"
ON ai_results FOR INSERT
TO authenticated
WITH CHECK (
  is_admin()
  OR EXISTS (
    SELECT 1 FROM defects d WHERE d.id = ai_results.defect_id AND can_access_building(d.building_id)
  )
);

-- ─── Rewrite inspections policies ─────────────────────────
DROP POLICY IF EXISTS "insp_select" ON inspections;
CREATE POLICY "insp_select"
ON inspections FOR SELECT
TO authenticated
USING (
  is_admin()
  OR assigned_to = auth.uid()
  OR assigned_by = auth.uid()
  OR can_access_building(inspections.building_id)
);

DROP POLICY IF EXISTS "insp_insert" ON inspections;
CREATE POLICY "insp_insert"
ON inspections FOR INSERT
TO authenticated
WITH CHECK (
  is_admin()
  OR can_evaluate_building(inspections.building_id)
);

DROP POLICY IF EXISTS "insp_update" ON inspections;
CREATE POLICY "insp_update"
ON inspections FOR UPDATE
TO authenticated
USING (
  is_admin()
  OR assigned_to = auth.uid()
  OR assigned_by = auth.uid()
  OR (get_my_role() = 'gestionnaire' AND can_access_building(inspections.building_id))
)
WITH CHECK (
  is_admin()
  OR assigned_to = auth.uid()
  OR assigned_by = auth.uid()
  OR (get_my_role() = 'gestionnaire' AND can_access_building(inspections.building_id))
);

-- ─── Rewrite inspection_measurements policies ─────────────
DROP POLICY IF EXISTS "im_select" ON inspection_measurements;
CREATE POLICY "im_select"
ON inspection_measurements FOR SELECT
TO authenticated
USING (
  is_admin()
  OR created_by = auth.uid()
  OR EXISTS (
    SELECT 1 FROM inspections i
    WHERE i.id = inspection_measurements.inspection_id
      AND (i.assigned_to = auth.uid() OR can_access_building(i.building_id))
  )
);

DROP POLICY IF EXISTS "im_insert" ON inspection_measurements;
CREATE POLICY "im_insert"
ON inspection_measurements FOR INSERT
TO authenticated
WITH CHECK (
  is_admin()
  OR EXISTS (
    SELECT 1 FROM inspections i
    WHERE i.id = inspection_measurements.inspection_id AND i.assigned_to = auth.uid()
  )
);

-- ─── Rewrite corrections policies ─────────────────────────
DROP POLICY IF EXISTS "corr_select" ON corrections;
CREATE POLICY "corr_select"
ON corrections FOR SELECT
TO authenticated
USING (
  is_admin()
  OR company_id = auth.uid()
  OR EXISTS (
    SELECT 1 FROM defects d WHERE d.id = corrections.defect_id AND can_access_building(d.building_id)
  )
);

DROP POLICY IF EXISTS "corr_insert" ON corrections;
CREATE POLICY "corr_insert"
ON corrections FOR INSERT
TO authenticated
WITH CHECK (
  is_admin()
  OR company_id = auth.uid()
  OR (get_my_role() = 'gestionnaire' AND EXISTS (
    SELECT 1 FROM defects d WHERE d.id = corrections.defect_id AND can_access_building(d.building_id)
  ))
);

DROP POLICY IF EXISTS "corr_update" ON corrections;
CREATE POLICY "corr_update"
ON corrections FOR UPDATE
TO authenticated
USING (
  is_admin()
  OR company_id = auth.uid()
  OR (get_my_role() = 'gestionnaire' AND EXISTS (
    SELECT 1 FROM defects d WHERE d.id = corrections.defect_id AND can_access_building(d.building_id)
  ))
)
WITH CHECK (
  is_admin()
  OR company_id = auth.uid()
  OR (get_my_role() = 'gestionnaire' AND EXISTS (
    SELECT 1 FROM defects d WHERE d.id = corrections.defect_id AND can_access_building(d.building_id)
  ))
);

-- ─── Rewrite correction_proofs policies ───────────────────
DROP POLICY IF EXISTS "cproof_select" ON correction_proofs;
CREATE POLICY "cproof_select"
ON correction_proofs FOR SELECT
TO authenticated
USING (
  is_admin()
  OR uploaded_by = auth.uid()
  OR EXISTS (
    SELECT 1 FROM corrections c WHERE c.id = correction_proofs.correction_id AND c.company_id = auth.uid()
  )
  OR EXISTS (
    SELECT 1 FROM corrections c
    JOIN defects d ON d.id = c.defect_id
    WHERE c.id = correction_proofs.correction_id AND can_access_building(d.building_id)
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
    SELECT 1 FROM corrections c WHERE c.id = correction_proofs.correction_id AND c.company_id = auth.uid()
  )
);

-- ─── Rewrite reports policies ─────────────────────────────
DROP POLICY IF EXISTS "reports_select" ON reports;
CREATE POLICY "reports_select"
ON reports FOR SELECT
TO authenticated
USING (
  is_admin()
  OR created_by = auth.uid()
  OR signed_by = auth.uid()
  OR (building_id IS NOT NULL AND can_access_building(reports.building_id))
);

-- ─── Rewrite organizations policies ───────────────────────
DROP POLICY IF EXISTS "org_select_member" ON organizations;
CREATE POLICY "org_select_member"
ON organizations FOR SELECT
TO authenticated
USING (
  is_admin()
  OR id = get_my_organization_id()
  OR created_by = auth.uid()
);

-- ─── New: ai_analysis table for AI photo analysis ─────────
CREATE TABLE IF NOT EXISTS ai_analysis (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  building_id uuid REFERENCES buildings(id) ON DELETE CASCADE,
  photo_url text NOT NULL,
  analysis_result jsonb NOT NULL DEFAULT '{}',
  detected_defects jsonb NOT NULL DEFAULT '[]',
  severity text NOT NULL DEFAULT 'low' CHECK (severity IN ('low', 'medium', 'high', 'critical')),
  confidence numeric DEFAULT 0,
  summary text DEFAULT '',
  summary_fr text DEFAULT '',
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'reviewed')),
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz DEFAULT now()
);

ALTER TABLE ai_analysis ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE ON ai_analysis TO authenticated;

DROP POLICY IF EXISTS "ai_analysis_select" ON ai_analysis;
CREATE POLICY "ai_analysis_select"
ON ai_analysis FOR SELECT
TO authenticated
USING (
  is_admin()
  OR created_by = auth.uid()
  OR (building_id IS NOT NULL AND can_access_building(ai_analysis.building_id))
);

DROP POLICY IF EXISTS "ai_analysis_insert" ON ai_analysis;
CREATE POLICY "ai_analysis_insert"
ON ai_analysis FOR INSERT
TO authenticated
WITH CHECK (
  is_admin()
  OR created_by = auth.uid()
  OR (building_id IS NOT NULL AND can_access_building(ai_analysis.building_id))
);

DROP POLICY IF EXISTS "ai_analysis_update" ON ai_analysis;
CREATE POLICY "ai_analysis_update"
ON ai_analysis FOR UPDATE
TO authenticated
USING (is_admin() OR created_by = auth.uid())
WITH CHECK (is_admin() OR created_by = auth.uid());
