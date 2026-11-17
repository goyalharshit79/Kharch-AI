# KharchAI — Cutting GCP + Gemini cost

2026-11-17. Based on reading the repo (not your billing console, which I can't see). Prices are from the official pricing pages as of today, collected by a research agent. Re-check them before acting; Google changes them often.

## Where the money goes today

| Cost driver | Where in code | Why it costs |
|---|---|---|
| Email parsing with Gemini | `server/services/pipeline.py:123-128`, `server/ai/vertex.py:71-99` | One `gemini-2.5-flash` call per 10 emails, with a ~9 KB system prompt each time, up to 4,096 output tokens |
| Category fallback | `pipeline.py:176-181` → `vertex.py:164` | An extra Gemini call **per transaction** whenever the category isn't in the map |
| Insights, projections, reports | `vertex.py:145, 201`, `server/routers/report.py:249` | Flash model, run on demand |
| Chat (server) | `server/routers/assistant.py:295` | Multi-turn, 14 tool declarations sent each turn |
| **Chat (browser)** | `client/src/components/AssistantSidebar.jsx:6-10` | **Calls Gemini straight from the browser with `VITE_VERTEX_API_KEY`.** Anyone can copy the key out of the JS bundle and run up your bill. Fix first. |
| Cloud Run | `server/Dockerfile` (2 workers) | Billed by CPU/memory time. Region, min-instances and CPU-allocation settings aren't in the repo; check them in the console |

Also: the $300 GCP free-trial credit **can't be used for Gemini** for sign-ups/upgrades on or after 2026-11-16 (Google Cloud free-tier page).

## Prices that matter (USD per 1M tokens, paid tier)

| Model | Input | Output | Notes |
|---|---|---|---|
| Gemini 2.5 Flash-Lite | 0.10 | 0.40 | Cheapest Gemini. Batch: 0.05 / 0.20. Cached input 0.01 |
| Gemini 3.1 Flash-Lite | 0.25 | 1.50 | |
| Gemini 2.5 Flash (what you use) | ~0.30 | ~2.50 | From memory; check the pricing page |
| OpenAI gpt-5-nano | 0.05 | 0.40 | Batch half price |
| Claude Haiku 5.5 | 0.10 | 0.50 | Batch half price |
| DeepSeek flash | 0.15 | 0.60 | Off-peak. China-hosted, so I'd avoid it for users' financial data |
| On-device (Gemini Nano on Android, Apple Foundation Models on iOS 26) | 0 | 0 | Only on newer phones (Pixel 9/10, Galaxy S25…, iPhone 15 Pro+) |

Batch API = 50% off for anything that doesn't need an instant answer.

## Rough per-user maths (estimate)

Assume 200 bank emails a month per user → 20 parse calls of about 8K tokens in and 1.5K out.

| Setup | Parse cost / user / month |
|---|---|
| Today (2.5 Flash, everything through the LLM) | ~$0.12 |
| Switch parse to 2.5 Flash-Lite | ~$0.03 |
| Rules first, LLM only for the ~20% the rules miss | ~$0.006 |
| Mobile app (parses SMS on the phone) | **$0** |

Chat and reports are likely the larger share for active Pro users. Caps (step 5 below) control that.

## Status (2026-11-17, branch `feat/mobile-app`, not deployed)

| Fix | State |
|---|---|
| 1. Gemini key out of the browser | **Done in code.** The web chat streams via `POST /api/assistant/chat/stream`. `VITE_VERTEX_API_KEY` is no longer used: remove it from Vercel and **rotate the key** after deploying. |
| 2. Rules before AI | **Done.** `server/services/rules_parser.py` (14 tests). Mails with no amount, and OTPs/reminders/failed/promos, are skipped without AI; confident short debit alerts are saved without AI. Switch: `RULES_FIRST_PARSING`. |
| 3. Flash-Lite for parsing | **Default changed** to `gemini-2.5-flash-lite`, with thinking turned off for extraction. Your local `server/.env` sets `VERTEX_AI_MODEL=gemini-3.0-flash`; the Cloud Run env var must be changed too. |
| 4. No per-transaction categorise call | **Done.** User-learned merchant rules → model suggestion → keyword rules → Other. Edits in the web ledger now teach the rules. |
| 5. Caps | **Done.** Chat 80/day, reports 5/day, forced insight refresh 5/day (env-tunable). Needs **migration 016**; without it, caps are skipped and nothing breaks. Weekly insights now use the report model. |
| 6. Cloud Run settings | Not code. Do it in the console (see below). |
| 7. Credits | Yours to apply for. |
| Also | Currency default USD → INR. Admin identity moved to env `ADMIN_EMAILS` / `ADMIN_USER_IDS` (`profiles.role='admin'` still works). |

## Do these, in order

1. **Take the Gemini key out of the browser** (security and cost). Send the sidebar chat through the existing `POST /api/assistant/chat` (it's already plan-gated). Rotate the key afterwards. ~1 hour.
2. **Rules before AI for parsing.** The mobile app already has an on-device parser that handles HDFC/ICICI/SBI/Axis/Kotak/Yes UPI, card, NEFT, ATM and refund formats (`mobile/src/lib/parser`, 19 tests). Port it to Python (or call the same rules) in `pipeline.py`. Send only the emails it can't parse to Gemini. Expect 70-90% fewer parse calls.
3. **Cheapest model for the cheap jobs.** Set `VERTEX_AI_MODEL` (parse/categorise) to `gemini-2.5-flash-lite`. Keep Flash only for reports/chat if quality drops. This is an env var change, no code change.
4. **Kill the per-transaction categorise call.** Use the merchant-keyword rules (`mobile/src/lib/parser/categories.ts`) plus a per-user "merchant → category" table, the same as the app's `merchant_rules`. The LLM is only needed when both miss, and those can be batched.
5. **Caps and caching.**
   - Per-user daily limits on chat messages and report generations (stored in `profiles`).
   - Weekly insights/projections: generate once per week per user with the **Batch API** (50% off), store them, and serve from the table.
   - Keep the system prompt identical across calls so implicit context caching applies (cached input is ~10% of the normal price).
   - Lower `max_output_tokens` from 4,096 to what you actually need (~1,024 for 10 emails).
6. **Cloud Run settings** (console, 5 minutes):
   - `min-instances = 0` unless you see cold-start complaints.
   - Request-based billing (CPU only during requests) and 1 worker per container instead of 2; let Cloud Run scale instances.
   - **Caveat:** email sync runs as a FastAPI `BackgroundTask` after returning 202. With request-based billing that work is CPU-throttled. Either keep "CPU always allocated" for this service only, or move sync to Cloud Tasks / Cloud Run Jobs. Check which one you run today.
   - Free tier each month: 180K vCPU-seconds, 360K GiB-seconds, 2M requests. A small app can fit inside this.
7. **Free money.** Google for Startups Cloud Program "Start" tier gives up to $2,000 in credits (third-party source, unconfirmed). It needs a company website and a matching email domain. Apply once the domain is set up.
8. **Optional: a second provider.** Keep the `vertex.py` interface and add a provider switch. gpt-5-nano or Claude Haiku 5.5 cost about the same as Flash-Lite. This gives you a fallback when Gemini rate-limits (the code already retries 5× on 429).

## What the mobile app already does for cost

- Parsing and categorising happen on the phone. No server and no LLM are involved.
- The free tier works fully offline: a free user costs **nothing** to serve.
- The AI features (insights, chat) are planned for Pro only, so AI spend scales with paying users.

## Don't do

- **Free tiers in production for user data.** The free Gemini API tier lets Google use the prompts to improve products, and OpenRouter free models are limited to ~50 requests/day. Neither is suitable for people's bank messages.
- **DeepSeek** (or any provider without an Indian/US data-processing agreement) for financial text, given India's DPDP rules.
