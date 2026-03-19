# ExecutiveEdge

A smart expense tracking platform designed for executives. It pulls transaction data from bank notification emails, uses AI to extract and categorize expenses, and generates weekly financial insight reports — all presented through a clean editorial-style dashboard.

## Architecture Overview

```
┌──────────────────────────────────────────────────────────────┐
│                        FRONTEND                              │
│  React 19 + Vite + Tailwind CSS                             │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐       │
│  │Dashboard │ │ Ledger   │ │AI Insights│ │ Profile  │       │
│  └────┬─────┘ └────┬─────┘ └────┬─────┘ └────┬─────┘       │
│       └─────────────┴────────────┴────────────┘              │
│                        │                                     │
│           fetchWithAuth (Bearer JWT)                         │
│              Supabase Auth (Google OAuth)                    │
└──────────────┬───────────────────────────┬───────────────────┘
               │                           │
               ▼                           ▼
┌──────────────────────┐    ┌──────────────────────────────────┐
│    FastAPI Backend    │    │        Supabase                  │
│    (localhost:5000)   │    │  ┌───────────────────────────┐   │
│                       │    │  │   Auth (Google OAuth,     │   │
│  /api/dashboard       │───▶│  │   email/password)         │   │
│  /api/transactions    │    │  ├───────────────────────────┤   │
│  /api/categories      │    │  │   PostgreSQL Database     │   │
│  /api/profile         │    │  │   (profiles, transactions,│   │
│  /api/auth/me         │    │  │    categories, emails,    │   │
│                       │    │  │    ai_insights, jobs)     │   │
│  Vertex AI Module     │    │  ├───────────────────────────┤   │
│  (email parsing,      │    │  │   Row Level Security      │   │
│   weekly insights,    │    │  │   (per-user data isolation)│   │
│   categorization)     │    │  └───────────────────────────┘   │
└──────────────────────┘    └──────────────────────────────────┘
```

## Tech Stack

### Frontend (`client/`)
| Technology | Purpose |
|---|---|
| React 19 | UI framework |
| Vite 6.2 | Build tool + dev server (port 3000) |
| React Router DOM 7 | Client-side routing |
| Tailwind CSS 4.1 | Styling (CSS custom properties for theming) |
| Recharts 3.8 | Charts (line, pie, bar) |
| Lucide React | Icons |
| Motion | Animations |
| @supabase/supabase-js | Auth (Google OAuth + session management) |
| @google/genai | Gemini AI chatbot sidebar |
| date-fns | Date utilities |
| clsx + tailwind-merge | Class utilities |

### Backend (`server/`)
| Technology | Purpose |
|---|---|
| FastAPI | REST API framework |
| Uvicorn | ASGI server |
| postgrest-py | Supabase PostgreSQL client (lightweight, no C deps) |
| PyJWT | Supabase JWT verification |
| Vertex AI (planned) | Email parsing, weekly insights, expense categorization |

### Infrastructure
| Service | Purpose |
|---|---|
| Supabase | Auth + PostgreSQL database + Row Level Security |
| Google Cloud (planned) | Vertex AI for LLM capabilities |

## Project Structure

```
Expense_tracker/
├── README.md
├── CLAUDE.md                    # AI assistant context file
│
├── client/                      # React frontend
│   ├── package.json
│   ├── vite.config.js
│   ├── .env                     # VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY, GEMINI_API_KEY
│   ├── .env.example
│   └── src/
│       ├── main.jsx             # React root entry
│       ├── App.jsx              # Router + Supabase auth session management
│       ├── index.css            # Tailwind config + CSS custom properties (theme)
│       ├── lib/
│       │   ├── api.js           # fetchWithAuth() — adds Bearer JWT to all API calls
│       │   └── supabase.js      # Supabase client (anon key, used for auth)
│       ├── components/
│       │   ├── Layout.jsx       # Top nav + AI sidebar wrapper (Outlet pattern)
│       │   └── AssistantSidebar.jsx  # Gemini AI chatbot (persistent history)
│       └── pages/
│           ├── Login.jsx        # Google OAuth + email/password login
│           ├── Dashboard.jsx    # KPIs, charts (cashflow, weekly trend, distribution)
│           ├── Ledger.jsx       # Transaction list with search, filter, delete
│           ├── AiInsights.jsx   # AI financial analysis (hardcoded placeholder)
│           └── Profile.jsx      # User settings, plan info, logout
│
└── server/                      # FastAPI backend
    ├── main.py                  # FastAPI app setup, CORS, router registration
    ├── database.py              # Supabase PostgREST client wrapper
    ├── auth.py                  # JWT verification (Supabase tokens)
    ├── schemas.py               # Pydantic models for all API request/response types
    ├── seed.py                  # Database seeder (sample transactions)
    ├── requirements.txt
    ├── .env                     # SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, SUPABASE_JWT_SECRET
    ├── .env.example
    ├── routers/
    │   ├── __init__.py
    │   ├── auth.py              # GET /api/auth/me
    │   ├── profile.py           # GET/PATCH /api/profile
    │   ├── transactions.py      # GET/POST/DELETE /api/transactions
    │   ├── categories.py        # GET /api/categories
    │   └── dashboard.py         # GET /api/dashboard (aggregated stats)
    └── ai/
        ├── __init__.py
        ├── prompts.py           # System prompts for all AI capabilities
        └── vertex.py            # Vertex AI functions (email parsing, insights, categorization)
```

## How It Works

### Authentication Flow
1. User clicks "Continue with Google" on the login page
2. Supabase handles the OAuth flow (redirect to Google, token exchange)
3. On redirect back, `App.jsx` detects the session via `onAuthStateChange`
4. The Supabase JWT is synced to `localStorage` as `ee_token`
5. All API calls via `fetchWithAuth()` attach this JWT as `Bearer` token
6. Backend verifies the JWT using the Supabase JWT secret

The Google OAuth also requests `gmail.readonly` scope with offline access, storing the Google provider token for future email pulling.

### Frontend Pages

**Login** (`/login`) — Brutalist-styled login with Google OAuth and email/password. Redirects to dashboard if already authenticated.

**Dashboard** (`/dashboard`) — "The Morning Digest". Shows total outflow KPI, cashflow projection chart (6-month line chart), weekly trend (step chart), expense distribution (donut chart), and an AI insight card. All data fetched from `/api/dashboard`.

**Ledger** (`/ledger`) — Transaction list with category tab filters (All, Travel, Dining, Shopping, Utilities, Income), search bar with debounced API calls, and delete functionality. Transactions fetched from `/api/transactions`.

**Intelligence** (`/intelligence`) — AI-generated weekly financial analysis. Currently shows placeholder data. Will be powered by the `ai_weekly_insights` table once Vertex AI is connected.

**Profile** (`/profile`) — User settings showing name, email, company, role, plan tier, billing info. Falls back to Supabase auth session data when backend is unavailable. Includes logout.

**AI Sidebar** — Persistent Gemini chatbot on the right side (desktop) or slide-out overlay (mobile). Uses `@google/genai` with `gemini-3.1-pro-preview`. Chat history persisted to localStorage. Hidden on the profile page.

### Backend API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/health` | Health check |
| GET | `/api/auth/me` | Current user profile |
| GET | `/api/profile` | User profile data |
| PATCH | `/api/profile` | Update profile fields |
| GET | `/api/transactions` | List transactions (filter by category, search) |
| POST | `/api/transactions` | Create a transaction |
| DELETE | `/api/transactions/:id` | Delete a transaction |
| GET | `/api/categories` | List all categories |
| GET | `/api/dashboard` | Aggregated dashboard data (totals, trends, charts) |

All endpoints except `/api/health` require a valid Supabase JWT Bearer token.

### Database Schema (Supabase PostgreSQL)

**Core tables:**
- `profiles` — Extends Supabase Auth users (full_name, email, avatar_url, company, role, tier, plan_billing, plan_renews). Auto-created via trigger on user signup.
- `categories` — 10 seeded categories (Travel, Dining, Shopping, Utilities, Software, Transport, Healthcare, Entertainment, Education, Other) with colors and icons.
- `transactions` — User expenses with merchant, amount, currency, date, category, source (manual/email/api/import), tags.

**Email pipeline tables (future):**
- `email_sources` — Connected email accounts with sync frequency and filter keywords.
- `raw_emails` — Pulled emails with processing status (pending → processing → parsed/failed/skipped).
- `parsed_expenses` — AI-extracted expense data with confidence scores and approval workflow.

**AI tables (future):**
- `ai_weekly_insights` — Weekly LLM-generated reports (executive summary, key drivers, recommendations, category breakdown).
- `ai_processing_jobs` — Tracks async AI work (email_parse, weekly_insight, expense_categorize) with status, token usage, and timing.

All tables have Row Level Security (RLS) — users can only access their own data.

### AI Capabilities (Vertex AI — planned)

Three AI functions in `server/ai/vertex.py`:

1. **Email Parsing** (`parse_email_expenses`) — Analyzes bank notification emails and extracts transaction data (merchant, amount, currency, date, category suggestion, confidence score). Returns structured JSON.

2. **Weekly Insights** (`generate_weekly_insight`) — Takes current and previous week transactions, produces executive summary, key drivers, recommendations, and category breakdown with confidence scoring.

3. **Expense Categorization** (`categorize_expense`) — Auto-categorizes transactions by merchant name into one of 10 categories.

System prompts are in `server/ai/prompts.py`. All functions use `gemini-2.0-flash` by default (configurable via `VERTEX_AI_MODEL` env var).

### Design System

The app uses a **brutalist/editorial** design language:
- Sharp black borders (`border-2 border-pure-black`), no rounded corners on containers
- Uppercase tracking labels (`text-[10px] uppercase tracking-widest font-bold`)
- Serif headings (`font-display` = Newsreader), mono accents (`font-mono` = IBM Plex Mono)
- Body text in IBM Plex Sans
- Theme colors: primary mint (`#0ed89f`), pure black (`#0B0C10`), white surface, light background (`#F9F9F8`)
- Hover effects: `hover:shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]` on interactive cards

## Setup

### Prerequisites
- Node.js 18+
- Python 3.11+
- Supabase account with project created

### 1. Clone and install

```bash
# Frontend
cd client
npm install

# Backend
cd server
python -m venv venv
.\venv\Scripts\activate      # Windows
source venv/bin/activate     # macOS/Linux
pip install -r requirements.txt
```

### 2. Configure environment

**`client/.env`:**
```
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key
GEMINI_API_KEY=your-gemini-key
```

**`server/.env`:**
```
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
SUPABASE_JWT_SECRET=your-jwt-secret
ENV=development
ALLOWED_ORIGINS=http://localhost:3000
```

Get the Supabase keys from **Dashboard > Settings > API**.

### 3. Configure Google OAuth

1. **Google Cloud Console**: Create OAuth 2.0 credentials with redirect URI `https://your-project.supabase.co/auth/v1/callback`
2. **Enable Gmail API** in Google Cloud Console (for future email pulling)
3. **Supabase Dashboard > Authentication > Providers > Google**: Enable and paste Client ID + Secret

### 4. Run

```bash
# Terminal 1 — Backend
cd server
.\venv\Scripts\activate
uvicorn main:app --reload --port 5000

# Terminal 2 — Frontend
cd client
npm run dev
```

Open `http://localhost:3000`.

### 5. Seed sample data (optional)

```bash
cd server
python seed.py <user-uuid>
```

Pass the UUID of a user from the Supabase Auth users table.

## Future Roadmap

- [ ] Connect Gmail API to pull bank transaction emails automatically
- [ ] Wire up Vertex AI for real-time email parsing and expense extraction
- [ ] Automated weekly insight generation via scheduled jobs
- [ ] User approval workflow for AI-parsed expenses
- [ ] Budget tracking and alerts
- [ ] Multi-currency support
- [ ] Export to CSV/PDF
