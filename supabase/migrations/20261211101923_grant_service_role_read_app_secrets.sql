/*
# Allow edge functions to read the app_secrets table

1. Purpose
- The `analyze-building` edge function needs to read the Gemini API key
  stored in the `app_secrets` table at runtime.
- `service_role` bypasses RLS but NOT column grants, so a SELECT grant
  is required or the query fails with 42501.

2. Security
- Grants SELECT on `app_secrets` to `service_role` only.
- No grants to anon or authenticated: regular users can never read secrets.
- RLS stays enabled on `app_secrets`.
*/

GRANT SELECT ON app_secrets TO service_role;