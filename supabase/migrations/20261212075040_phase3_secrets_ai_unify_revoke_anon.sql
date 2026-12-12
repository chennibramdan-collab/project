/*
# Phase 3 — Secrets table, AI table unification, anon privilege hardening

1. New Tables
- `app_secrets`: server-side secrets storage (name unique, value text).
  - RLS enabled, NO policies for anon/authenticated at all.
  - Only `service_role` gets SELECT (read by the analyze-building edge function).
  - Client code can never read or write this table.

2. Modified Tables
- `ai_analysis`: created if missing (unify with code that already uses `ai_analysis`).
  - Columns: id, building_id, photo_url, analysis_result (jsonb),
    detected_defects (jsonb), severity, confidence, summary, summary_fr,
    status, created_by, created_at.
  - RLS enabled; policies TO authenticated:
    - SELECT: own analyses OR admin OR building-visible users.
    - INSERT: created_by = auth.uid() (owner of own analyses).
    - UPDATE/DELETE: none from clients (server-side service role writes).
  - Grants: authenticated SELECT/INSERT only; service_role full CRUD.

3. Security changes (anon hardening)
- Revoke ALL privileges from `anon` on every public table:
  the app requires sign-in, so anon needs nothing, and RLS alone
  was the only barrier. `authenticated` grants keep working.
- Revoke the forgeable public INSERT on `audit_log` from authenticated:
  audit entries must be written by trusted server code / admin flows only.

4. Important notes
- No data is dropped or deleted. Fully idempotent (IF NOT EXISTS / DROP POLICY IF EXISTS).
- The app has a sign-in screen, so no anon policies are created anywhere.
*/

-- ============ 1. app_secrets ============
CREATE TABLE IF NOT EXISTS app_secrets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text UNIQUE NOT NULL,
  value text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE app_secrets ENABLE ROW LEVEL SECURITY;

-- No anon/authenticated policies on purpose: clients must never reach secrets.
-- service_role bypasses RLS but still needs the grant:
GRANT SELECT ON app_secrets TO service_role;

-- ============ 2. ai_analysis (unified AI table) ============
CREATE TABLE IF NOT EXISTS ai_analysis (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  building_id uuid REFERENCES public.buildings(id) ON DELETE SET NULL,
  photo_url text NOT NULL DEFAULT '',
  analysis_result jsonb NOT NULL DEFAULT '{}'::jsonb,
  detected_defects jsonb NOT NULL DEFAULT '[]'::jsonb,
  severity text NOT NULL DEFAULT 'low' CHECK (severity = ANY (ARRAY['low'::text, 'medium'::text, 'high'::text, 'critical'::text])),
  confidence numeric NOT NULL DEFAULT 0 CHECK (confidence >= 0 AND confidence <= 1),
  summary text NOT NULL DEFAULT '',
  summary_fr text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'pending' CHECK (status = ANY (ARRAY['pending'::text, 'completed'::text, 'failed'::text, 'reviewed'::text])),
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE ai_analysis ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT ON ai_analysis TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON ai_analysis TO service_role;

DROP POLICY IF EXISTS "ai_select" ON ai_analysis;
CREATE POLICY "ai_select" ON ai_analysis
FOR SELECT
TO authenticated
USING (
  created_by = auth.uid()
  OR is_admin()
  OR EXISTS (
    SELECT 1 FROM buildings b
    WHERE b.id = ai_analysis.building_id
      AND (
        b.owner_id = auth.uid()
        OR b.organization_id = (SELECT p.organization_id FROM profiles p WHERE p.id = auth.uid())
        OR EXISTS (
          SELECT 1 FROM building_access ba
          WHERE ba.building_id = b.id AND ba.user_id = auth.uid()
        )
      )
  )
);

DROP POLICY IF EXISTS "ai_insert" ON ai_analysis;
CREATE POLICY "ai_insert" ON ai_analysis
FOR INSERT
TO authenticated
WITH CHECK (created_by = auth.uid() OR created_by IS NULL);

-- ============ 3. Revoke anon on all public tables ============
DO $$
DECLARE
  t text;
BEGIN
  FOR t IN
    SELECT tablename FROM pg_tables
    WHERE schemaname = 'public'
  LOOP
    EXECUTE format('REVOKE ALL ON public.%I FROM anon', t);
  END LOOP;
END $$;

-- ============ 4. Audit log: block client-forged inserts ============
REVOKE INSERT ON audit_log FROM authenticated;
DROP POLICY IF EXISTS "audit_insert" ON audit_log;
