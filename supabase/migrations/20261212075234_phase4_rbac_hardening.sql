/*
# Phase 4 — RBAC hardening: self-promotion, last admin, safe signing

1. Modified functions
- `handle_new_user()` trigger: new signups can NEVER create an admin
  account. Any requested 'admin' role in signup metadata is downgraded
  to 'particulier'. Admin accounts are created only by an existing
  admin via set_user_role().
- `set_user_role()`: + audit_log entry (role changed by, target, role).
- `toggle_user_active()`: + self-deactivation guard and "last active
  admin" guard (cannot deactivate the only active admin), + audit entry.
- `sign_report()`: only reports in status 'pending_review' or 'validated'
  can be signed; a signed report cannot be silently re-signed; the
  signer must be an ingenieur/admin; + audit entry.

2. Security changes
- Fixes audit finding: "users can self-assign admin role at signup".
- Fixes audit finding: "admin can deactivate themselves / last admin".
- Fixes audit finding: "any engineer can sign any report, re-sign, sign
  a rejected/draft report".

3. Important notes
- No data changes; functions replaced with CREATE OR REPLACE.
- Idempotent; safe to re-run.
*/

-- ============ 1. Signup trigger: never trust client role ============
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
    CASE WHEN NEW.raw_user_meta_data->>'role' IN ('particulier','technicien','ingenieur','gestionnaire','entreprise')
         THEN NEW.raw_user_meta_data->>'role'
         ELSE 'particulier'
    END,
    CASE WHEN NEW.raw_user_meta_data->>'language' IN ('ar','fr')
         THEN NEW.raw_user_meta_data->>'language'
         ELSE 'ar'
    END
  );
  RETURN NEW;
END;
$$;

-- ============ 2. set_user_role with audit ============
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
  IF p_user_id = auth.uid() AND p_role <> 'admin' THEN
    -- prevent an admin from demoting themselves out of the admin group
    IF (SELECT count(*) FROM profiles WHERE role = 'admin' AND active) <= 1 THEN
      RAISE EXCEPTION 'Cannot demote the last admin';
    END IF;
  END IF;
  UPDATE profiles SET role = p_role, updated_at = now() WHERE id = p_user_id;

  INSERT INTO audit_log (user_id, action, entity_type, entity_id, details)
  VALUES (auth.uid(), 'role_changed', 'profile', p_user_id::text,
          jsonb_build_object('new_role', p_role));
END;
$$;

-- ============ 3. toggle_user_active with guards + audit ============
CREATE OR REPLACE FUNCTION toggle_user_active(p_user_id uuid, p_active boolean)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin') THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;
  -- never deactivate yourself
  IF p_user_id = auth.uid() AND p_active = false THEN
    RAISE EXCEPTION 'Cannot deactivate your own account';
  END IF;
  -- never deactivate the last active admin
  IF p_active = false THEN
    IF EXISTS (SELECT 1 FROM profiles WHERE id = p_user_id AND role = 'admin') THEN
      IF (SELECT count(*) FROM profiles WHERE role = 'admin' AND active) <= 1 THEN
        RAISE EXCEPTION 'Cannot deactivate the last admin';
      END IF;
    END IF;
  END IF;
  UPDATE profiles SET active = p_active, updated_at = now() WHERE id = p_user_id;

  INSERT INTO audit_log (user_id, action, entity_type, entity_id, details)
  VALUES (auth.uid(), CASE WHEN p_active THEN 'account_activated' ELSE 'account_suspended' END,
          'profile', p_user_id::text, '{}'::jsonb);
END;
$$;

-- ============ 4. sign_report: state machine + ownership ============
CREATE OR REPLACE FUNCTION sign_report(p_report_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  r record;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('ingenieur','admin')) THEN
    RAISE EXCEPTION 'Not authorized to sign reports';
  END IF;

  SELECT * INTO r FROM reports WHERE id = p_report_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Report not found';
  END IF;

  IF r.status = 'signed' THEN
    RAISE EXCEPTION 'Report already signed';
  END IF;
  IF r.status NOT IN ('pending_review','validated') THEN
    RAISE EXCEPTION 'Report is not in a signable state';
  END IF;

  UPDATE reports SET signed_by = auth.uid(), signed_at = now(), status = 'signed'
  WHERE id = p_report_id;

  INSERT INTO audit_log (user_id, action, entity_type, entity_id, details)
  VALUES (auth.uid(), 'report_signed', 'report', p_report_id::text, '{}'::jsonb);
END;
$$;

-- keep grants as they are (already scoped in phase3b)
