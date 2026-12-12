/*
# BinaScan — Schéma principal (partie 2/2)

## Tables créées dans cette migration
1. `inspections` : missions d'inspection assignées (avec FK vers defects)
2. `inspection_measurements` : mesures et observations d'inspection
3. `reports` : rapports d'inspection avec signatures
4. `corrections` : corrections de défauts (suivi entreprise)
5. `correction_proofs` : preuves de réparation
6. `audit_log` : historique des actions sensibles

## Modification
- Ajout colonne `inspection_id` dans `defects` (FK vers inspections)
*/

-- ============================================
-- INSPECTIONS
-- ============================================
CREATE TABLE IF NOT EXISTS inspections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  building_id uuid NOT NULL REFERENCES buildings(id) ON DELETE CASCADE,
  defect_id uuid REFERENCES defects(id) ON DELETE SET NULL,
  assigned_to uuid REFERENCES auth.users(id),
  assigned_by uuid REFERENCES auth.users(id),
  status text NOT NULL DEFAULT 'assigned' CHECK (status IN ('assigned','in_progress','completed','cancelled')),
  scheduled_date date,
  completed_date date,
  notes text DEFAULT '',
  created_at timestamptz DEFAULT now()
);

-- Add inspection_id FK to defects
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='defects' AND column_name='inspection_id') THEN
    ALTER TABLE defects ADD COLUMN inspection_id uuid REFERENCES inspections(id) ON DELETE SET NULL;
  END IF;
END $$;

-- ============================================
-- INSPECTION MEASUREMENTS
-- ============================================
CREATE TABLE IF NOT EXISTS inspection_measurements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  inspection_id uuid NOT NULL REFERENCES inspections(id) ON DELETE CASCADE,
  label text NOT NULL,
  value text,
  unit text DEFAULT '',
  observation text DEFAULT '',
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz DEFAULT now()
);

-- ============================================
-- REPORTS
-- ============================================
CREATE TABLE IF NOT EXISTS reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  defect_id uuid REFERENCES defects(id) ON DELETE CASCADE,
  inspection_id uuid REFERENCES inspections(id) ON DELETE CASCADE,
  building_id uuid REFERENCES buildings(id) ON DELETE CASCADE,
  title text NOT NULL DEFAULT '',
  summary text DEFAULT '',
  professional_opinion text DEFAULT '',
  recommendation text DEFAULT '',
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','pending_review','validated','signed','rejected')),
  created_by uuid REFERENCES auth.users(id),
  signed_by uuid REFERENCES auth.users(id),
  signed_at timestamptz,
  created_at timestamptz DEFAULT now()
);

-- ============================================
-- CORRECTIONS
-- ============================================
CREATE TABLE IF NOT EXISTS corrections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  defect_id uuid NOT NULL REFERENCES defects(id) ON DELETE CASCADE,
  company_id uuid REFERENCES auth.users(id),
  description text DEFAULT '',
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','in_progress','completed','verified')),
  started_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz DEFAULT now()
);

-- ============================================
-- CORRECTION PROOFS
-- ============================================
CREATE TABLE IF NOT EXISTS correction_proofs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  correction_id uuid NOT NULL REFERENCES corrections(id) ON DELETE CASCADE,
  url text NOT NULL,
  caption text DEFAULT '',
  uploaded_by uuid REFERENCES auth.users(id),
  created_at timestamptz DEFAULT now()
);

-- ============================================
-- AUDIT LOG
-- ============================================
CREATE TABLE IF NOT EXISTS audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id),
  action text NOT NULL,
  entity_type text DEFAULT '',
  entity_id text DEFAULT '',
  details jsonb DEFAULT '{}',
  created_at timestamptz DEFAULT now()
);

-- ============================================
-- INDEXES
-- ============================================
CREATE INDEX IF NOT EXISTS idx_inspections_assigned_to ON inspections(assigned_to);
CREATE INDEX IF NOT EXISTS idx_reports_defect ON reports(defect_id);
CREATE INDEX IF NOT EXISTS idx_audit_user ON audit_log(user_id);
CREATE INDEX IF NOT EXISTS idx_corrections_company ON corrections(company_id);
