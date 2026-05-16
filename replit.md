# MailMind AI

An enterprise email intelligence platform that transforms unstructured Outlook email communication into actionable business intelligence using Gemini AI.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 8080)
- `pnpm --filter @workspace/mailmind run dev` — run the frontend (port 24622)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string
- Required env: `AI_INTEGRATIONS_GEMINI_BASE_URL`, `AI_INTEGRATIONS_GEMINI_API_KEY` — Gemini AI integration
- Required env: `AZURE_CLIENT_ID` / `CLIENT_ID`, `AZURE_TENANT_ID` / `TENANT_ID`, `AZURE_CLIENT_SECRET` / `CLIENT_SECRET` — Microsoft OAuth
- Optional env: `REDIRECT_URI` — OAuth callback URL (auto-detected from request host if omitted)
- Required env: `SESSION_SECRET` — express-session secret

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Frontend: React + Vite, Tailwind CSS, shadcn/ui, Recharts, wouter
- API: Express 5 + express-session
- DB: PostgreSQL + Drizzle ORM
- AI: Gemini AI via Replit AI Integrations (`@workspace/integrations-gemini-ai`)
- Excel export: exceljs (server-side .xlsx generation)
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

- `lib/api-spec/openapi.yaml` — OpenAPI contract (source of truth)
- `lib/db/src/schema/` — DB schema: `emails.ts` (includes `outlook_id`), `reports.ts`, `conversations.ts`, `messages.ts`
- `artifacts/api-server/src/routes/` — Express routes: `auth.ts`, `emails.ts`, `analytics.ts`, `reports.ts`, `ai.ts`, `outlook.ts`
- `artifacts/mailmind/src/pages/` — Frontend pages: landing, login, dashboard, emails, analytics, reports, ai-assistant
- `artifacts/mailmind/src/components/` — Shared components: `auth.tsx` (OAuth-based), `layout.tsx`, ui

## Architecture decisions

- **Auth**: Real Microsoft OAuth 2.0 Authorization Code flow. `/api/auth/login` redirects to Microsoft, `/api/auth/callback` exchanges token and stores user in `express-session`. Supports `CLIENT_ID`/`AZURE_CLIENT_ID` dual naming.
- **Outlook sync**: Uses delegated token from session (if user is OAuth logged in) or falls back to client credentials flow. Fetches unread emails first, then read emails, up to the requested limit. Deduplicates by `outlook_id`.
- **Excel export**: Real `.xlsx` files generated server-side via `exceljs` at `GET /api/emails/export.xlsx` — includes colored urgency/sentiment cells, auto-filter, alternating rows.
- **AI Insights**: `GET /api/analytics/insights` — Gemini analyzes email stats and recent summaries to produce 4 executive-level insights (trend, recurring issues, dept activity, escalation analysis) with severity levels.
- **Draft Reply**: `POST /api/emails/:id/draft-reply` — Gemini generates a professional enterprise reply draft for any email. Shown in the email detail panel with copy and regenerate buttons.
- **Analytics**: Computed in-DB using SQL aggregations — no separate analytics store.
- **Gemini model**: `gemini-3-flash-preview` for all AI calls.
- `@google/genai` is externalized by esbuild, so it must be a direct dependency of `@workspace/api-server`.

## Product

MailMind AI lets enterprise teams:
1. Sign in with real Microsoft OAuth SSO — session-based, tokens stored server-side
2. Sync their real Outlook inbox (unread emails first) directly into MailMind
3. Process emails with Gemini AI (classify, summarize, prioritize, extract action items)
4. View a real-time command center dashboard with KPI cards, AI Insights cards, urgency trends, and sentiment charts
5. Browse and search AI-enriched email insights with filters; click any email to see full detail with AI summary, action items, and AI-generated reply draft
6. Run analytics across categories, departments, and sentiment patterns
7. Generate reports and download real Excel (.xlsx) files with all email intelligence data
8. Chat with an AI assistant that answers questions about email patterns using real data

## User preferences

- No emojis in the UI
- Enterprise/professional dark theme (navy/indigo palette)
- Data-dense but organized — Bloomberg Terminal meets modern SaaS

## Gotchas

- After OpenAPI spec changes, always run `pnpm --filter @workspace/api-spec run codegen`
- `@google/genai` must stay as a direct dependency of `@workspace/api-server` (it's externalized in esbuild)
- New AI endpoints (insights, draft-reply) use direct `fetch()` on the frontend — not generated hooks — to avoid codegen churn
- Azure AD app needs `Mail.Read` + `User.Read` Delegated permissions with admin consent for OAuth flow; needs `Mail.Read` Application permission for client credentials sync

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
