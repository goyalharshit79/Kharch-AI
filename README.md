# KharchAI

**AI-powered expense tracking for India.** KharchAI automatically pulls transactions from your Gmail (30+ Indian banks, UPI apps, wallets), categorizes them with AI, and gives you weekly insights, spending projections, and a smart chat assistant — all in one dashboard.

> *"Kharch"* means *expenditure* in Hindi. KharchAI is your financial command center — it knows where your money went.

---

## Features

### Core
- **Gmail Auto-Sync** — Scans emails from HDFC, ICICI, SBI, Axis, Kotak, PNB, Google Pay, PhonePe, Paytm, CRED, Amazon Pay, and more. Extracts real transactions, skips OTPs and marketing emails.
- **AI Categorization** — Every transaction is automatically tagged (Food, Transport, Shopping, Bills, etc.) using Google's Gemini models.
- **Dashboard** — Spending trends, category breakdown, monthly comparisons, and KPI cards.
- **Ledger** — Full transaction history with search, filter, sort, and manual entry.

### AI-Powered (Pro)
- **Weekly Insights** — Auto-generated spending analysis with actionable recommendations.
- **Spending Projections** — 7/15/30-day forecasts based on your spending patterns.
- **Chat Assistant** — Natural language interface with function calling. Ask questions, add transactions, trigger syncs, get analysis — all through chat.
- **Custom Reports** — Freeform AI-generated reports on any topic ("How much did I spend on food this month vs last?").
- **MCP Server** — Expose KharchAI as a Model Context Protocol server for Claude Desktop or any MCP-compatible client.

### Platform
- **Google OAuth** — One-click sign in with Google.
- **7-Day Free Trial** — Full Pro access from day one, no credit card required.
- **Razorpay Subscriptions** — Recurring billing with webhook verification, mid-cycle plan changes, and tamper-proof server-side enforcement.
- **Admin Console** — Platform management, user oversight, and manual tier assignment.

---

## Architecture

```
KharchAI/
├── client/                 React 19 + Vite + Tailwind CSS
│   ├── src/
│   │   ├── pages/          Dashboard, Ledger, AiReport, Profile, Admin, Landing
│   │   ├── components/     Layout, Modals, Assistant, Subscription UI
│   │   ├── contexts/       Subscription, EmailSync, Toast
│   │   └── lib/            API client, Supabase init, email sync utils
│   ├── .env.example
│   └── package.json
│
├── server/                 FastAPI + Python 3.11+
│   ├── routers/            11 API routers
│   │   ├── auth.py         Login, /me endpoint
│   │   ├── transactions.py CRUD transactions
│   │   ├── categories.py   Category listing
│   │   ├── profile.py      User profile read/update
│   │   ├── dashboard.py    Spending metrics, trends, projections
│   │   ├── email_sync.py   Gmail sync trigger & polling
│   │   ├── intelligence.py Weekly insights generation
│   │   ├── assistant.py    AI chat with function calling
│   │   ├── report.py       Freeform AI reports
│   │   ├── subscription.py Razorpay plans, webhooks, billing
│   │   └── admin.py        Admin-only user management
│   ├── core/
│   │   ├── auth.py         JWT verification (HS256 + ES256)
│   │   ├── database.py     Supabase PostgREST client
│   │   ├── plans.py        Plan enforcement (trial/plus/pro)
│   │   └── schemas.py      Pydantic models
│   ├── ai/
│   │   ├── vertex.py       Vertex AI client with retry/backoff
│   │   └── prompts.py      System prompts for all AI features
│   ├── services/
│   │   └── pipeline.py     Email parsing + transaction creation
│   ├── migrations/         9 SQL migration files
│   ├── mcp_server.py       MCP server (stdio + SSE modes)
│   ├── settings.py         Centralized config
│   └── requirements.txt
```

### Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 19, React Router 7, Tailwind CSS 4, Recharts, Framer Motion, Lucide Icons |
| Backend | FastAPI, Uvicorn, Pydantic |
| Database | Supabase (PostgreSQL + Row-Level Security) |
| AI | Google Vertex AI (Gemini 2.0 Flash, 2.5 Pro, 3.0 Flash) |
| Auth | Supabase Auth (Google OAuth 2.0) |
| Payments | Razorpay Subscriptions API |
| MCP | Model Context Protocol (stdio + SSE transport) |

---

## Getting Started

### Prerequisites

- **Node.js** 18+ and npm
- **Python** 3.11+
- **Supabase** project ([supabase.com](https://supabase.com))
- **Google Cloud** project with Vertex AI and Gmail API enabled
- **Razorpay** account (optional — for payments)

### 1. Clone & Install

```bash
git clone https://github.com/your-repo/kharchai.git
cd kharchai

# Client
cd client
npm install

# Server
cd ../server
python -m venv venv
source venv/bin/activate        # or venv\Scripts\activate on Windows
pip install -r requirements.txt
```

### 2. Configure Environment

**Client** — create `client/.env`:

```env
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key
VITE_APP_URL=http://localhost:3000
```

**Server** — create `server/.env`:

```env
# ── App ──
ENV=development
ALLOWED_ORIGINS=http://localhost:3000

# ── Supabase ──
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
SUPABASE_JWT_SECRET=your-jwt-secret

# ── Vertex AI ──
VERTEX_AI_PROJECT_ID=your-gcp-project-id
VERTEX_AI_LOCATION=us-central1
VERTEX_AI_MODEL=gemini-3.0-flash
VERTEX_AI_REPORT_MODEL=gemini-3.0-flash
VERTEX_AI_CHAT_MODEL=gemini-3.0-flash

# ── Google OAuth (for Gmail sync) ──
GOOGLE_CLIENT_ID=your-client-id
GOOGLE_CLIENT_SECRET=your-client-secret

# ── Razorpay (optional) ──
RAZORPAY_KEY_ID=rzp_test_xxxxxxxxxxxx
RAZORPAY_KEY_SECRET=xxxxxxxxxxxxxxxxxxxxxxxx
RAZORPAY_WEBHOOK_SECRET=xxxxxxxxxxxxxxxxxxxxxxxx
RAZORPAY_PLAN_PLUS_MONTHLY=plan_xxxxxxxxxxxx
RAZORPAY_PLAN_PLUS_YEARLY=plan_xxxxxxxxxxxx
RAZORPAY_PLAN_PRO_MONTHLY=plan_xxxxxxxxxxxx
RAZORPAY_PLAN_PRO_YEARLY=plan_xxxxxxxxxxxx
```

### 3. Set Up Database

Run the migration files in order against your Supabase project:

```
server/migrations/001_email_pipeline.sql
server/migrations/002_payment_method.sql
server/migrations/003_smart_sync.sql
server/migrations/004_weekly_insights.sql
server/migrations/005_projections_in_insights.sql
server/migrations/006_expanded_categories.sql
server/migrations/007_freeform_report.sql
server/migrations/008_transfers_category.sql
server/migrations/009_subscriptions.sql
```

You can run these via the Supabase SQL Editor or using the Supabase CLI.

### 4. Configure Google Cloud

1. **Enable APIs**: Gmail API, Vertex AI API
2. **OAuth Consent Screen**: Add `https://www.googleapis.com/auth/gmail.readonly` scope
3. **OAuth Credentials**: Create Web Application credentials, set redirect URI to your Supabase auth callback URL
4. **Service Account**: Create one for Vertex AI, download the JSON key, and set `GOOGLE_APPLICATION_CREDENTIALS` env var pointing to it

### 5. Configure Razorpay (Optional)

1. **Create API Keys** in Razorpay Dashboard → Settings → API Keys
2. **Create 4 Plans** in Razorpay Dashboard → Plans:
   - Plus Monthly: ₹300/month
   - Plus Yearly: ₹3,000/year
   - Pro Monthly: ₹500/month
   - Pro Yearly: ₹5,000/year
3. **Create Webhook** in Settings → Webhooks:
   - URL: `https://your-domain.com/api/subscription/webhook`
   - Events: `subscription.activated`, `subscription.charged`, `subscription.cancelled`, `subscription.completed`, `subscription.halted`, `subscription.pending`

### 6. Run

```bash
# Terminal 1 — Backend
cd server
uvicorn main:app --host 0.0.0.0 --port 8000 --reload

# Terminal 2 — Frontend
cd client
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

---

## Pricing Tiers

| Feature | Plus (₹300/mo) | Pro (₹500/mo) |
|---------|:-:|:-:|
| Email sync & auto-classification | Yes | Yes |
| Dashboard with analytics | Yes | Yes |
| Ledger with transaction management | Yes | Yes |
| Category breakdown & trends | Yes | Yes |
| AI-powered weekly insights | — | Yes |
| Smart chat assistant | — | Yes |
| Spending projections & forecasts | — | Yes |
| Custom AI reports | — | Yes |
| MCP server access | — | Yes |

- **Free Trial**: 7 days with full Pro access on signup
- **Yearly Plans**: ₹3,000/yr (Plus) and ₹5,000/yr (Pro) — 2 months free
- **Billing**: Razorpay recurring subscriptions with HMAC-SHA256 webhook verification

---

## API Endpoints

All endpoints are prefixed with `/api` and require a Bearer JWT token (except webhooks and health).

| Method | Endpoint | Auth | Plan | Description |
|--------|----------|------|------|-------------|
| GET | `/health` | — | — | Health check |
| GET | `/auth/me` | Yes | — | Current user info |
| GET | `/profile` | Yes | — | User profile |
| PATCH | `/profile` | Yes | — | Update profile |
| GET | `/transactions` | Yes | Plus+ | List transactions |
| POST | `/transactions` | Yes | Plus+ | Create transaction |
| PATCH | `/transactions/{id}` | Yes | Plus+ | Update transaction |
| DELETE | `/transactions/{id}` | Yes | Plus+ | Delete transaction |
| GET | `/categories` | Yes | Plus+ | List categories |
| GET | `/dashboard` | Yes | Plus+ | Spending metrics & trends |
| GET | `/dashboard/projections` | Yes | Pro | Spending projections |
| POST | `/email-sync` | Yes | Plus+ | Start Gmail sync |
| GET | `/email-sync/status` | Yes | Plus+ | Poll sync job status |
| POST | `/email-sync/refresh-token` | Yes | Plus+ | Refresh Google token |
| GET | `/intelligence` | Yes | Pro | Weekly AI insights |
| POST | `/assistant/chat` | Yes | Pro | AI chat with function calling |
| POST | `/report/generate` | Yes | Pro | Freeform AI report |
| GET | `/subscription/status` | Yes | — | Current plan & trial info |
| POST | `/subscription/create` | Yes | — | Create Razorpay subscription |
| POST | `/subscription/change-plan` | Yes | — | Mid-cycle plan switch |
| POST | `/subscription/cancel` | Yes | — | Cancel at period end |
| POST | `/subscription/webhook` | — | — | Razorpay webhook receiver |
| GET | `/admin/check` | Yes | — | Check admin status |
| GET | `/admin/stats` | Yes | Admin | Platform stats |
| GET | `/admin/users` | Yes | Admin | List all users |
| PATCH | `/admin/users/{id}` | Yes | Admin | Update any user |

---

## MCP Server

KharchAI can be used as a Model Context Protocol server, allowing AI assistants like Claude Desktop to manage your expenses directly.

### Setup

**For personal use (stdio mode):**

Add to your Claude Desktop config (`claude_desktop_config.json`):

```json
{
  "mcpServers": {
    "kharchai": {
      "command": "python",
      "args": ["path/to/server/mcp_server.py"],
      "env": {
        "SUPABASE_URL": "your-url",
        "SUPABASE_SERVICE_ROLE_KEY": "your-key",
        "SUPABASE_JWT_SECRET": "your-secret",
        "VERTEX_AI_PROJECT_ID": "your-project",
        "MCP_USER_ID": "your-supabase-user-uuid"
      }
    }
  }
}
```

**For multi-user (SSE mode):**

```bash
python mcp_server.py --transport sse --port 8001
```

Clients authenticate using the `authenticate` tool with their JWT token.

### Available MCP Tools

| Tool | Plan Required | Description |
|------|:---:|-------------|
| `authenticate` | — | Set JWT token for auth |
| `get_profile` | — | View user profile |
| `list_transactions` | Plus+ | List recent transactions |
| `add_transaction` | Plus+ | Create a new transaction |
| `update_transaction` | Plus+ | Modify a transaction |
| `delete_transaction` | Plus+ | Remove a transaction |
| `search_transactions` | Plus+ | Search by keyword |
| `get_dashboard` | Plus+ | Spending overview |
| `get_spending_by_category` | Plus+ | Category breakdown |
| `get_categories` | Plus+ | Available categories |
| `sync_emails` | Plus+ | Trigger Gmail sync |
| `get_sync_status` | Plus+ | Check sync progress |
| `get_ai_insights` | Pro | Weekly AI analysis |
| `get_spending_projections` | Pro | Spending forecast |

---

## Supported Banks & Payment Apps

KharchAI recognizes transaction emails from:

**Banks:** HDFC, ICICI, SBI, Axis, Kotak Mahindra, PNB, Bank of Baroda, Canara Bank, Union Bank, IndusInd, Yes Bank, IDBI, Federal Bank, RBL Bank, South Indian Bank

**UPI & Wallets:** Google Pay, PhonePe, Paytm, CRED, Amazon Pay, Razorpay, FreeCharge, MobiKwik, Jio Payments

**Credit Cards:** All major Indian bank credit card statements

---

## Database Schema

### Core Tables

| Table | Purpose |
|-------|---------|
| `profiles` | User profile, tier, trial dates (FK to `auth.users`) |
| `transactions` | Expenses — amount, merchant, date, category, tags, payment method |
| `categories` | Category definitions |
| `ai_weekly_insights` | Cached weekly AI analysis with projections |
| `emails` | Temporary email storage during sync processing |
| `ai_processing_jobs` | Async job tracking for email sync |
| `subscriptions` | Razorpay subscription records |
| `payment_events` | Immutable payment audit trail |

All user-facing tables are protected with Supabase Row-Level Security. The backend uses the service role key to bypass RLS.

---

## Design System

KharchAI uses a custom design system built on Tailwind CSS:

- **Typography**: Newsreader (serif, display), Inter (sans, body), IBM Plex Mono (mono, numbers)
- **Colors**: Deep emerald palette (`#006948` primary), with slate for secondary text
- **Surfaces**: Glass morphism with `backdrop-blur`, semi-transparent white panels
- **Borders**: `refractive-edge` gradient borders (white → emerald gradient)
- **Buttons**: `glass-button-glow` with emerald gradient and subtle box-shadow
- **Corners**: Sharp (`rounded-none`) throughout for a modern, editorial feel
- **Animations**: `scale-in` for modals, `slide-in-left` for toasts

---

## Development

```bash
# Run both client and server concurrently
# Terminal 1
cd server && uvicorn main:app --reload --port 8000

# Terminal 2
cd client && npm run dev

# Seed test data
cd server && python seed.py

# Build for production
cd client && npm run build
```

---

## License

Private. All rights reserved.
