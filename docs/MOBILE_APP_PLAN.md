# KharchAI Mobile — Plan (Android first, then iOS)

Status: draft, 2026-11-17. App build part is auto-approved and in progress on branch `feat/mobile-app` (`mobile/`). Backend part (section 7) waits for your approval.

## 1. Goal

Same product as the web app — "Know where it went": automatic expense capture, categories, dashboard, AI insights, chat — but the transactions come from the **payment SMS** every Indian bank/UPI app sends, instead of Gmail. Monetise on Play Store, then App Store.

## 2. The SMS approval question — the honest answer

You asked for "no approvals needed for SMS". That is not fully possible on Google Play, so the plan works around it in layers.

| Way to get the data | Android | Play Store approval? | Notes |
|---|---|---|---|
| **A. Read SMS inbox + new SMS** (`READ_SMS`, `RECEIVE_SMS`) | Yes | **Yes — Permissions Declaration Form + review.** "SMS-based money management (apps that track and manage budget)" is an explicitly allowed exception, so it is approvable, but not skippable. | Only way to import **past** months on day 1. This is what Walnut/Axio-style apps use. |
| **B. Notification listener** (user turns on "Notification access" for KharchAI) | Yes | **No declaration form** (normal data-safety + privacy policy rules only). | Sees every new bank/UPI SMS as it arrives (via the SMS app's notification), and also UPI app / bank app notifications. **No history.** |
| **C. Share / paste SMS into the app** | Yes | No | Manual fallback, also handy for testing. |
| **D. Gmail sync** (existing backend) | Yes | No (already approved via Google OAuth) | Keep as an optional source. |

**Decision:** one codebase, two build switches.
- **Build 1 (launch build, no SMS permission in the manifest):** B + C + D. Ships to Play with zero SMS review. Users get automatic capture from the day they install.
- **Build 2 (adds A):** turned on by `KHARCH_SMS_PERMISSION=1`. Submit the declaration form in parallel with launch. If approved, the "Import last 6 months" button appears. If rejected, nothing breaks.

Rules we follow so a Play review passes (and so we need no other third-party sign-off):
1. **Parse on the phone.** Raw SMS text never leaves the device. Only the extracted transaction (amount, merchant, date, bank, category) goes to our backend. Play's policy specifically bans sending "non-financial or personal SMS history" off the device; we never read non-financial SMS beyond a local sender/keyword filter.
2. Filter by sender ID (e.g. `VM-HDFCBK`, `AX-ICICIT`) and keywords before parsing; drop OTP messages entirely.
3. A prominent in-app disclosure screen before any permission prompt (Play "Prominent Disclosure" rule) — built into onboarding.
4. Privacy policy + Play Data Safety form say exactly this. India's DPDP Act: consent screen + "delete all my data" (already exists in the backend as `DELETE /api/profile/data`).
5. No SMS data sold or shared with any SDK (no analytics SDK reads it).

No cloud vendor (GCP, Supabase) needs to approve anything for this — SMS content does not reach them.

### iOS

iOS gives **no** app access to SMS at all. Options, in order:
1. **Shortcuts automation** — the user creates (we give a one-tap template) a Personal Automation "When I get a message containing 'debited'/'Rs' → run KharchAI 'Log transaction'" (an App Intent). Since iOS 17 it can run without asking. No Apple approval beyond normal App Review.
2. Share sheet extension (share an SMS to KharchAI).
3. Gmail sync (existing).
4. Later: Account Aggregator (RBI AA framework) — needs FIU registration, so it's a "later, with approvals" item.

## 3. Stack

**Expo (React Native) SDK 58, TypeScript, Expo Router.** Why:
- Your web app is React; same language, mental model and some logic (categories, API client).
- One codebase for Android and iOS.
- Expo builds Android/iOS in the cloud (EAS Build), so no Mac is needed for iOS, and no Android Studio on laptop B.
- Custom native code is still possible: the SMS reader + notification listener is a small local Kotlin module (`mobile/modules/kharch-sms`).

Local data: `expo-sqlite` (offline-first; works with no account). Secrets/tokens: `expo-secure-store`. Charts: `react-native-svg`.

Rejected: Flutter (new language, no reuse), native Kotlin + Swift (two codebases).

## 4. Architecture (app)

```
SMS inbox (A) ─┐
Notifications (B) ─┼─> native module (Kotlin) ─> JS ingest ─> on-device parser ─> SQLite
Share/paste (C) ─┘                                   (regex rules + merchant→category)
                                                                  │
                                       optional sync (section 7) ─┴─> FastAPI /api/transactions
```

- **Parser** (`src/lib/parser`): pure TypeScript, unit-tested. Handles debit/credit, UPI, cards, NEFT/IMPS, ATM, refunds, amounts like `Rs.1,234.50` / `INR 500` / `₹ 99`, VPA → merchant, masked account, bank from sender ID. Skips OTPs, promos, balance-only and failed transactions.
- **Dedup**: one hash per (amount, date-minute, account, reference). The same payment arriving as SMS + notification is stored once.
- **Categories**: same list as the server prompts (Dining, Groceries, Shopping, …, Transfers). Rule-based on device; AI re-categorisation is optional server-side.
- **AI only where it earns its cost**: parsing is free on device. Gemini (or a cheaper model) is used for insights, reports and chat only, server-side.

## 5. Screens (built now)

1. Onboarding: value prop → privacy promise → pick sources (notification access / SMS import / paste) with the prominent disclosure.
2. Home: month spend, vs last month, category donut, recent transactions, "sources" status.
3. Ledger: search, filter by category/type, group by day.
4. Transaction detail: edit category/merchant/note, delete, see original SMS (on device only).
5. Add: manual entry or paste an SMS (live preview of what the parser understood).
6. Insights: top categories, top merchants, daily average, month-over-month — computed locally. AI insights card is a placeholder until the backend is approved.
7. Settings: sources, re-scan, export CSV, delete all data, plan/upgrade placeholder, about.

## 6. Monetisation

- Keep the web plans (Plus ₹300/mo, Pro ₹500/mo; yearly options) but **inside the Play app, digital subscriptions must go through Google Play Billing** (or Play's user-choice billing in India). Razorpay stays for the web. Apple: StoreKit only.
- Suggested mobile split: Free (on-device capture, ledger, basic charts, unlimited) → Plus (cloud sync, multi-device, Gmail, export) → Pro (AI insights, reports, chat, MCP). Free-forever local tier keeps AI cost at zero for non-payers.
- Tooling: RevenueCat (free up to a revenue threshold) or `react-native-iap` directly. Decide at backend phase.

## 7. Backend changes — NEEDS YOUR APPROVAL (not started)

1. `POST /api/transactions/bulk` with client-side `external_id` (the dedup hash) for idempotent sync; `source = "sms" | "notification" | "manual"`.
2. Mobile auth: Supabase Google sign-in via native Google Sign-In → Supabase `signInWithIdToken`. Same JWT the backend already validates.
3. Plan sync from Play Billing / StoreKit (RevenueCat webhook → `profiles.tier`).
4. Fix while there: currency default `USD` → `INR`; remove hard-coded admin email/UUID from `server/core/plans.py`; move the browser Gemini key (`VITE_VERTEX_API_KEY`) behind the server.
5. Cost cuts (see `docs/COST_REDUCTION.md`).

## 8. Milestones

| # | What | Who/where | Status |
|---|---|---|---|
| M1 | App skeleton, parser, SQLite, all screens, native module, notification listener | laptop B, now | in progress |
| M2 | Real-device test with your phone's SMS (dev build APK) | you + me | next |
| M3 | Backend sync + auth + billing | after approval | waiting |
| M4 | Play internal testing → closed test (Play needs 12 testers × 14 days for new personal accounts) → production; submit SMS declaration in parallel | you (Play Console account ₹~2,100 one-time) | later |
| M5 | iOS: App Intent + Shortcuts template, share extension, StoreKit; Apple developer account ($99/yr) | later | later |

## 9. What you need to do (only you can)

- Google Play Console developer account (one-time fee) — personal or organisation (organisation skips the 12-tester rule).
- Expo account (free) for cloud builds.
- Privacy policy URL (the web app already has `/privacy-policy`; needs an SMS section).
- Later: Apple Developer Program.
