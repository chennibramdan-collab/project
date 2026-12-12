# Project memory

## Product intent & audience

- Web app with authentication and user profiles, built with Vite + React
- Uses Supabase for auth and likely data layer
- Has user types (e.g., `particulier`), suggesting role/user-category-based experience
- Primary UI language: Arabic (RTL)
- **Core feature: AI-powered building/property inspection** — users upload photos for analysis of defects (cracks, moisture, material degradation)
- Target audience likely property owners, inspectors, or maintenance professionals in Arabic/French-speaking region

## Brand personality & voice

- Assistant communicates with user in Arabic; code/UI likely Arabic-first
- Technical explanations mix Arabic with English terms (React, DOM, HMR, etc.)
- Transparency-valued: user explicitly requested honesty about whether AI is "real"
- Inspection results should be bilingual: **Arabic + French**

## Visual design & UX direction

- Auth flow: AuthPage as entry point with loading screen transition
- `StatusBadge` component renders status with icon (`<i></i>`) + text label
- Layout component wraps authenticated views
- Loading states guard auth transitions to avoid flash/race conditions
- Image upload and analysis results UI exists (current output is statistical, not vision-based)

## Decisions, constraints & rationale

- React 18 `createRoot` + Vite HMR: avoid synchronous state updates during mount
- `onAuthStateChange` `INITIAL_SESSION` event is ignored to prevent race with `getSession()`; `mounted` guard added
- Error Boundary added around auth/page rendering to prevent white-screen crashes
- DOM elements must be well-formed (`<i></i>`, not self-closing void syntax) to avoid React reconciliation errors
- `index.html` root container is empty (`<div id="root"></div>`) — no SSR/pre-rendered content
- **Current image analysis is pixel-color statistical heuristic, NOT real AI** — user aware and wants real vision model
- **Proposed approach: integrate Google Gemini Vision (free tier preferred)** for real image analysis
  - API key stored as project secrets, never in client code
  - Analysis routed through server-side function for security
  - Model given specialized building-inspection prompt (crack types, moisture, corrosion, severity)
  - Alternative providers: OpenAI GPT-4o, Anthropic Claude
- Build verified passing after fixes

## Open questions & assumptions

- Supabase project URL and key configuration assumed working (client deemed healthy)
- Full auth/user-type taxonomy not yet documented (only `particulier` seen)
- No `.bolt/prompt` present; all current context is inferred from debugging session
- **No AI vision API key configured yet** — user needs to provide Gemini key to proceed
- **No server-side function/edge function exists yet** for secure API proxying
- Detailed inspection report format and defect taxonomy not yet defined
- Unknown whether Supabase Edge Functions will be used for the server-side proxy