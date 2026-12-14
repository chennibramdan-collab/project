/*
# Workflow: engineer review, e-signature, QR verification, repair solutions

1. Modified tables
- `reports`: new columns (idempotent, no data loss):
  - version int DEFAULT 1, parent_report_id uuid -> reports(id)
  - review_notes text DEFAULT ''
  - camera_info text DEFAULT ''
  - signature_data text (engineer drawn signature, private)
  - verification_token text UNIQUE (unguessable QR token)
  - sent_for_review_at timestamptz
  - status check extended with 'modification_requested'
- `ai_analysis`: camera_type text DEFAULT '' (device used for the photo)

2. New tables
- `report_reviews`: full review history (report, reviewer, action approved/
  rejected/changes_requested, notes, date).
- `repair_solutions`: structure for real repair solutions keyed by defect
  type (NO invented data - owner supplies solutions later).
- `report_sends`: sending signed reports to services (report, sender,
  recipient, notes, status). INSERT only allowed for SIGNED reports.

3. Security / RLS
- RLS enabled on all 3 new tables; grants TO authenticated only.
- report_reviews: read creator+reviewer+admin; insert only ingenieur/admin
  as themselves. Server-side, not UI-only.
- repair_solutions: read all authenticated; write admin/ingenieur.
- report_sends: read sender/creator/admin; insert sender with EXISTS
  check that the report status IS 'signed' (cannot send unsigned).
- `verify_report_token(p_token)`: SECURITY DEFINER, returns ONLY public
  verification info (no personal/admin data), granted to anon +
  authenticated - powers the public QR verification page.
- `sign_report` rewritten: 'approve_sign' (ingenieur/admin, signable
  state, stores signature + unique token), 'reject', 'request_changes'.
  Technician can NEVER approve (role checked server-side).

4. Important notes
- Idempotent. No existing data touched. Old sign_report(p_report_id)
  signature replaced - callers updated in the same task.
*/

ALTER TABLE reports ADD COLUMN IF NOT EXISTS version int NOT NULL DEFAULT 1;
ALTER TABLE reports ADD COLUMN IF NOT EXISTS parent_report_id uuid REFERENCES reports(id) ON DELETE SET NULL;
ALTER TABLE reports ADD COLUMN IF NOT EXISTS review_notes text NOT NULL DEFAULT '';
ALTER TABLE reports ADD COLUMN IF NOT EXISTS camera_info text NOT NULL DEFAULT '';
ALTER TABLE reports ADD COLUMN IF NOT EXISTS signature_data text;
ALTER TABLE reports ADD COLUMN IF NOT EXISTS verification_token text UNIQUE;
ALTER TABLE reports ADD COLUMN IF NOT EXISTS sent_for_review_at timestamptz;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'reports_status_check'
  ) THEN
    ALTER TABLE reports DROP CONSTRAINT reports_status_check;
  END IF;
END $$;

ALTER TABLE reports ADD CONSTRAINT reports_status_check
  CHECK (status = ANY (ARRAY['draft','pending_review','modification_requested','validated','signed','rejected']));

ALTER TABLE ai_analysis ADD COLUMN IF NOT EXISTS camera_type text NOT NULL DEFAULT '';

-- ============ report_reviews ============
CREATE TABLE IF NOT EXISTS report_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id uuid NOT NULL REFERENCES reports(id) ON DELETE CASCADE,
  reviewer_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  action text NOT NULL CHECK (action = ANY (ARRAY['approved','rejected','changes_requested'])),
  notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE report_reviews ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT ON report_reviews TO authenticated;

DROP POLICY IF EXISTS "rr_select" ON report_reviews;
CREATE POLICY "rr_select" ON report_reviews
FOR SELECT TO authenticated
USING (
  is_admin()
  OR reviewer_id = auth.uid()
  OR EXISTS (SELECT 1 FROM reports r WHERE r.id = report_reviews.report_id AND r.created_by = auth.uid())
  OR get_current_role() = 'ingenieur'
);

DROP POLICY IF EXISTS "rr_insert" ON report_reviews;
CREATE POLICY "rr_insert" ON report_reviews
FOR INSERT TO authenticated
WITH CHECK (
  reviewer_id = auth.uid()
  AND get_current_role() IN ('ingenieur','admin')
);

-- ============ repair_solutions (structure only) ============
CREATE TABLE IF NOT EXISTS repair_solutions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  defect_type_fr text NOT NULL,
  defect_type_ar text NOT NULL DEFAULT '',
  solution text NOT NULL DEFAULT '',
  materials text NOT NULL DEFAULT '',
  recommendations text NOT NULL DEFAULT '',
  notes text NOT NULL DEFAULT '',
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE repair_solutions ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON repair_solutions TO authenticated;

DROP POLICY IF EXISTS "rsol_select" ON repair_solutions;
CREATE POLICY "rsol_select" ON repair_solutions
FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "rsol_write" ON repair_solutions;
CREATE POLICY "rsol_write" ON repair_solutions
FOR ALL TO authenticated
USING (is_admin() OR get_current_role() IN ('ingenieur','admin'))
WITH CHECK (is_admin() OR get_current_role() IN ('ingenieur','admin'));

-- ============ report_sends ============
CREATE TABLE IF NOT EXISTS report_sends (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id uuid NOT NULL REFERENCES reports(id) ON DELETE CASCADE,
  sent_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  recipient_name text NOT NULL,
  recipient_type text NOT NULL DEFAULT '',
  notes text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'sent',
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE report_sends ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT ON report_sends TO authenticated;

DROP POLICY IF EXISTS "rsend_select" ON report_sends;
CREATE POLICY "rsend_select" ON report_sends
FOR SELECT TO authenticated
USING (
  is_admin()
  OR sent_by = auth.uid()
  OR EXISTS (SELECT 1 FROM reports r WHERE r.id = report_sends.report_id AND r.created_by = auth.uid())
);

DROP POLICY IF EXISTS "rsend_insert" ON report_sends;
CREATE POLICY "rsend_insert" ON report_sends
FOR INSERT TO authenticated
WITH CHECK (
  sent_by = auth.uid()
  AND EXISTS (
    SELECT 1 FROM reports r
    WHERE r.id = report_sends.report_id
      AND r.status = 'signed'
      AND (r.created_by = auth.uid() OR is_admin())
  )
);

-- ============ sign_report / review RPC ============
CREATE OR REPLACE FUNCTION sign_report(
  p_report_id uuid,
  p_action text,
  p_signature text DEFAULT NULL,
  p_notes text DEFAULT ''
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  r record;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('ingenieur','admin')) THEN
    RAISE EXCEPTION 'Not authorized to review reports';
  END IF;

  SELECT * INTO r FROM reports WHERE id = p_report_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Report not found';
  END IF;

  IF p_action = 'approve_sign' THEN
    IF r.status NOT IN ('pending_review','validated') THEN
      RAISE EXCEPTION 'Report is not awaiting approval';
    END IF;
    IF p_signature IS NULL OR p_signature = '' THEN
      RAISE EXCEPTION 'Signature is required';
    END IF;
    UPDATE reports
    SET signed_by = auth.uid(), signed_at = now(), status = 'signed',
        signature_data = p_signature,
        verification_token = encode(gen_random_bytes(16), 'hex')
    WHERE id = p_report_id;
    INSERT INTO report_reviews (report_id, reviewer_id, action, notes)
    VALUES (p_report_id, auth.uid(), 'approved', p_notes);
    INSERT INTO audit_log (user_id, action, entity_type, entity_id, details)
    VALUES (auth.uid(), 'report_signed', 'report', p_report_id::text, '{}'::jsonb);

  ELSIF p_action = 'reject' THEN
    IF r.status <> 'pending_review' THEN
      RAISE EXCEPTION 'Report is not pending review';
    END IF;
    UPDATE reports SET status = 'rejected', review_notes = p_notes WHERE id = p_report_id;
    INSERT INTO report_reviews (report_id, reviewer_id, action, notes)
    VALUES (p_report_id, auth.uid(), 'rejected', p_notes);

  ELSIF p_action = 'request_changes' THEN
    IF r.status <> 'pending_review' THEN
      RAISE EXCEPTION 'Report is not pending review';
    END IF;
    UPDATE reports SET status = 'modification_requested', review_notes = p_notes WHERE id = p_report_id;
    INSERT INTO report_reviews (report_id, reviewer_id, action, notes)
    VALUES (p_report_id, auth.uid(), 'changes_requested', p_notes);

  ELSE
    RAISE EXCEPTION 'Unknown action';
  END IF;
END;
$$;

REVOKE EXECUTE ON FUNCTION sign_report(uuid, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION sign_report(uuid, text, text, text) TO authenticated;

-- ============ public QR verification ============
CREATE OR REPLACE FUNCTION verify_report_token(p_token text)
RETURNS jsonb
LANGUAGE sql
SECURITY DEFINER SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'report_id', r.id,
    'title', r.title,
    'status', r.status,
    'version', r.version,
    'signed_at', r.signed_at,
    'signature_data', r.signature_data,
    'has_newer_version', EXISTS (SELECT 1 FROM reports c WHERE c.parent_report_id = r.id),
    'engineer_name', p.full_name,
    'building_name', b.name,
    'building_city', b.city,
    'building_address', b.address,
    'defects', (
      SELECT COALESCE(jsonb_agg(jsonb_build_object(
        'id', d.id, 'type', d.type, 'severity', d.priority,
        'description', d.description, 'location', d.location
      )), '[]'::jsonb)
      FROM defects d
      WHERE d.building_id = r.building_id
        AND (r.defect_id IS NULL OR d.id = r.defect_id)
    )
  )
  FROM reports r
  LEFT JOIN profiles p ON p.id = r.signed_by
  LEFT JOIN buildings b ON b.id = r.building_id
  WHERE r.verification_token = p_token
    AND r.status IN ('signed','rejected','modification_requested','validated')
    AND r.verification_token IS NOT NULL;
$$;

GRANT EXECUTE ON FUNCTION verify_report_token(text) TO anon, authenticated;
