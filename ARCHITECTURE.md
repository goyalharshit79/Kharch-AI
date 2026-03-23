# KharchAI — Architecture & Workflow Guide

## The Big Picture

```
                    Google OAuth
                        |
    [User's Browser] ---+---> [Supabase Auth] ---> JWT Token
         |                                              |
         v                                              v
    +-----------+     REST API (JWT Auth)      +--------------+
    |  React    | <------------------------->  |   FastAPI     |
    |  (Vercel) |     /api/*                   |  (Cloud Run)  |
    +-----------+                              +--------------+
         |                                       |    |    |
         |  Direct (API Key)                     |    |    |
         +----> [Vertex AI / Gemini]             |    |    |
                (Chat Assistant only)            |    |    |
                                                 v    v    v
                                          [Supabase DB] [Vertex AI] [Razorpay]
                                           PostgreSQL    Gemini 3    Payments
```

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 19 + Vite 6 + Tailwind CSS 4 |
| Backend | FastAPI + Uvicorn (Python) |
| Database | Supabase (PostgreSQL + PostgREST + RLS) |
| Auth | Supabase Auth (Google OAuth 2.0 + JWT) |
| AI | Google Vertex AI (Gemini 3.0 Flash) |
| Payments | Razorpay Subscriptions API |
| MCP | FastMCP SDK (stdio + SSE transport) |
| Frontend Hosting | Vercel |
| Backend Hosting | GCP Cloud Run (Docker) |

---

## How Authentication Works

```
User clicks "Sign in with Google"
    |
    v
Supabase Auth handles Google OAuth
    |
    v
Returns: access_token (JWT), provider_token (Google), refresh_token
    |
    v
Frontend stores in localStorage:
  ee_token         → Supabase JWT (sent to backend as Bearer token)
  ee_user          → {id, email, name, avatar}
  ee_provider_token → Google access_token (for Gmail API)
    |
    v
Every API call: Authorization: Bearer <JWT>
    |
    v
Backend validates JWT:
  - ES256 → fetches Supabase JWKS public key
  - HS256 → uses SUPABASE_JWT_SECRET
  - Extracts user_id from JWT "sub" claim
    |
    v
If 401 → Frontend auto-refreshes token via Supabase SDK → retries
```

---

## API Layer (11 Routers)

```
Client                              Server                          Database
------                              ------                          --------

fetchWithAuth('/dashboard')  →  /api/dashboard (require_plus)  →  transactions table
fetchWithAuth('/transactions') → /api/transactions (require_plus) → transactions table
fetchWithAuth('/categories')  →  /api/categories (require_plus) →  categories table
fetchWithAuth('/profile')     →  /api/profile (get_current_user) → profiles table
fetchWithAuth('/email-sync')  →  /api/email-sync (require_plus) →  ai_processing_jobs
fetchWithAuth('/intelligence') → /api/intelligence (require_pro) → ai_weekly_insights
fetchWithAuth('/assistant')   →  /api/assistant (require_pro)   →  Vertex AI → DB
fetchWithAuth('/report')      →  /api/report (require_pro)      →  Vertex AI → DB
fetchWithAuth('/subscription') → /api/subscription (auth only)  →  subscriptions table
fetchWithAuth('/auth/me')     →  /api/auth (auth only)          →  profiles table
fetchWithAuth('/admin')       →  /api/admin (admin UUID check)  →  all tables
```

**Plan Enforcement (FastAPI Dependencies):**
```python
# Any endpoint can be gated by swapping the dependency:
async def list_transactions(plan: PlanInfo = Depends(require_plus)):
    user_id = plan.user_id  # extracted from JWT + plan check in one step

# Hierarchy: trial(Pro-level) > pro > plus > locked
# Trial = 7 days of Pro access from first signup
```

---

## Email Sync Pipeline

```
1. User clicks "Sync Emails"
        |
2. Frontend gets fresh Google access token
   (3 fallback strategies: Supabase refresh → server refresh → stale token)
        |
3. POST /api/email-sync {access_token, days_back: 7}
        |
4. Backend creates job row (status: pending) → returns job_id
        |
5. Background task starts: run_email_sync()
        |
   +----+----+
   |         |
   v         v
6. Fetch emails from Gmail API     7. Frontend polls /email-sync/status
   (bank sender filter)               every 2 seconds
        |
8. Deduplicate against processed_emails table
        |
9. Batch emails (10 per batch) → Vertex AI parse_email_batch()
   AI extracts: merchant, amount, date, category, payment_method
        |
10. For each transaction:
    - Look up category_id from categories table
    - Check for duplicates (merchant + amount + date)
    - INSERT into transactions table
    - Record gmail_message_id in processed_emails
        |
11. Update job → status: complete
        |
12. Frontend detects complete → Dashboard auto-refreshes
```

---

## AI Features (5 Capabilities)

### 1. Email Parsing (Vertex AI)
- Batch of 10 emails → single Vertex AI call
- Extracts structured transaction data from bank notification emails
- Confidence threshold: 0.5 (skip low-confidence)

### 2. Weekly Insights (Vertex AI → Cached)
- Generates: summary, key spending driver, recommendation
- Cached per Monday in `ai_weekly_insights` table
- Auto-regenerates when stale

### 3. Spending Projections (Vertex AI)
- Forecasts 7/15/30 days based on historical patterns
- Detects day-of-week patterns, recurring expenses
- Fallback: moving average if AI fails

### 4. Chat Assistant (Direct Vertex AI from Frontend)
- Frontend calls Vertex AI directly (API key, not through backend)
- Gemini with 14 function declarations (tools)
- Function execution happens client-side (calls backend APIs)
- Multi-turn: function results sent back to Gemini for final response

```
User: "How much did I spend on food?"
    → Gemini returns: functionCall(search_transactions, {category: "Dining"})
    → Frontend executes: fetchWithAuth('/transactions?category=Dining')
    → Frontend sends result back as FunctionResponse
    → Gemini: "You spent ₹4,250 on Dining this month..."
```

### 5. Custom Reports (Vertex AI)
- Freeform markdown + chart specs (bar, pie, line, etc.)
- Generated via /api/report/generate
- Cached alongside weekly insights

---

## Monetization System

### Tier Structure
```
Trial (7 days)  →  Pro-level access  →  Expires  →  Locked
                                                        |
                                                  PlanRequiredModal
                                                   /            \
                                              Get Plus        Get Pro
                                              ₹300/mo        ₹500/mo
                                              ₹3000/yr       ₹5000/yr
```

### Feature Access Matrix
| Feature | Plus | Pro | Trial |
|---------|------|-----|-------|
| Email Sync | ✅ | ✅ | ✅ |
| Dashboard | ✅ | ✅ | ✅ |
| Ledger | ✅ | ✅ | ✅ |
| Categories | ✅ | ✅ | ✅ |
| AI Insights | ❌ | ✅ | ✅ |
| Chat Assistant | ❌ | ✅ | ✅ |
| Projections | ❌ | ✅ | ✅ |
| Reports | ❌ | ✅ | ✅ |
| MCP Server | ❌ | ✅ | ✅ |

### Razorpay Flow
```
1. User clicks "Get Pro" → POST /api/subscription/create
2. Backend creates Razorpay subscription → returns sub_id + key
3. Frontend opens Razorpay checkout modal (on-site)
4. User pays → Razorpay sends webhook → POST /api/subscription/webhook
5. Backend verifies HMAC-SHA256 signature
6. Updates: subscriptions table + profiles.tier + payment_events audit
7. Frontend polls /subscription/status → detects active → unlocks features
```

---

## MCP Server (AI Integration)

Makes KharchAI usable from Claude Desktop or any MCP-compatible AI.

```
Claude Desktop / AI Client
    |
    | stdio or SSE
    v
mcp_server.py (FastMCP)
    |
    | Same auth (JWT) + same plan checks
    v
Supabase DB (via PostgREST)
```

**15 Tools:** authenticate, get_profile, list/add/update/delete transactions,
search_transactions, get_dashboard, get_spending_by_category, get_categories,
sync_emails, get_sync_status, get_ai_insights, get_spending_projections

---

## Database Schema (9 Tables)

```
profiles ←────── auth.users (Supabase managed)
  │  tier, trial_started_at, trial_ends_at, plan_billing, plan_renews
  │
  ├── transactions (user's expenses)
  │     merchant, amount, category_id → categories, date, payment_method, bank_name
  │
  ├── categories (18 preset: Dining, Travel, Shopping, etc.)
  │
  ├── ai_processing_jobs (email sync progress tracking)
  │     status: pending → fetching_emails → processing → complete/failed
  │
  ├── processed_emails (dedup: gmail_message_id per user)
  │
  ├── ai_weekly_insights (cached AI analysis + projections + reports)
  │     One row per user, refreshed weekly
  │
  ├── subscriptions (Razorpay subscription records)
  │     plan, billing_cycle, status, razorpay_subscription_id, period dates
  │
  └── payment_events (immutable payment audit trail)
        razorpay_payment_id, event_type, amount_paise, full payload
```

**All tables have Row-Level Security (RLS):**
- Users can only read/write their own data
- Backend uses service_role key (bypasses RLS)

---

## Frontend Architecture

### Routing
```
/ → redirect to /dashboard (if auth) or /landing (if not)

/landing → Landing.jsx (public, marketing + sign in)

Protected (requires auth):
  /dashboard     → Dashboard.jsx (charts, KPIs, sync button)
  /ledger        → Ledger.jsx (transaction table, CRUD)
  /intelligence  → AiReport.jsx (insights, projections, reports)
  /profile       → Profile.jsx (user info, subscription management)
  /admin         → Admin.jsx (admin-only user management)
```

### State Management (3 Contexts)
```
<SubscriptionProvider>  → plan tier, isPlus, isPro, isLocked, daysLeft
<EmailSyncContext>      → sync state, progress, triggerSync(), onComplete listeners
<ToastContext>          → global toast notifications
```

### Key Components
```
Layout.jsx              → App shell: sidebar nav, topbar, assistant sidebar
AssistantSidebar.jsx    → Chat interface (direct Vertex AI calls)
PlanRequiredModal.jsx   → Shown when subscription expired/locked
SubscriptionModal.jsx   → Razorpay checkout flow
InitialSyncModal.jsx    → First-login email sync prompt
TrialBanner.jsx         → "X days left in trial" banner
AddTransactionModal.jsx → Transaction create/edit form
```

### API Client (api.js)
```
fetchWithAuth(endpoint, options)
  → Adds Bearer token
  → Auto-refreshes on 401
  → Retries on 429/5xx with exponential backoff
  → Throws PlanError on 403 (PRO_REQUIRED / PLAN_REQUIRED)
  → Throws AuthError on unrecoverable 401
```

---

## Environment Variables

### Frontend (Vercel)
```
VITE_SUPABASE_URL          → Supabase project URL
VITE_SUPABASE_ANON_KEY     → Supabase public anon key
VITE_API_BASE_URL           → Backend URL (Cloud Run)
VITE_VERTEX_API_KEY         → Google API key (for chat assistant)
VITE_VERTEX_MODEL           → Gemini model name
```

### Backend (Cloud Run)
```
# App
ENV, HOST, PORT, ALLOWED_ORIGINS

# Supabase
SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, SUPABASE_JWT_SECRET

# Vertex AI
VERTEX_AI_PROJECT_ID, VERTEX_AI_LOCATION, VERTEX_AI_MODEL

# Google OAuth (for server-side token refresh)
GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET

# Razorpay
RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, RAZORPAY_WEBHOOK_SECRET
RAZORPAY_PLAN_PLUS_MONTHLY, RAZORPAY_PLAN_PLUS_YEARLY
RAZORPAY_PLAN_PRO_MONTHLY, RAZORPAY_PLAN_PRO_YEARLY
```

---

## File Map

```
Expense_tracker/
├── client/
│   ├── src/
│   │   ├── App.jsx                    # Router + auth state + providers
│   │   ├── pages/
│   │   │   ├── Landing.jsx            # Marketing + sign in
│   │   │   ├── Dashboard.jsx          # Charts + KPIs
│   │   │   ├── Ledger.jsx             # Transaction table
│   │   │   ├── AiReport.jsx           # AI insights + reports
│   │   │   ├── Profile.jsx            # User settings + subscription
│   │   │   └── Admin.jsx              # Admin panel
│   │   ├── components/
│   │   │   ├── Layout.jsx             # App shell
│   │   │   ├── AssistantSidebar.jsx   # Chat AI
│   │   │   ├── PlanRequiredModal.jsx  # Paywall
│   │   │   ├── SubscriptionModal.jsx  # Razorpay checkout
│   │   │   └── ...                    # Other UI components
│   │   ├── contexts/
│   │   │   ├── SubscriptionContext.jsx
│   │   │   ├── EmailSyncContext.jsx
│   │   │   └── ToastContext.jsx
│   │   └── lib/
│   │       ├── api.js                 # HTTP client + auth + retry
│   │       ├── assistantTools.js      # Chat function implementations
│   │       ├── emailSync.js           # Gmail sync helpers
│   │       └── supabase.js            # Supabase client init
│   ├── package.json
│   ├── vite.config.js
│   └── vercel.json
│
├── server/
│   ├── main.py                        # FastAPI app + middleware
│   ├── settings.py                    # All env vars
│   ├── routers/
│   │   ├── auth.py                    # /api/auth (JWT + /me)
│   │   ├── transactions.py            # /api/transactions (CRUD)
│   │   ├── categories.py              # /api/categories
│   │   ├── profile.py                 # /api/profile
│   │   ├── dashboard.py               # /api/dashboard
│   │   ├── email_sync.py              # /api/email-sync
│   │   ├── intelligence.py            # /api/intelligence
│   │   ├── assistant.py               # /api/assistant
│   │   ├── report.py                  # /api/report
│   │   ├── subscription.py            # /api/subscription + webhook
│   │   └── admin.py                   # /api/admin
│   ├── core/
│   │   ├── auth.py                    # JWT validation
│   │   ├── database.py                # Supabase client
│   │   ├── plans.py                   # Plan enforcement
│   │   └── schemas.py                 # Pydantic models
│   ├── ai/
│   │   ├── vertex.py                  # Vertex AI client + retry
│   │   └── prompts.py                 # System prompts
│   ├── services/
│   │   ├── pipeline.py                # Email sync pipeline
│   │   └── gmail.py                   # Gmail API client
│   ├── mcp_server.py                  # MCP server (stdio + SSE)
│   ├── migrations/                    # SQL schema migrations (001-009)
│   ├── requirements.txt
│   └── Dockerfile
│
└── ARCHITECTURE.md                    # This file
```
