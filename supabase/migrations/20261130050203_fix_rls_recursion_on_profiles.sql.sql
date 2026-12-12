/*
# Fix RLS infinite recursion on profiles table

## Problem
The `profiles_select` policy and many other table policies contain subqueries
that read from the `profiles` table (e.g. `SELECT organization_id FROM profiles
WHERE id = auth.uid()`). When RLS is enabled on `profiles`, evaluating these
subqueries triggers the `profiles` RLS policies again, which in turn query
`profiles` again — causing infinite recursion and HTTP 500 errors.

## Solution
Replace every inline subquery on `profiles` with the existing SECURITY DEFINER
helper functions `get_my_organization_id()` and `get_current_role()`, which
bypass RLS entirely. This breaks the recursion cycle.

## Affected tables/policies (all fixed):
- profiles: profiles_select
- buildings: buildings_select, buildings_insert, buildings_update
- defects: defects_select, defects_insert, defects_update
- inspections: insp_select, insp_insert, insp_update
- inspection_measurements: im_select, im_insert
- corrections: corr_select, corr_insert, corr_update
- correction_proofs: cproof_select, cproof_insert
- defect_photos: dphotos_select, dphotos_insert
- reports: reports_select
- ai_results: ai_select
- organizations: org_select_member

## Security
No changes to grants or function definitions — only policy predicates
are rewritten to use existing SECURITY DEFINER functions instead of
self-referencing subqueries.
*/

-- ─── profiles ─────────────────────────────────────────────
DROP POLICY IF EXISTS "profiles_select" ON profiles;
CREATE POLICY "profiles_select"
ON profiles FOR SELECT
TO authenticated
USING (
  (id = auth.uid())
  OR is_admin()
  OR (organization_id = get_my_organization_id() AND get_my_organization_id() IS NOT NULL)
);

-- ─── buildings ────────────────────────────────────────────
DROP POLICY IF EXISTS "buildings_select" ON buildings;
CREATE POLICY "buildings_select"
ON buildings FOR SELECT
TO authenticated
USING (
  owner_id = auth.uid()
  OR is_admin()
  OR (organization_id = get_my_organization_id() AND get_my_organization_id() IS NOT NULL)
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
  OR (
    organization_id = get_my_organization_id()
    AND get_my_organization_id() IS NOT NULL
    AND get_current_role() = 'gestionnaire'
  )
);

DROP POLICY IF EXISTS "buildings_update" ON buildings;
CREATE POLICY "buildings_update"
ON buildings FOR UPDATE
TO authenticated
USING (
  owner_id = auth.uid()
  OR is_admin()
  OR (
    organization_id = get_my_organization_id()
    AND get_my_organization_id() IS NOT NULL
    AND get_current_role() = 'gestionnaire'
  )
)
WITH CHECK (
  owner_id = auth.uid()
  OR is_admin()
  OR (
    organization_id = get_my_organization_id()
    AND get_my_organization_id() IS NOT NULL
    AND get_current_role() = 'gestionnaire'
  )
);

-- ─── defects ──────────────────────────────────────────────
DROP POLICY IF EXISTS "defects_select" ON defects;
CREATE POLICY "defects_select"
ON defects FOR SELECT
TO authenticated
USING (
  is_admin()
  OR declared_by = auth.uid()
  OR EXISTS (
    SELECT 1 FROM buildings b
    WHERE b.id = defects.building_id
      AND (
        b.owner_id = auth.uid()
        OR (b.organization_id = get_my_organization_id() AND get_my_organization_id() IS NOT NULL)
        OR EXISTS (
          SELECT 1 FROM building_access
          WHERE building_access.building_id = b.id
            AND building_access.user_id = auth.uid()
        )
      )
  )
  OR EXISTS (
    SELECT 1 FROM inspections
    WHERE inspections.defect_id = defects.id
      AND inspections.assigned_to = auth.uid()
  )
  OR EXISTS (
    SELECT 1 FROM corrections
    WHERE corrections.defect_id = defects.id
      AND corrections.company_id = auth.uid()
  )
);

DROP POLICY IF EXISTS "defects_insert" ON defects;
CREATE POLICY "defects_insert"
ON defects FOR INSERT
TO authenticated
WITH CHECK (
  is_admin()
  OR EXISTS (
    SELECT 1 FROM buildings b
    WHERE b.id = defects.building_id
      AND (
        b.owner_id = auth.uid()
        OR (b.organization_id = get_my_organization_id() AND get_my_organization_id() IS NOT NULL)
        OR EXISTS (
          SELECT 1 FROM building_access
          WHERE building_access.building_id = b.id
            AND building_access.user_id = auth.uid()
            AND building_access.access_type = 'evaluate'
        )
      )
  )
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
    WHERE inspections.defect_id = defects.id
      AND inspections.assigned_to = auth.uid()
  )
  OR EXISTS (
    SELECT 1 FROM buildings b
    WHERE b.id = defects.building_id
      AND b.organization_id = get_my_organization_id()
      AND get_my_organization_id() IS NOT NULL
      AND get_current_role() = 'gestionnaire'
  )
)
WITH CHECK (
  is_admin()
  OR declared_by = auth.uid()
  OR EXISTS (
    SELECT 1 FROM inspections
    WHERE inspections.defect_id = defects.id
      AND inspections.assigned_to = auth.uid()
  )
  OR EXISTS (
    SELECT 1 FROM buildings b
    WHERE b.id = defects.building_id
      AND b.organization_id = get_my_organization_id()
      AND get_my_organization_id() IS NOT NULL
      AND get_current_role() = 'gestionnaire'
  )
);

-- ─── inspections ──────────────────────────────────────────
DROP POLICY IF EXISTS "insp_select" ON inspections;
CREATE POLICY "insp_select"
ON inspections FOR SELECT
TO authenticated
USING (
  is_admin()
  OR assigned_to = auth.uid()
  OR assigned_by = auth.uid()
  OR EXISTS (
    SELECT 1 FROM buildings b
    WHERE b.id = inspections.building_id
      AND (
        b.owner_id = auth.uid()
        OR (b.organization_id = get_my_organization_id() AND get_my_organization_id() IS NOT NULL)
      )
  )
);

DROP POLICY IF EXISTS "insp_insert" ON inspections;
CREATE POLICY "insp_insert"
ON inspections FOR INSERT
TO authenticated
WITH CHECK (
  is_admin()
  OR EXISTS (
    SELECT 1 FROM buildings b
    WHERE b.id = inspections.building_id
      AND (
        b.owner_id = auth.uid()
        OR (
          b.organization_id = get_my_organization_id()
          AND get_my_organization_id() IS NOT NULL
          AND get_current_role() IN ('gestionnaire', 'ingenieur')
        )
      )
  )
);

DROP POLICY IF EXISTS "insp_update" ON inspections;
CREATE POLICY "insp_update"
ON inspections FOR UPDATE
TO authenticated
USING (
  is_admin()
  OR assigned_to = auth.uid()
  OR assigned_by = auth.uid()
  OR EXISTS (
    SELECT 1 FROM buildings b
    WHERE b.id = inspections.building_id
      AND b.organization_id = get_my_organization_id()
      AND get_my_organization_id() IS NOT NULL
      AND get_current_role() = 'gestionnaire'
  )
)
WITH CHECK (
  is_admin()
  OR assigned_to = auth.uid()
  OR assigned_by = auth.uid()
  OR EXISTS (
    SELECT 1 FROM buildings b
    WHERE b.id = inspections.building_id
      AND b.organization_id = get_my_organization_id()
      AND get_my_organization_id() IS NOT NULL
      AND get_current_role() = 'gestionnaire'
  )
);

-- ─── inspection_measurements ───────────────────────────────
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
      AND (
        i.assigned_to = auth.uid()
        OR EXISTS (
          SELECT 1 FROM buildings b
          WHERE b.id = i.building_id
            AND (
              b.owner_id = auth.uid()
              OR (b.organization_id = get_my_organization_id() AND get_my_organization_id() IS NOT NULL)
            )
        )
      )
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
    WHERE i.id = inspection_measurements.inspection_id
      AND i.assigned_to = auth.uid()
  )
);

-- ─── corrections ──────────────────────────────────────────
DROP POLICY IF EXISTS "corr_select" ON corrections;
CREATE POLICY "corr_select"
ON corrections FOR SELECT
TO authenticated
USING (
  is_admin()
  OR company_id = auth.uid()
  OR EXISTS (
    SELECT 1 FROM defects d
    JOIN buildings b ON b.id = d.building_id
    WHERE d.id = corrections.defect_id
      AND (
        b.owner_id = auth.uid()
        OR (b.organization_id = get_my_organization_id() AND get_my_organization_id() IS NOT NULL)
      )
  )
);

DROP POLICY IF EXISTS "corr_insert" ON corrections;
CREATE POLICY "corr_insert"
ON corrections FOR INSERT
TO authenticated
WITH CHECK (
  is_admin()
  OR company_id = auth.uid()
  OR EXISTS (
    SELECT 1 FROM defects d
    JOIN buildings b ON b.id = d.building_id
    WHERE d.id = corrections.defect_id
      AND b.organization_id = get_my_organization_id()
      AND get_my_organization_id() IS NOT NULL
      AND get_current_role() = 'gestionnaire'
  )
);

DROP POLICY IF EXISTS "corr_update" ON corrections;
CREATE POLICY "corr_update"
ON corrections FOR UPDATE
TO authenticated
USING (
  is_admin()
  OR company_id = auth.uid()
  OR EXISTS (
    SELECT 1 FROM defects d
    JOIN buildings b ON b.id = d.building_id
    WHERE d.id = corrections.defect_id
      AND b.organization_id = get_my_organization_id()
      AND get_my_organization_id() IS NOT NULL
      AND get_current_role() = 'gestionnaire'
  )
)
WITH CHECK (
  is_admin()
  OR company_id = auth.uid()
  OR EXISTS (
    SELECT 1 FROM defects d
    JOIN buildings b ON b.id = d.building_id
    WHERE d.id = corrections.defect_id
      AND b.organization_id = get_my_organization_id()
      AND get_my_organization_id() IS NOT NULL
      AND get_current_role() = 'gestionnaire'
  )
);

-- ─── correction_proofs ────────────────────────────────────
DROP POLICY IF EXISTS "cproof_select" ON correction_proofs;
CREATE POLICY "cproof_select"
ON correction_proofs FOR SELECT
TO authenticated
USING (
  is_admin()
  OR uploaded_by = auth.uid()
  OR EXISTS (
    SELECT 1 FROM corrections c
    WHERE c.id = correction_proofs.correction_id
      AND c.company_id = auth.uid()
  )
  OR EXISTS (
    SELECT 1 FROM corrections c
    JOIN defects d ON d.id = c.defect_id
    JOIN buildings b ON b.id = d.building_id
    WHERE c.id = correction_proofs.correction_id
      AND (
        b.owner_id = auth.uid()
        OR (b.organization_id = get_my_organization_id() AND get_my_organization_id() IS NOT NULL)
      )
  )
);

DROP POLICY IF EXISTS "cproof_insert" ON correction_proofs;
CREATE POLICY "cproof_insert"
ON correction_proofs FOR INSERT
TO authenticated
WITH CHECK (
  is_admin()
  OR EXISTS (
    SELECT 1 FROM corrections c
    WHERE c.id = correction_proofs.correction_id
      AND c.company_id = auth.uid()
  )
);

-- ─── defect_photos ────────────────────────────────────────
DROP POLICY IF EXISTS "dphotos_select" ON defect_photos;
CREATE POLICY "dphotos_select"
ON defect_photos FOR SELECT
TO authenticated
USING (
  is_admin()
  OR uploaded_by = auth.uid()
  OR EXISTS (
    SELECT 1 FROM defects d
    JOIN buildings b ON b.id = d.building_id
    WHERE d.id = defect_photos.defect_id
      AND (
        b.owner_id = auth.uid()
        OR (b.organization_id = get_my_organization_id() AND get_my_organization_id() IS NOT NULL)
        OR d.declared_by = auth.uid()
      )
  )
);

DROP POLICY IF EXISTS "dphotos_insert" ON defect_photos;
CREATE POLICY "dphotos_insert"
ON defect_photos FOR INSERT
TO authenticated
WITH CHECK (
  is_admin()
  OR EXISTS (
    SELECT 1 FROM defects d
    JOIN buildings b ON b.id = d.building_id
    WHERE d.id = defect_photos.defect_id
      AND (
        b.owner_id = auth.uid()
        OR (b.organization_id = get_my_organization_id() AND get_my_organization_id() IS NOT NULL)
        OR d.declared_by = auth.uid()
      )
  )
);

-- ─── reports ──────────────────────────────────────────────
DROP POLICY IF EXISTS "reports_select" ON reports;
CREATE POLICY "reports_select"
ON reports FOR SELECT
TO authenticated
USING (
  is_admin()
  OR created_by = auth.uid()
  OR signed_by = auth.uid()
  OR EXISTS (
    SELECT 1 FROM buildings b
    WHERE b.id = reports.building_id
      AND (
        b.owner_id = auth.uid()
        OR (b.organization_id = get_my_organization_id() AND get_my_organization_id() IS NOT NULL)
      )
  )
);

-- ─── ai_results ───────────────────────────────────────────
DROP POLICY IF EXISTS "ai_select" ON ai_results;
CREATE POLICY "ai_select"
ON ai_results FOR SELECT
TO authenticated
USING (
  is_admin()
  OR EXISTS (
    SELECT 1 FROM defects d
    JOIN buildings b ON b.id = d.building_id
    WHERE d.id = ai_results.defect_id
      AND (
        b.owner_id = auth.uid()
        OR (b.organization_id = get_my_organization_id() AND get_my_organization_id() IS NOT NULL)
        OR d.declared_by = auth.uid()
      )
  )
);

-- ─── organizations ────────────────────────────────────────
DROP POLICY IF EXISTS "org_select_member" ON organizations;
CREATE POLICY "org_select_member"
ON organizations FOR SELECT
TO authenticated
USING (
  is_admin()
  OR id = get_my_organization_id()
  OR created_by = auth.uid()
);
