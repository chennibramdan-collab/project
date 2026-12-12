/*
# Phase 3b — Harden SECURITY DEFINER function execution

1. Security changes
- `is_admin()`, `get_current_role()`: used only inside RLS policies.
  Revoke EXECUTE from PUBLIC, anon and authenticated — no direct RPC needed.
  Policies keep working: they do not require the caller to hold EXECUTE.
- `handle_new_user()`: auth trigger function, never called via RPC.
  Revoke EXECUTE from PUBLIC, anon and authenticated.
- `set_user_role()`, `toggle_user_active()`, `sign_report()`:
  admin/engineer RPCs used by the dashboard after sign-in.
  Revoke from PUBLIC and anon; keep EXECUTE for authenticated.
  (Role checks remain inside each function.)

2. Important notes
- Idempotent; no data changes.
- The `app_secrets` "RLS enabled, no policy" advisory is intentional:
  only service_role (bypassing RLS via grants) reads it server-side.
*/

REVOKE EXECUTE ON FUNCTION public.is_admin() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.get_current_role() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;

REVOKE EXECUTE ON FUNCTION public.set_user_role(uuid, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.toggle_user_active(uuid, boolean) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.sign_report(uuid) FROM PUBLIC, anon;
