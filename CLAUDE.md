# Expense Tracker — Project Context

## Project Identity
The app is branded **"ExecutiveEdge"** — a financial management command center/dashboard for executives.

## Tech Stack
- **React** 19.0.0 + **Vite** 6.2.0 + **React Router DOM** 7.13.1
- **Tailwind CSS** 4.1.14 (with CSS custom properties for theming)
- **Recharts** 3.8.0 — charts (line, pie, bar)
- **Lucide React** 0.546.0 — icons
- **Motion** 12.23.24 — animations
- **@google/genai** 1.29.0 — Gemini AI chatbot
- **date-fns** 4.1.0 — date utilities
- **clsx** + **tailwind-merge** — class utilities
- Dev server runs on **port 3000**

## Folder Structure
```
client/src/
├── main.jsx              # React root entry
├── App.jsx               # BrowserRouter + route config
├── index.css             # Tailwind + CSS custom properties (theme)
├── components/
│   ├── Layout.jsx        # Master layout with nav + AI sidebar
│   └── AssistantSidebar.jsx  # Gemini AI chatbot component
└── pages/
    ├── Dashboard.jsx     # KPIs, charts, AI insight card
    ├── Ledger.jsx        # Transaction list with filtering/search
    ├── AiInsights.jsx    # AI financial analysis page
    └── Profile.jsx       # User settings + subscription info
```

## Routing
```
/ → redirect to /dashboard
/dashboard    → Dashboard.jsx
/ledger       → Ledger.jsx
/intelligence → AiInsights.jsx
/profile      → Profile.jsx
```
Layout wraps all routes via React Router outlet pattern.

## Component Details

### Layout.jsx
- Top nav bar (72px) with brand logo, nav links, mobile hamburger
- **AI Sidebar**: desktop = always-visible right panel (320px); mobile = slide-out overlay
- Sidebar hidden on /profile page
- Nav items: Dashboard, The Ledger, Intelligence, Settings

### AssistantSidebar.jsx
- Real AI integration: Google Gemini (`gemini-3.1-pro-preview` model)
- System instruction: financial assistant for an executive
- Multi-turn conversation; history persisted to **localStorage** (`assistant_messages` key)
- API key from `process.env.GEMINI_API_KEY` (client-side — not secure for prod)

### Dashboard.jsx
- "The Morning Digest" header
- KPI card: Total Outflow $82,400 with trend indicator
- Charts: Cashflow Projection (line), Weekly Trend (step-line), Expense Distribution (donut)
- AI Insight card linking to /intelligence
- **All data hardcoded**

### Ledger.jsx
- Tab filters: All, Travel, Dining, Shopping, Utilities
- Search bar + sort (UI only, not wired to data)
- Transaction table: Date, Merchant, Category, Amount, Delete button
- 8 sample transactions (Grand Hyatt Tokyo, Apple Store, Uber, etc.)
- Delete buttons visible on hover (non-functional)
- **All data hardcoded**

### AiInsights.jsx
- Executive summary, key driver analysis, recommendations
- Weekly trend sidebar (current vs previous week)
- Confidence score: 94%
- **All data hardcoded**

### Profile.jsx
- User info display (read-only)
- Plan: "Editorial Premium" billed annually, renews Jan 12, 2027
- Sign out / upgrade / cancel buttons (non-functional)

## State Management
- **No global state** (no Redux, Zustand, or Context)
- Local `useState` only per component
- Layout: sidebar open/closed state
- Ledger: active filter tab
- AssistantSidebar: messages array + loading bool

## Theme (CSS custom properties)
```css
--color-primary: #0ed89f       /* teal/mint accent */
--color-pure-black: #0B0C10
--color-surface: #FFFFFF
--color-text-main: #2B2D31
--color-text-muted: #8D939C
--color-border-color: #E5E7EB
--color-background-light: #F9F9F8
```
Fonts: Newsreader (serif, headings), IBM Plex Sans (body), IBM Plex Mono (data/timestamps)

## Current State: Prototype
**Working:**
- Full responsive UI/UX
- Real Gemini AI chatbot with persistent history
- Professional charts with Recharts
- Clean component architecture

**NOT implemented yet:**
- Backend API integration (all data is hardcoded mock data)
- User authentication
- Database connectivity
- Form submission / validation
- Linting/formatting (ESLint/Prettier not configured)
- Secure API key handling (currently client-side exposed)

## Environment Variables
```
GEMINI_API_KEY="MY_GEMINI_API_KEY"
APP_URL="http://localhost:3000"
```
