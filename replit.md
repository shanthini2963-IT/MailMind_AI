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

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Frontend: React + Vite, Tailwind CSS, shadcn/ui, Recharts, wouter
- API: Express 5
- DB: PostgreSQL + Drizzle ORM
- AI: Gemini AI via Replit AI Integrations (`@workspace/integrations-gemini-ai`)
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

- `lib/api-spec/openapi.yaml` — OpenAPI contract (source of truth)
- `lib/db/src/schema/` — DB schema: `emails.ts`, `reports.ts`, `conversations.ts`, `messages.ts`
- `artifacts/api-server/src/routes/` — Express routes: `emails.ts`, `analytics.ts`, `reports.ts`, `ai.ts`
- `artifacts/mailmind/src/pages/` — Frontend pages: landing, login, dashboard, emails, analytics, reports, ai-assistant
- `artifacts/mailmind/src/components/` — Shared components: auth, layout, ui

## Architecture decisions

- Auth is simulated Microsoft SSO for demo purposes (sets `mailmind_auth` flag in localStorage). Replace with real Azure AD OAuth or Clerk for production.
- Gemini AI processes emails via a batch endpoint that classifies, summarizes, detects urgency/sentiment, and extracts action items in one prompt.
- Analytics are computed in-DB using SQL aggregations — no separate analytics store needed.
- Reports are persisted records that link to a `downloadUrl`. Real file generation (Excel/PDF) can be added later.
- `@google/genai` is externalized by esbuild, so it must be a direct dependency of `@workspace/api-server`.

## Product

MailMind AI lets enterprise teams:
1. Connect their email data and process it with Gemini AI (classify, summarize, prioritize)
2. View a real-time command center dashboard with KPI cards, urgency trends, and sentiment charts
3. Browse and search AI-enriched email insights with filters by category, urgency, department
4. Run analytics across categories, departments, and sentiment patterns
5. Generate and download reports (weekly analytics, escalations, department-specific)
6. Chat with an AI assistant that answers questions about email patterns using real data

## User preferences

- No emojis in the UI
- Enterprise/professional dark theme (navy/indigo palette)
- Data-dense but organized — Bloomberg Terminal meets modern SaaS

## Gotchas

- After OpenAPI spec changes, always run `pnpm --filter @workspace/api-spec run codegen`
- `@google/genai` must stay as a direct dependency of `@workspace/api-server` (it's externalized in esbuild)
- Auth is demo-only (localStorage flag) — not production-safe

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
