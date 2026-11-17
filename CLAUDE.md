# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

KharchAI is a full-stack AI-powered expense tracking SaaS. Separate client (React/Vite on Vercel) and server (FastAPI on GCP Cloud Run) directories — not a monorepo tool like Nx.

## Development Commands

### Client (`client/`)
```bash
npm run dev          # Vite dev server on port 3000
npm run build        # Production build to dist/
npm run preview      # Preview production build
```

### Server (`server/`)
```bash
pip install -r requirements.txt              # Install dependencies
uvicorn main:app --reload --port 8000        # Dev server with hot reload
```
Server tests: `python -m pytest tests` (rules parser). Mobile app: see `mobile/` (`npm test`, `npm run typecheck`).

## Architecture

```
React 19 (Vercel) <--REST/JWT--> FastAPI (Cloud Run) <--> Supabase (PostgreSQL)
                                                     <--> Vertex AI (Gemini)
                                                     <--> Razorpay (payments)
```

- **Auth**: Google OAuth via Supabase Auth. Frontend stores JWT in localStorage (`ee_token`). Backend validates JWT (ES256 via JWKS or HS256 via secret) in `server/core/auth.py` using FastAPI `Depends()`.
- **Database**: Supabase PostgreSQL accessed via PostgREST client (`postgrest` package), NOT an ORM. All tables have Row-Level Security. Backend uses `service_role` key to bypass RLS.
- **AI**: Vertex AI / Gemini Enterprise Agent Platform (Gemini models) for insights, reports, email parsing, and chat. Client in `server/ai/vertex.py` (with exponential-backoff retry for rate limits), prompts in `server/ai/prompts.py`. Separate model env vars for general / reports / chat. Email parsing is rules-first (`server/services/rules_parser.py`, tests in `server/tests`); only alerts the rules can't read go to Gemini. The web chat assistant streams through `POST /api/assistant/chat/stream` (no API key in the browser); per-user daily AI caps live in `server/core/usage.py` (migration 016).
- **Payments**: Razorpay subscriptions with webhook handling. Three tiers: Trial (free), Plus, Pro. Trial users get pro-level access during the trial window (`PLAN_HIERARCHY` in `server/core/plans.py`), with a 1-hour grace period after expiry.
- **MCP**: FastMCP server in `server/mcp_server.py`. Supports stdio, SSE, and a hosted multi-user mode (token-based auth, gated by `MCP_HOSTED`).

## Key Patterns

- **Plan gating**: Backend routes use `require_plus` / `require_pro` dependencies from `server/core/plans.py` to enforce subscription tiers.
- **API client**: `client/src/lib/api.js` has `fetchWithAuth()` with auto-retry on 429/5xx, auto-refresh JWT on 401, and custom error classes (`AuthError`, `PlanError`).
- **State**: Three React contexts — `SubscriptionContext`, `EmailSyncContext`, `ToastContext`.
- **Routing**: React Router 7 in `client/src/App.jsx`. All routes except landing and legal pages are wrapped in `ProtectedRoute`.
- **Migrations**: Sequential SQL files in `server/migrations/` (001–012). Applied manually against Supabase.

## Environment

Both `client/.env.example` and `server/.env.example` exist. Key variables:
- Client: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_API_BASE_URL`
- Server: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_JWT_SECRET` (plus `SUPABASE_JWT_ALGORITHM`, `SUPABASE_JWT_AUDIENCE`), `VERTEX_AI_PROJECT_ID`, `VERTEX_AI_LOCATION`, `VERTEX_AI_MODEL`, `VERTEX_AI_REPORT_MODEL`, `VERTEX_AI_CHAT_MODEL`, `GOOGLE_CLIENT_*`, `RAZORPAY_*`, `ALLOWED_ORIGINS`, `HOST`, `PORT`, `ENV`, `MCP_HOSTED`, `MCP_BASE_URL`

## Deployment

- **Frontend**: Vercel (config in `client/vercel.json`), SPA rewrites to `index.html`
- **Backend**: Docker → GCP Cloud Run (`server/Dockerfile`, Python 3.11-slim, non-root user)
