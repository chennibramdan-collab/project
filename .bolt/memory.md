# Project memory

## Product intent & audience

- **BinaScan**: bilingual (Arabic RTL / French LTR) AI-powered building pathology inspection platform, Vite + React, Supabase backend
- Users upload building photos for defect analysis (cracks, moisture, degradation); AI results require human professional validation
- Audience: property owners, buyers, technicians, engineers, managers, companies, admins (7 roles in RBAC taxonomy)
- Target region: Arabic/French-speaking (likely North Africa / Maghreb)
- Primary UI language: Arabic (assistant communicates in Arabic); inspections/reports bilingual Arabic + French

## Brand personality & voice

- Arabic-first UI, French secondary; never mix languages in the same label where a translation exists
- Centralized translation system with language switcher that actually re-renders the UI
- Honesty and transparency valued: no fake AI results, no untested features claimed as done, errors shown not hidden

## Visual design & UX direction

- `StatusBadge` component (icon `<i></i>` + text label); Layout wrapper for authenticated views; AuthPage entry with loading-screen transition
- Loading states guard auth transitions; Error Boundary prevents white-screen crashes
- Responsive across desktop/tablet/mobile: mobile nav, adapted sidebar, adapted tables, touch-friendly buttons, no horizontal overflow
- Accessibility: labels, contrast, keyboard nav, visible focus, alt text, understandable error messages
- Maps via Leaflet; PDF report generation; dashboards must use real data only

## Decisions, constraints & rationale

- React 18 `createRoot` + Vite HMR: no synchronous state updates during mount
- Ignore `onAuthStateChange` `INITIAL_SESSION` to prevent race with `getSession()`; `mounted` guard in place
- DOM elements must be well-formed (`<i></i>`, not self-closing)
- **AI**: real Gemini Vision (free tier) via server-side/edge function; API key in project secrets/`app_secrets` table, never in client code. Alternative providers: GPT-4o, Claude. Fallback: manual classification form when AI unconfigured
- No paid services, no subscriptions, no simulated AI, no fabricated technical results
- RLS must never be bypassed or given excessive permissions; audit log entries immutable by ordinary users; secrets never exposed; `.env.example` without secrets required
- Development by mandatory phases 1–15 (audit → DB → auth/RBAC → UI → buildings → inspections → pathology catalog → AI → human validation → reports → experts/notifications → dashboards → tests → docs); never skip blocking errors
- Build passing; one non-blocking duplicate translation key warning
- Audit found: unprotected `seed-test-data` function (backdoor), missing `app_secrets` table, `ai_analysis` vs `ai_results` table mismatch, anon write grants, forgeable audit log, engineers can sign any report, users can self-assign admin role, real errors hidden everywhere
- Existing assets to keep: 136-item pathology catalog (AR+FR) with 15 categories, 16 tables with RLS enabled, real Gemini analysis function in code (unpublished, no key), full role system, race-free auth
- Features not yet built: image upload UI, PDF export, Leaflet maps, notifications, building sharing, before/after comparison, manual classification form, reminders, human AI validation with history, repair-proof upload (companies), real engineer stats, functional admin settings

## Open questions & assumptions

- **Explicitly undefined business rules — never invent; surface as configurable settings for project owner validation**: required building fields, min photo count, max file size, share duration, revocation conditions, deletion rights, cancellation of submitted inspections, editing validated reports, auto-report sharing conditions, who can close a defect, priority criteria, signature conditions, data retention, V1 mandatory features
- No Gemini API key configured yet; analysis edge function not deployed
- Auth/user-type taxonomy details beyond the 7 roles still incomplete
- Detailed inspection report format and defect severity taxonomy not finalized
- Assumed Supabase project config healthy
- No `.bolt/prompt` present; all context inferred from sessions