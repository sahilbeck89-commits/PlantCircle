# PlantCircle — Final Production Readiness Audit & Deployment Report

**Audit Date:** 2026-12-09  
**Live URL:** `https://plantcircle.onrender.com`  
**Repository:** `https://github.com/sahilbeck89-commits/PlantCircle`  
**Branch:** `master`  
**Baseline Commit:** `dc30554cbc9cc2694de88204afedda9f0a782853`  
**Overall Decision:** **READY WITH WARNINGS** *(code and builds pass; requires pushing local auth changes, redeploying Render, and completing Resend/Supabase URL & domain settings for arbitrary-user email delivery)*

---

## 1. Initial Git State — `PASS`
- **Branch:** `master`
- **Baseline Commit Hash:** `dc30554cbc9cc2694de88204afedda9f0a782853` (`fix: resolve Render Docker startup and Node.js compatibility`)
- **Working Tree Status:** Contains only the two-session authentication repair changes (`5` modified files, `3` new files/folders); zero `.env` or secret files staged/untracked; `git diff --check` exited `0`.

## 2. Backup Location — `PASS`
- Session 1 Backup (`20261209_165056`): `C:\Users\sahil\.gemini\antigravity\brain\5725bbfb-a489-4e4f-8311-2d3fa3b22f60\scratch\auth_repair_backup_20261209_165056\`
- Session 2 Backup (`20261209_171351`): `C:\Users\sahil\.gemini\antigravity\brain\5725bbfb-a489-4e4f-8311-2d3fa3b22f60\scratch\ux_backup_20261209_171351\`

## 3. Files Modified and Created — `PASS`
- **Modified:**
  - `apps/web/.env.example` (added `NEXT_PUBLIC_SITE_URL`)
  - `apps/web/types/index.ts` (added `requiresEmailConfirmation`, `emailNotConfirmed`, `errorCode`, `errorStatus`, `ResendConfirmationResponse`)
  - `apps/web/lib/data.ts` (updated `signupUser` with `emailRedirectTo`, added `resendConfirmationEmail`, enhanced `loginUser` unconfirmed detection)
  - `apps/web/app/(auth)/signup/page.tsx` (added `"Verify your PlantCircle account"` pending screen, email badge, 4-step Gmail instructions, 30s resend cooldown)
  - `apps/web/app/(auth)/login/page.tsx` (added inline resend confirmation recovery when `emailNotConfirmed` is true)
- **Created:**
  - `apps/web/lib/auth-helpers.ts` (`safeRedirectPath`, `getAuthRedirectUrl`, `isEmailNotConfirmedError`, `logSanitizedAuthDiagnostic`, `formatAuthError`, `processAuthCallbackParams`)
  - `apps/web/app/auth/callback/page.tsx` (handles PKCE `code` + `token_hash` verification, session check, `"Email verified successfully!"`, auto-redirect, and error recovery)
  - `apps/web/tests/auth.test.mjs` (unit tests for auth helpers & callback flows)

## 4. Authentication Audit — `PASS`
- **Signup:** `supabase.auth.signUp` passes `emailRedirectTo` pointing to `/auth/callback`; distinguishes active session vs. pending email confirmation; never redirects unconfirmed users to `/dashboard` and never shows raw `"Email not confirmed"` on signup.
- **Email Confirmation Callback:** Exchanges `code` via `exchangeCodeForSession` or `token_hash` via `verifyOtp`, verifies `getSession()` before redirecting, and shows recovery UI on expired/invalid/missing links or network failures.
- **Login & Resend:** Verified users log in normally; unconfirmed users get an inline **Resend confirmation email** button (`30s` cooldown, non-enumerating response).

## 5. Security Audit — `PASS`
- `safeRedirectPath` rejects `https://...`, `//...`, `/\...`, and backslashes, defaulting to `/dashboard`.
- `logSanitizedAuthDiagnostic` logs only `{ context, status, code }` in non-production; zero passwords, tokens, emails, or API keys logged.
- Email confirmation remains enabled; no secrets or `.env` files are staged or committed.

## 6. Supabase Compatibility — `WARNING`
- **Site URL / Redirect URLs:** Must be configured in Supabase Dashboard (**Authentication → URL Configuration**) to:
  - Site URL: `https://plantcircle.onrender.com`
  - Redirect URLs: `https://plantcircle.onrender.com/auth/callback` and `http://localhost:3000/auth/callback`
- **Code compatibility:** Works with both Supabase custom SMTP (Resend) and built-in SMTP.

## 7. SMTP Limitations — `WARNING`
- Current custom SMTP uses `smtp.resend.com:465` with sender `onboarding@resend.dev`.
- **Resend Sandbox Restriction:** `onboarding@resend.dev` **only delivers to your Resend account owner email address** and rejects arbitrary Gmail/user addresses without recording Sent Emails.
- **Required for Arbitrary Users:** Verify a custom domain in **Resend → Domains** (copy Resend's exact SPF/DKIM DNS records) and set Supabase Sender email to an address on that domain (e.g., `noreply@yourdomain.com`).

## 8. Frontend Test Results — `PASS`
- `node --test apps/web/tests/auth.test.mjs`: **5/5 passed** (`0` failed, mocked auth client; benign `MODULE_TYPELESS_PACKAGE_JSON` warning).
- `npm.cmd run typecheck` (`tsc --noEmit`): **0 errors**.
- `npm.cmd --prefix apps/web run lint`: **0 errors, 6 warnings** (`@next/next/no-img-element`).
- *(Prior full local Playwright E2E regression on baseline `dc30554`: **21/21 passed**.)*

## 9. Backend Test Results — `PASS`
- `uv run --no-project ... python -m pytest apps/api/tests -v`: **21 passed, 4 skipped, 1 warning** (`test_live_supabase_integration.py` skipped without `RUN_LIVE_SUPABASE_TESTS=1` / `apps/api/.env.test`; `StarletteDeprecationWarning` on `httpx2`).

## 10. Production Build Results — `PASS`
- `npx.cmd next build --webpack` (with `NEXT_TEST_WASM_DIR`): **Passed** (`17s`), all `13/13` routes built cleanly (`/` through `/signup`, including `○ /auth/callback`).

## 11. Render Configuration Review — `PASS`
- [render.yaml](render.yaml): Single Docker Web Service (`plantcircle`, `runtime: docker`, `plan: free`, `healthCheckPath: /health`).
- [Dockerfile](Dockerfile): Node `22-slim` + Python `3.12-slim` + Nginx, builds frontend with `NEXT_PUBLIC_API_URL=/api/v1` (same-origin via Nginx; `getAuthRedirectUrl` uses `window.location.origin` in browser so `https://plantcircle.onrender.com/auth/callback` works automatically).
- `FRONTEND_URL` on Render must be `https://plantcircle.onrender.com`.

## 12. Live Smoke-Test Results (`https://plantcircle.onrender.com`) — `WARNING`
- `GET /health`: **PASS** (`200`, `{"status":"ok","app_name":"PlantCircle API","environment":"production","supabase_configured":true}`)
- `GET /api/v1/auth/health`: **PASS** (`200`, `{"status":"ok","supabase_auth_configured":true}`)
- `GET /`: **PASS** (`200`, `"Shared plant care, one scan away."`)
- `GET /login`: **PASS** (`200`, `"Welcome back"`)
- `GET /signup`: **PASS** (`200`, `"Create your PlantCircle account"`)
- `GET /dashboard`: **PASS** (`200`, client-rendered auth guard)
- `GET /auth/callback`: **404 (Expected before redeploy)** — live Render still runs baseline `dc30554` prior to committing/pushing these local changes.
- **Live confirmation email delivery:** **NOT VERIFIED** (requires pushing these changes, deploying Render, and configuring Resend custom domain or testing with Resend owner email).

## 13. Outstanding Issues
1. Local auth repair changes are uncommitted/unpushed, so `/auth/callback` is `404` on live Render until deployed.
2. Resend `onboarding@resend.dev` restricts delivery to Resend owner email until a custom domain is verified.
3. Supabase Redirect URLs must include `https://plantcircle.onrender.com/auth/callback`.

## 14. Exact Deployment Instructions
1. Stage, commit, and push the approved authentication files to `origin/master` (commands provided in final response).
2. In Render Dashboard (`plantcircle`), trigger **Manual Deploy → Deploy latest commit** (with **Clear build cache**).
3. In Supabase Dashboard → **Authentication → URL Configuration**, set Site URL to `https://plantcircle.onrender.com` and add `https://plantcircle.onrender.com/auth/callback` to Redirect URLs.
4. In Resend Dashboard, verify a custom domain (or test initially using your Resend owner email) and update Supabase SMTP Sender email accordingly.
5. Test live signup → email confirmation link → `/auth/callback` → `/dashboard` → logout → login.

## 15. Rollback Plan
If a regression appears after deploying:
1. In Render Dashboard → **Events / Deploys**, click **Rollback** on the previous healthy `dc30554` deploy, **or**
2. Locally revert the commit safely with `git revert <new-commit-hash>` and `git push origin master`.

