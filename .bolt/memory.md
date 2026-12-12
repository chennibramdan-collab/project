# Project memory

## Product intent & audience

- **BinaScan**: bilingual (Arabic RTL / French LTR) AI-powered building pathology inspection platform, Vite + React, Supabase backend
- Users upload building photos for defect analysis (cracks, moisture, degradation); AI results require human professional validation
- Audience: property owners, buyers, technicians, engineers, managers, companies, admins (7 roles in RBAC taxonomy)
- Target region: Arabic/French-speaking (likely North Africa / Maghreb); primary UI language Arabic, reports bilingual AR+FR

## Brand personality & voice

- Arabic-first UI, French secondary; centralized translation system with functioning language switcher
- Honesty and transparency: no fake AI results, no hidden errors, explicit "not configured" messaging

## Visual design & UX direction

- `StatusBadge` (icon `<i></i>` + label); Layout wrapper for authenticated views; AuthPage with loading transition
- Loading states guard auth transitions; Error Boundary prevents white-screen crashes
- Responsive: mobile nav, adapted sidebar/tables, touch-friendly, no horizontal overflow
- Accessibility: labels, contrast, keyboard nav, visible focus, alt text, clear errors
- Report view: professional BinaScan-branded page with building/defect data, print/save-PDF via print window, persistent disclaimer "preliminary report, not certified advice"
- Maps via Leaflet; dashboards must use real data only

## Decisions, constraints & rationale

- React 18 `createRoot` + Vite HMR: no synchronous state updates during mount; ignore `onAuthStateChange` `INITIAL_SESSION` to avoid race with `getSession()`; `mounted` guard
- DOM elements well-formed (`<i></i>`, not self-closing)
- **AI**: real Gemini Vision via deployed server-side edge function reading key from `app_secrets` table (key name: `gemini_api_key`) — never in client code. When unconfigured: honest message + manual classification form writing to DB for professional review. No simulated AI, no fabricated results, no paid services/subscriptions
- **RBAC hardening (done)**: self-promotion to admin blocked (any "admin" signup request downgrades to normal user); admin cannot disable self; last active admin protected; report signature restricted (no signing rejected/already-signed reports) — all audit-logged
- **Storage (done)**: fully private defect-photo bucket, zero public access; image access policies mirror building-level permissions
- Analysis edge functions deployed; `app_secrets` table exists with grants
- RLS never bypassed; audit log immutable by ordinary users; secrets never exposed; `.env.example` without secrets required
- Phased development (1–15) with security priority; `npm run build` is the accepted verification gate (known non-blocking pre-existing `tsc` errors in untouched files; one duplicate translation key warning)
- Audit history: backdoor `seed-test-data` function, anon write grants, `ai_analysis` vs `ai_results` mismatch, forgeable audit log — previously found; mitigations in progress
- Existing assets: 136-item pathology catalog (AR+FR, 15 categories), 16 tables with RLS, full role system, race-free auth

## Open questions & assumptions

- **Undefined business rules — never invent; surface as configurable settings for owner validation**: building fields, photo count limits, file size, share duration/revocation, deletion rights, cancellation/editing rules, auto-share conditions, defect closure, priority criteria, signature conditions, retention, V1 scope
- Remaining unbuilt: image upload UI, Leaflet maps, notifications, building sharing, before/after comparison, expert unit, expanded dashboards, repair-proof upload, reminders, human AI validation with history, real engineer stats, functional admin settings
- Business-rule-dependent phases (12+) blocked awaiting owner decisions
- Detailed report format and severity taxonomy not finalized
- Auth/user-type taxonomy beyond the 7 roles incomplete
- Assumed Supabase project config healthy
- No `.bolt/prompt` present; all context inferred from sessions