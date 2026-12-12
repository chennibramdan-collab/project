/*
# BinaScan — RLS, politiques et fonctions sécurisées

## Sécurité
- RLS activée sur toutes les tables
- Politiques par rôle avec contrôles d'appartenance stricts
- Fonction SECURITY DEFINER pour modifier le rôle (admin uniquement)
- Fonction helper pour vérifier le rôle de l'utilisateur courant
- Colonnes sensibles protégées (role, active, organization_id)

## Rôles
- particulier: propriétaire de bâtiments, voit ses bâtiments + ceux partagés avec lui
- technicien: voit les inspections qui lui sont assignées
- ingenieur: voit inspections assignées + peut signer des rapports
- gestionnaire: voit les bâtiments de son organisation
- entreprise: voit les corrections qui lui sont assignées
- admin: accès global
*/

-- ============================================
-- HELPER: get current user role
-- ============================================
CREATE OR REPLACE FUNCTION get_current_role()
RETURNS text
LANGUAGE sql
SECURITY DEFINER SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT role FROM profiles WHERE id = auth.uid()),
    'particulier'
  );
$$;

-- ============================================
-- HELPER: is current user admin
-- ============================================
CREATE OR REPLACE FUNCTION is_admin()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin');
$$;

-- ============================================
-- ENABLE RLS ON ALL TABLES
-- ============================================
ALTER TABLE organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE building_types ENABLE ROW LEVEL SECURITY;
ALTER TABLE defect_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE buildings ENABLE ROW LEVEL SECURITY;
ALTER TABLE building_access ENABLE ROW LEVEL SECURITY;
ALTER TABLE defects ENABLE ROW LEVEL SECURITY;
ALTER TABLE defect_photos ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE inspections ENABLE ROW LEVEL SECURITY;
ALTER TABLE inspection_measurements ENABLE ROW LEVEL SECURITY;
ALTER TABLE reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE corrections ENABLE ROW LEVEL SECURITY;
ALTER TABLE correction_proofs ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_log ENABLE ROW LEVEL SECURITY;

-- ============================================
-- GRANTS: building_types & defect_categories (read for all authenticated)
-- ============================================
GRANT SELECT ON building_types TO authenticated;
GRANT SELECT ON defect_categories TO authenticated;

DROP POLICY IF EXISTS "bt_select_all" ON building_types;
CREATE POLICY "bt_select_all" ON building_types FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "dc_select_all" ON defect_categories;
CREATE POLICY "dc_select_all" ON defect_categories FOR SELECT TO authenticated USING (true);

-- ============================================
-- ORGANIZATIONS
-- ============================================
GRANT SELECT, INSERT, UPDATE ON organizations TO authenticated;

DROP POLICY IF EXISTS "org_select_member" ON organizations;
CREATE POLICY "org_select_member" ON organizations FOR SELECT TO authenticated
USING (
  is_admin()
  OR id = (SELECT organization_id FROM profiles WHERE id = auth.uid())
  OR created_by = auth.uid()
);

DROP POLICY IF EXISTS "org_insert_admin_gest" ON organizations;
CREATE POLICY "org_insert_admin_gest" ON organizations FOR INSERT TO authenticated
WITH CHECK (is_admin() OR get_current_role() = 'gestionnaire');

DROP POLICY IF EXISTS "org_update_admin_gest" ON organizations;
CREATE POLICY "org_update_admin_gest" ON organizations FOR UPDATE TO authenticated
USING (is_admin() OR created_by = auth.uid())
WITH CHECK (is_admin() OR created_by = auth.uid());

-- ============================================
-- PROFILES
-- ============================================
GRANT SELECT ON profiles TO authenticated;
REVOKE UPDATE ON profiles FROM authenticated;
GRANT UPDATE (full_name, phone, language, updated_at) ON profiles TO authenticated;

DROP POLICY IF EXISTS "profiles_select" ON profiles;
CREATE POLICY "profiles_select" ON profiles FOR SELECT TO authenticated
USING (
  id = auth.uid()
  OR is_admin()
  OR organization_id = (SELECT organization_id FROM profiles WHERE id = auth.uid())
);

DROP POLICY IF EXISTS "profiles_update_own" ON profiles;
CREATE POLICY "profiles_update_own" ON profiles FOR UPDATE TO authenticated
USING (id = auth.uid())
WITH CHECK (id = auth.uid());

-- ============================================
-- BUILDINGS
-- ============================================
GRANT SELECT, INSERT, UPDATE ON buildings TO authenticated;

DROP POLICY IF EXISTS "buildings_select" ON buildings;
CREATE POLICY "buildings_select" ON buildings FOR SELECT TO authenticated
USING (
  owner_id = auth.uid()
  OR is_admin()
  OR organization_id = (SELECT organization_id FROM profiles WHERE id = auth.uid())
  OR EXISTS (SELECT 1 FROM building_access WHERE building_access.building_id = buildings.id AND building_access.user_id = auth.uid())
);

DROP POLICY IF EXISTS "buildings_insert" ON buildings;
CREATE POLICY "buildings_insert" ON buildings FOR INSERT TO authenticated
WITH CHECK (
  owner_id = auth.uid()
  OR is_admin()
  OR organization_id = (SELECT organization_id FROM profiles WHERE id = auth.uid() AND role = 'gestionnaire')
);

DROP POLICY IF EXISTS "buildings_update" ON buildings;
CREATE POLICY "buildings_update" ON buildings FOR UPDATE TO authenticated
USING (
  owner_id = auth.uid()
  OR is_admin()
  OR organization_id = (SELECT organization_id FROM profiles WHERE id = auth.uid() AND role = 'gestionnaire')
)
WITH CHECK (
  owner_id = auth.uid()
  OR is_admin()
  OR organization_id = (SELECT organization_id FROM profiles WHERE id = auth.uid() AND role = 'gestionnaire')
);

-- ============================================
-- BUILDING ACCESS
-- ============================================
GRANT SELECT, INSERT, DELETE ON building_access TO authenticated;

DROP POLICY IF EXISTS "baccess_select" ON building_access;
CREATE POLICY "baccess_select" ON building_access FOR SELECT TO authenticated
USING (
  user_id = auth.uid()
  OR is_admin()
  OR EXISTS (SELECT 1 FROM buildings WHERE buildings.id = building_access.building_id AND buildings.owner_id = auth.uid())
);

DROP POLICY IF EXISTS "baccess_insert" ON building_access;
CREATE POLICY "baccess_insert" ON building_access FOR INSERT TO authenticated
WITH CHECK (
  is_admin()
  OR EXISTS (SELECT 1 FROM buildings WHERE buildings.id = building_access.building_id AND buildings.owner_id = auth.uid())
);

DROP POLICY IF EXISTS "baccess_delete" ON building_access;
CREATE POLICY "baccess_delete" ON building_access FOR DELETE TO authenticated
USING (
  is_admin()
  OR EXISTS (SELECT 1 FROM buildings WHERE buildings.id = building_access.building_id AND buildings.owner_id = auth.uid())
);

-- ============================================
-- DEFECTS
-- ============================================
GRANT SELECT, INSERT, UPDATE ON defects TO authenticated;

DROP POLICY IF EXISTS "defects_select" ON defects;
CREATE POLICY "defects_select" ON defects FOR SELECT TO authenticated
USING (
  is_admin()
  OR declared_by = auth.uid()
  OR EXISTS (
    SELECT 1 FROM buildings b
    WHERE b.id = defects.building_id
    AND (b.owner_id = auth.uid()
         OR b.organization_id = (SELECT organization_id FROM profiles WHERE id = auth.uid())
         OR EXISTS (SELECT 1 FROM building_access WHERE building_access.building_id = b.id AND building_access.user_id = auth.uid()))
  )
  OR EXISTS (SELECT 1 FROM inspections WHERE inspections.defect_id = defects.id AND inspections.assigned_to = auth.uid())
  OR EXISTS (SELECT 1 FROM corrections WHERE corrections.defect_id = defects.id AND corrections.company_id = auth.uid())
);

DROP POLICY IF EXISTS "defects_insert" ON defects;
CREATE POLICY "defects_insert" ON defects FOR INSERT TO authenticated
WITH CHECK (
  is_admin()
  OR EXISTS (
    SELECT 1 FROM buildings b
    WHERE b.id = defects.building_id
    AND (b.owner_id = auth.uid()
         OR b.organization_id = (SELECT organization_id FROM profiles WHERE id = auth.uid())
         OR EXISTS (SELECT 1 FROM building_access WHERE building_access.building_id = b.id AND building_access.user_id = auth.uid() AND building_access.access_type = 'evaluate'))
  )
);

DROP POLICY IF EXISTS "defects_update" ON defects;
CREATE POLICY "defects_update" ON defects FOR UPDATE TO authenticated
USING (
  is_admin()
  OR declared_by = auth.uid()
  OR EXISTS (SELECT 1 FROM inspections WHERE inspections.defect_id = defects.id AND inspections.assigned_to = auth.uid())
  OR EXISTS (SELECT 1 FROM buildings b WHERE b.id = defects.building_id AND b.organization_id = (SELECT organization_id FROM profiles WHERE id = auth.uid() AND role = 'gestionnaire'))
)
WITH CHECK (
  is_admin()
  OR declared_by = auth.uid()
  OR EXISTS (SELECT 1 FROM inspections WHERE inspections.defect_id = defects.id AND inspections.assigned_to = auth.uid())
  OR EXISTS (SELECT 1 FROM buildings b WHERE b.id = defects.building_id AND b.organization_id = (SELECT organization_id FROM profiles WHERE id = auth.uid() AND role = 'gestionnaire'))
);

-- ============================================
-- DEFECT PHOTOS
-- ============================================
GRANT SELECT, INSERT ON defect_photos TO authenticated;

DROP POLICY IF EXISTS "dphotos_select" ON defect_photos;
CREATE POLICY "dphotos_select" ON defect_photos FOR SELECT TO authenticated
USING (
  is_admin()
  OR uploaded_by = auth.uid()
  OR EXISTS (
    SELECT 1 FROM defects d
    JOIN buildings b ON b.id = d.building_id
    WHERE d.id = defect_photos.defect_id
    AND (b.owner_id = auth.uid()
         OR b.organization_id = (SELECT organization_id FROM profiles WHERE id = auth.uid())
         OR d.declared_by = auth.uid())
  )
);

DROP POLICY IF EXISTS "dphotos_insert" ON defect_photos;
CREATE POLICY "dphotos_insert" ON defect_photos FOR INSERT TO authenticated
WITH CHECK (
  is_admin()
  OR EXISTS (
    SELECT 1 FROM defects d
    JOIN buildings b ON b.id = d.building_id
    WHERE d.id = defect_photos.defect_id
    AND (b.owner_id = auth.uid()
         OR b.organization_id = (SELECT organization_id FROM profiles WHERE id = auth.uid())
         OR d.declared_by = auth.uid())
  )
);

-- ============================================
-- AI RESULTS
-- ============================================
GRANT SELECT, INSERT ON ai_results TO authenticated;

DROP POLICY IF EXISTS "ai_select" ON ai_results;
CREATE POLICY "ai_select" ON ai_results FOR SELECT TO authenticated
USING (
  is_admin()
  OR EXISTS (
    SELECT 1 FROM defects d
    JOIN buildings b ON b.id = d.building_id
    WHERE d.id = ai_results.defect_id
    AND (b.owner_id = auth.uid()
         OR b.organization_id = (SELECT organization_id FROM profiles WHERE id = auth.uid())
         OR d.declared_by = auth.uid())
  )
);

DROP POLICY IF EXISTS "ai_insert" ON ai_results;
CREATE POLICY "ai_insert" ON ai_results FOR INSERT TO authenticated
WITH CHECK (is_admin());

-- ============================================
-- INSPECTIONS
-- ============================================
GRANT SELECT, INSERT, UPDATE ON inspections TO authenticated;

DROP POLICY IF EXISTS "insp_select" ON inspections;
CREATE POLICY "insp_select" ON inspections FOR SELECT TO authenticated
USING (
  is_admin()
  OR assigned_to = auth.uid()
  OR assigned_by = auth.uid()
  OR EXISTS (
    SELECT 1 FROM buildings b
    WHERE b.id = inspections.building_id
    AND (b.owner_id = auth.uid()
         OR b.organization_id = (SELECT organization_id FROM profiles WHERE id = auth.uid()))
  )
);

DROP POLICY IF EXISTS "insp_insert" ON inspections;
CREATE POLICY "insp_insert" ON inspections FOR INSERT TO authenticated
WITH CHECK (
  is_admin()
  OR EXISTS (
    SELECT 1 FROM buildings b
    WHERE b.id = inspections.building_id
    AND (b.owner_id = auth.uid()
         OR b.organization_id = (SELECT organization_id FROM profiles WHERE id = auth.uid() AND role IN ('gestionnaire','ingenieur')))
  )
);

DROP POLICY IF EXISTS "insp_update" ON inspections;
CREATE POLICY "insp_update" ON inspections FOR UPDATE TO authenticated
USING (
  is_admin()
  OR assigned_to = auth.uid()
  OR assigned_by = auth.uid()
  OR EXISTS (
    SELECT 1 FROM buildings b
    WHERE b.id = inspections.building_id
    AND b.organization_id = (SELECT organization_id FROM profiles WHERE id = auth.uid() AND role = 'gestionnaire')
  )
)
WITH CHECK (
  is_admin()
  OR assigned_to = auth.uid()
  OR assigned_by = auth.uid()
  OR EXISTS (
    SELECT 1 FROM buildings b
    WHERE b.id = inspections.building_id
    AND b.organization_id = (SELECT organization_id FROM profiles WHERE id = auth.uid() AND role = 'gestionnaire')
  )
);

-- ============================================
-- INSPECTION MEASUREMENTS
-- ============================================
GRANT SELECT, INSERT ON inspection_measurements TO authenticated;

DROP POLICY IF EXISTS "im_select" ON inspection_measurements;
CREATE POLICY "im_select" ON inspection_measurements FOR SELECT TO authenticated
USING (
  is_admin()
  OR created_by = auth.uid()
  OR EXISTS (
    SELECT 1 FROM inspections i
    WHERE i.id = inspection_measurements.inspection_id
    AND (i.assigned_to = auth.uid()
         OR EXISTS (
           SELECT 1 FROM buildings b
           WHERE b.id = i.building_id
           AND (b.owner_id = auth.uid()
                OR b.organization_id = (SELECT organization_id FROM profiles WHERE id = auth.uid()))
         ))
  )
);

DROP POLICY IF EXISTS "im_insert" ON inspection_measurements;
CREATE POLICY "im_insert" ON inspection_measurements FOR INSERT TO authenticated
WITH CHECK (
  is_admin()
  OR EXISTS (
    SELECT 1 FROM inspections i
    WHERE i.id = inspection_measurements.inspection_id
    AND i.assigned_to = auth.uid()
  )
);

-- ============================================
-- REPORTS
-- ============================================
GRANT SELECT, INSERT, UPDATE ON reports TO authenticated;

DROP POLICY IF EXISTS "reports_select" ON reports;
CREATE POLICY "reports_select" ON reports FOR SELECT TO authenticated
USING (
  is_admin()
  OR created_by = auth.uid()
  OR signed_by = auth.uid()
  OR EXISTS (
    SELECT 1 FROM buildings b
    WHERE b.id = reports.building_id
    AND (b.owner_id = auth.uid()
         OR b.organization_id = (SELECT organization_id FROM profiles WHERE id = auth.uid()))
  )
);

DROP POLICY IF EXISTS "reports_insert" ON reports;
CREATE POLICY "reports_insert" ON reports FOR INSERT TO authenticated
WITH CHECK (
  is_admin()
  OR get_current_role() IN ('technicien','ingenieur')
);

DROP POLICY IF EXISTS "reports_update" ON reports;
CREATE POLICY "reports_update" ON reports FOR UPDATE TO authenticated
USING (
  is_admin()
  OR created_by = auth.uid()
  OR signed_by = auth.uid()
)
WITH CHECK (
  is_admin()
  OR created_by = auth.uid()
  OR signed_by = auth.uid()
);

-- ============================================
-- CORRECTIONS
-- ============================================
GRANT SELECT, INSERT, UPDATE ON corrections TO authenticated;

DROP POLICY IF EXISTS "corr_select" ON corrections;
CREATE POLICY "corr_select" ON corrections FOR SELECT TO authenticated
USING (
  is_admin()
  OR company_id = auth.uid()
  OR EXISTS (
    SELECT 1 FROM defects d
    JOIN buildings b ON b.id = d.building_id
    WHERE d.id = corrections.defect_id
    AND (b.owner_id = auth.uid()
         OR b.organization_id = (SELECT organization_id FROM profiles WHERE id = auth.uid()))
  )
);

DROP POLICY IF EXISTS "corr_insert" ON corrections;
CREATE POLICY "corr_insert" ON corrections FOR INSERT TO authenticated
WITH CHECK (
  is_admin()
  OR company_id = auth.uid()
  OR EXISTS (
    SELECT 1 FROM defects d
    JOIN buildings b ON b.id = d.building_id
    WHERE d.id = corrections.defect_id
    AND b.organization_id = (SELECT organization_id FROM profiles WHERE id = auth.uid() AND role = 'gestionnaire')
  )
);

DROP POLICY IF EXISTS "corr_update" ON corrections;
CREATE POLICY "corr_update" ON corrections FOR UPDATE TO authenticated
USING (
  is_admin()
  OR company_id = auth.uid()
  OR EXISTS (
    SELECT 1 FROM defects d
    JOIN buildings b ON b.id = d.building_id
    WHERE d.id = corrections.defect_id
    AND b.organization_id = (SELECT organization_id FROM profiles WHERE id = auth.uid() AND role = 'gestionnaire')
  )
)
WITH CHECK (
  is_admin()
  OR company_id = auth.uid()
  OR EXISTS (
    SELECT 1 FROM defects d
    JOIN buildings b ON b.id = d.building_id
    WHERE d.id = corrections.defect_id
    AND b.organization_id = (SELECT organization_id FROM profiles WHERE id = auth.uid() AND role = 'gestionnaire')
  )
);

-- ============================================
-- CORRECTION PROOFS
-- ============================================
GRANT SELECT, INSERT ON correction_proofs TO authenticated;

DROP POLICY IF EXISTS "cproof_select" ON correction_proofs;
CREATE POLICY "cproof_select" ON correction_proofs FOR SELECT TO authenticated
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
    AND (b.owner_id = auth.uid()
         OR b.organization_id = (SELECT organization_id FROM profiles WHERE id = auth.uid()))
  )
);

DROP POLICY IF EXISTS "cproof_insert" ON correction_proofs;
CREATE POLICY "cproof_insert" ON correction_proofs FOR INSERT TO authenticated
WITH CHECK (
  is_admin()
  OR EXISTS (
    SELECT 1 FROM corrections c
    WHERE c.id = correction_proofs.correction_id
    AND c.company_id = auth.uid()
  )
);

-- ============================================
-- AUDIT LOG
-- ============================================
GRANT SELECT, INSERT ON audit_log TO authenticated;

DROP POLICY IF EXISTS "audit_select" ON audit_log;
CREATE POLICY "audit_select" ON audit_log FOR SELECT TO authenticated
USING (is_admin() OR user_id = auth.uid());

DROP POLICY IF EXISTS "audit_insert" ON audit_log;
CREATE POLICY "audit_insert" ON audit_log FOR INSERT TO authenticated
WITH CHECK (auth.uid() IS NOT NULL);

-- ============================================
-- SECURITY DEFINER: set_user_role (admin only)
-- ============================================
CREATE OR REPLACE FUNCTION set_user_role(p_user_id uuid, p_role text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin') THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;
  IF p_role NOT IN ('particulier','technicien','ingenieur','gestionnaire','entreprise','admin') THEN
    RAISE EXCEPTION 'Invalid role';
  END IF;
  UPDATE profiles SET role = p_role, updated_at = now() WHERE id = p_user_id;
END;
$$;

REVOKE EXECUTE ON FUNCTION set_user_role(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION set_user_role(uuid, text) TO authenticated;

-- ============================================
-- SECURITY DEFINER: toggle_user_active (admin only)
-- ============================================
CREATE OR REPLACE FUNCTION toggle_user_active(p_user_id uuid, p_active boolean)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin') THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;
  UPDATE profiles SET active = p_active, updated_at = now() WHERE id = p_user_id;
END;
$$;

REVOKE EXECUTE ON FUNCTION toggle_user_active(uuid, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION toggle_user_active(uuid, boolean) TO authenticated;

-- ============================================
-- SECURITY DEFINER: sign_report (ingenieur only)
-- ============================================
CREATE OR REPLACE FUNCTION sign_report(p_report_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('ingenieur','admin')) THEN
    RAISE EXCEPTION 'Not authorized to sign reports';
  END IF;
  UPDATE reports SET signed_by = auth.uid(), signed_at = now(), status = 'signed'
  WHERE id = p_report_id;
END;
$$;

REVOKE EXECUTE ON FUNCTION sign_report(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION sign_report(uuid) TO authenticated;

-- ============================================
-- TRIGGER: auto-create profile on signup
-- ============================================
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  INSERT INTO profiles (id, email, full_name, role, language)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
    COALESCE(NEW.raw_user_meta_data->>'role', 'particulier'),
    COALESCE(NEW.raw_user_meta_data->>'language', 'ar')
  );
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();
