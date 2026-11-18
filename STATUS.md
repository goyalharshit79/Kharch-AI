# KharchAI — STATUS

## State
- Working copy: `D:\Projects\KharchAI`, cloned from GitHub (`goyalharshit79/Kharch-AI`), branch `feat/mobile-app`. The old copy at `D:\Projects\Coding projects\Expense_tracker` is superseded.
- All branches are pushed: `main`, `dev`, `feat/mobile-app` (mobile app + cost fixes) and the Razorpay fix branch. The cost fixes are NOT merged to `main` and the server is NOT redeployed.
- Mobile app `mobile/` (Expo SDK 58, RN 0.88): on-device SMS parser (19 tests), Kotlin SMS/notification module, SQLite, all screens. Typecheck and lint are clean. Android SDK is installed at `D:\Tools\Android\Sdk`; build script `D:\Tools\scripts\build-kharch-apk.sh` (mirrors to `D:\kb`).
  - The Kotlin SMS module compiles, and the merged manifest has READ_SMS/RECEIVE_SMS and the notification listener.
  - Local full APK builds fail on the Windows 260-char path limit (`LongPathsEnabled=0`), so builds use **Expo cloud**.
    - Project: `@goyalharshit79/kharchai`. Laptop B is logged in.
    - Command: `EAS_NO_VCS=1 npx eas-cli@latest build -p android --profile preview-sms` from `mobile/`.
    - First APK (SMS build) is at `D:\Storage\kharchai-apk\kharchai-0.1.0-sms.apk`.
- Cost fixes in server/client (see `docs/COST_REDUCTION.md` status table):
  - Browser Gemini key removed; chat goes through `/api/assistant/chat/stream`.
  - Rules-first email parsing (`server/services/rules_parser.py`, 14 tests).
  - Flash-Lite with thinking off for extraction.
  - Daily AI caps (migration 016); merchant rules learned from edits.
  - INR default; admins come from env.
- Docs: `docs/MOBILE_APP_PLAN.md`, `docs/COST_REDUCTION.md`, `docs/SELF_HOSTED_MODEL.md`.

## Next
1. Deploy steps (user):
   - apply `server/migrations/016_ai_usage.sql` in Supabase;
   - set Cloud Run env `VERTEX_AI_MODEL=gemini-2.5-flash-lite` and `ADMIN_EMAILS`;
   - deploy server, then client;
   - remove `VITE_VERTEX_API_KEY` from Vercel and rotate that Gemini key.
2. Install the APK on a real phone and test with real bank SMS and notification access; add parser cases for any missed formats.
3. Approve the backend part of the mobile plan (bulk sync, mobile auth, Play Billing).
4. Train the merchant→category embedding classifier (see `docs/SELF_HOSTED_MODEL.md`).

## Due
- None set.

## Blockers
- Play Store: the READ_SMS build needs a Permissions Declaration. The launch build (notification access) does not.

## Last session
- 2026-11-18 (laptop B, Claude Opus): fixed GitHub login, pushed all branches, re-cloned to `D:\Projects\KharchAI`. Deps install and all checks pass there.
- 2026-11-17 (laptop B, Claude Opus): mobile plan and app, cost fixes, self-hosted model analysis, Android SDK and APK build.
