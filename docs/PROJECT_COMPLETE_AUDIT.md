# PlantCircle — Complete Project Audit, Feature Verification & Codebase Documentation

**Audit Date:** 2026-12-09  
**Repository:** `https://github.com/sahilbeck89-commits/PlantCircle.git`  
**Branch:** `master` (`5f1cd7b`)  
**Scope:** Read-only technical audit of the entire PlantCircle monorepo (`apps/web`, `apps/api`, `supabase`, `docs`, `scripts`, and root configuration).

---

## 1. Executive Summary

PlantCircle is a community-based plant-care monorepo consisting of:
- **Frontend:** Next.js 16.5.1 (App Router, React 19.3.1, TypeScript, Tailwind CSS v4) in `apps/web`
- **Backend:** FastAPI REST API (Python 3.12, Pydantic v2, `supabase-py`) in `apps/api`
- **Database, Auth & Storage:** Supabase PostgreSQL (10 RLS-protected tables, 13 migrations), Supabase Auth (JWT), and Supabase Storage (4 image buckets)

**Current Verified Health:**
- **Backend Tests (`pytest apps/api/tests -v`):** **21 passed, 4 skipped** (default); **25 passed, 0 failed** when `RUN_LIVE_SUPABASE_TESTS=1` and dedicated QA credentials are supplied.
- **Frontend TypeScript (`tsc --noEmit`):** **0 errors**
- **Frontend ESLint (`eslint`):** **0 errors, 6 warnings** (`@next/next/no-img-element`)
- **Playwright Live E2E Suite (against local Next.js + FastAPI + live Supabase):** **21/21 passed, 0 failed** (`docs/test-results/results.json`)
- **Next.js Production Build (`next build --webpack`):** **Passed** (12 routes)

All core backend and frontend workflows are functional. Remaining gaps are primarily **UI completeness for secondary backend capabilities** (e.g., group join/leave/member-management UI, post-editing UI, standalone notifications/settings pages, and a dedicated care-logs history drawer) plus **production environment configuration** (`DEBUG=false`, `FRONTEND_URL`, and applying migration `013` in Supabase SQL Editor).

---

## 2. Complete Repository Structure

```text
PlantCircle/
├── .env.example
├── .gitignore
├── .github/workflows/ci.yml
├── package.json
├── README.md
├── render.yaml
├── RUN_LOCALHOST.txt
├── scripts/
│   └── dev.mjs
├── apps/
│   ├── api/
│   │   ├── .env.example
│   │   ├── .env.test.example
│   │   ├── README.md
│   │   ├── requirements.txt
│   │   ├── app/
│   │   │   ├── main.py
│   │   │   ├── api/v1/
│   │   │   │   ├── router.py
│   │   │   │   └── endpoints/ (auth, care_logs, comments, groups, likes, plants, posts, profiles, qr_codes, schedules, storage)
│   │   │   ├── core/ (config, dependencies, exceptions, logging, rate_limit, security)
│   │   │   ├── db/supabase.py
│   │   │   ├── schemas/ (care_log, common, community, group, plant, profile, qr, schedule, storage)
│   │   │   └── services/ (care_log_service, group_service, plant_service, post_service, profile_service, qr_service, schedule_service, storage_service)
│   │   └── tests/ (conftest, test_live_supabase_integration, test_phase1..6, test_security_and_hardening)
│   └── web/
│       ├── .env.example
│       ├── AGENTS.md
│       ├── eslint.config.mjs
│       ├── next.config.ts
│       ├── package.json
│       ├── postcss.config.mjs
│       ├── tsconfig.json
│       ├── vercel.json
│       ├── app/
│       │   ├── layout.tsx, globals.css, favicon.ico
│       │   ├── (marketing)/page.tsx
│       │   ├── (auth)/login/page.tsx, signup/page.tsx
│       │   ├── (dashboard)/layout.tsx, dashboard/page.tsx, plants/page.tsx, schedules/page.tsx, groups/page.tsx, community/page.tsx, profile/page.tsx
│       │   └── p/[qr_token]/page.tsx
│       ├── components/
│       │   ├── dashboard/ (StatCard, TaskRow, WeatherCard)
│       │   ├── layout/ (AppSidebar, MobileBottomNav)
│       │   ├── plants/ (CareCard, PlantCard)
│       │   ├── shared/ (EmptyState, ImageUpload, LoadingSkeleton, PageHeader, PlantCircleLogo, StatusBadge)
│       │   └── ui/ (Button, Card, Input)
│       ├── lib/ (api-client.ts, data.ts, mock-data.ts, supabase.ts, utils.ts)
│       ├── public/ (images/hero-botanical.jpg, images/plants/*.jpg, starter SVGs)
│       └── types/index.ts
├── supabase/
│   ├── config.toml
│   ├── seed.sql
│   └── migrations/ (001 through 013)
└── docs/
    ├── api-documentation.md, architecture.md, database-schema.md, deployment-guide.md, maintenance-and-monitoring.md, security.md
    ├── BUG_REPORT.md, PLANTCIRCLE_TEST_REPORT.md, SCREENSHOT_INDEX.md, PROJECT_COMPLETE_AUDIT.md
    ├── test-results/results.json
    └── screenshots/ (01-authentication .. 10-error-states, 43 PNGs)
```

---

## 3. Important File-by-File Explanations

| File | Purpose | What it does | Related feature |
| --- | --- | --- | --- |
| `package.json` | Root workspace scripts | Defines `dev` (`node scripts/dev.mjs`), `build`, `lint`, `typecheck` | Monorepo orchestration |
| `scripts/dev.mjs` | Unified local dev launcher | Preflights `.env`/ports and spawns FastAPI (`:8000`) + Next.js (`:3000`) with Windows SWC WASM fallback | Local development |
| `render.yaml` | Backend deployment spec | Configures Render Python service (`apps/api`, `uvicorn`, `/health`, `DEBUG=false`) | Deployment |
| `apps/web/vercel.json` | Frontend deployment spec | Declares Next.js framework preset for Vercel | Deployment |
| `apps/web/next.config.ts` | Next.js config | Sets `images: { unoptimized: true }` for external Supabase image URLs | Image rendering |
| `apps/web/lib/supabase.ts` | Browser Supabase client | Creates singleton `supabase-js` client from `NEXT_PUBLIC_SUPABASE_*` env vars | Authentication |
| `apps/web/lib/api-client.ts` | Authenticated HTTP wrapper | Attaches Supabase JWT `Authorization: Bearer` header, handles `204`, clears stale session on `401` | All API calls |
| `apps/web/lib/data.ts` | Frontend data layer | Maps FastAPI snake_case payloads to TypeScript UI models across all features | All frontend pages |
| `apps/api/app/main.py` | FastAPI app factory | Configures CORS, request ID/latency logging middleware, exception handlers, `/health`, and `/api/v1` router | Backend core |
| `apps/api/app/core/config.py` | Settings management | Loads Pydantic settings (`supabase_url`, `supabase_anon_key`, `frontend_url`, `watering_cooldown_hours`, `rate_limit_enabled`) | Backend config |
| `apps/api/app/core/security.py` | JWT verification | Verifies Bearer tokens via `create_public_supabase_client().auth.get_user(token)` | Auth & security |
| `apps/api/app/core/dependencies.py` | Auth & RLS dependencies | `get_current_user`, `get_optional_user`, and `get_user_supabase_client` | Auth & RLS |
| `apps/api/app/db/supabase.py` | Supabase client factory | Creates anon client and user-scoped client attaching JWT to both PostgREST and Storage headers | Database & Storage |
| `apps/api/app/core/rate_limit.py` | Sliding-window limiter | Thread-safe in-memory rate limits for QR scan (`60/min`), QR water (`20/min`), and uploads (`15/min`) | API protection |
| `apps/api/app/core/exceptions.py` | Centralized error handlers | Maps domain errors (`400/401/403/404/409/422/500`) to sanitized JSON | Error handling |
| `apps/api/app/services/qr_service.py` | QR business logic | Generates/regenerates QR tokens, calls public scan RPC and authenticated watering RPC | QR system |
| `apps/api/app/services/group_service.py` | Group & membership logic | CRUD for groups (with `returning="minimal"` + `get_group` for BUG-005), join/leave, role updates | Groups |
| `apps/api/app/services/storage_service.py` | Image upload/delete | Validates bucket, MIME type, size limit, and `{user.id}/` path ownership | Storage |

---

## 4. Frontend Feature Audit (`apps/web`)

1. **Landing Page (`app/(marketing)/page.tsx`):** Static marketing hero with plant showcase cards (`public/images/plants/*.jpg`), CTAs to `/signup`, `/login`, `/p/qr_monstera_01`. **Verified working.**
2. **Login & Registration (`app/(auth)/login/page.tsx`, `signup/page.tsx`):** Client-side validation, `supabase.auth.signInWithPassword` / `signUp`, password visibility toggle, `safeRedirectPath` open-redirect guard. **Verified working.**
3. **Dashboard (`app/(dashboard)/dashboard/page.tsx`):** Uses `StatCard`, `TaskRow`, `WeatherCard`, `PlantCard`; calls `getDashboardData()` (`/profiles/me`, `/plants`, `/groups`); supports status filter tabs and quick watering. **Verified working.**
4. **Plant Management (`app/(dashboard)/plants/page.tsx`):** Lists plants, status filter tabs, Add Plant + Edit Plant + Delete Plant (`Remove`), `ImageUpload` (`plant-images` bucket), and auto-creates QR code (`POST /plants/{id}/qr-code`). **Verified working.**
5. **QR Scanning & Watering (`app/p/[qr_token]/page.tsx`, `components/plants/CareCard.tsx`):** Loads public plant info without auth (`GET /qr/{token}/scan`); redirects unauthenticated users to `/login?next=/p/<qr_token>`; records authenticated watering (`POST /qr/{token}/water`) with optional notes and cooldown UI. **Verified working.**
6. **Care Schedules (`app/(dashboard)/schedules/page.tsx`):** Lists schedules, creates schedule (`watering/fertilizing/pruning/misting/other`), toggles `reminderEnabled`, deletes schedule. **Verified working.**
7. **Groups (`app/(dashboard)/groups/page.tsx`):** Lists accessible groups and creates public groups (`createGroup`). **Create/List working**; UI buttons for joining/leaving groups (`joinGroup`, `leaveGroup` exist in `lib/data.ts`) and viewing per-group detail/members are **not wired in UI**.
8. **Community (`app/(dashboard)/community/page.tsx`):** Global feed, filter tabs, New Post composer with `ImageUpload` (`community-posts`), Like (`likePost`), Comments drawer (`getComments`, `createComment`), Delete own post (`deletePost`). **Working**; post editing (`PATCH /posts/{id}`) and unlike (`DELETE /posts/{id}/like`) are not exposed in UI.
9. **User Profile (`app/(dashboard)/profile/page.tsx`):** Displays profile, edits `fullName`, `username`, `location`, `bio` (`updateProfile`), uploads avatar (`ImageUpload` `avatars` bucket), and signs out (`logoutUser`). **Verified working.**
10. **Navigation & Responsive (`components/layout/AppSidebar.tsx`, `MobileBottomNav.tsx`):** Desktop sidebar + mobile bottom nav; Playwright verified `0` horizontal overflow at `1440×900`, `768×1024`, and `390×844`. **Verified working.**

---

## 5. Backend Feature Audit & Complete API Reference (`apps/api`)

Prefix: `/api/v1` (except root `GET /health`).

| HTTP Method | Endpoint | Purpose | Authentication | Related Feature |
| --- | --- | --- | --- | --- |
| `GET` | `/health` | Service health & env status | Public | Health |
| `GET` | `/api/v1/auth/health` | Auth & Supabase config check | Public | Authentication |
| `GET` | `/api/v1/auth/me` | Return verified JWT user ID & email | Bearer JWT | Authentication |
| `GET` | `/api/v1/profiles/me` | Fetch caller's profile | Bearer JWT | Profiles |
| `PATCH` | `/api/v1/profiles/me` | Update caller's profile | Bearer JWT | Profiles |
| `POST` | `/api/v1/plants` | Create a plant | Bearer JWT | Plants |
| `GET` | `/api/v1/plants` | List paginated plants + active `qr_token` | Bearer JWT | Plants |
| `GET` | `/api/v1/plants/{plant_id}` | Get single plant details | Bearer JWT | Plants |
| `PATCH` | `/api/v1/plants/{plant_id}` | Update owned plant | Bearer JWT | Plants |
| `DELETE` | `/api/v1/plants/{plant_id}` | Delete owned plant | Bearer JWT | Plants |
| `POST` | `/api/v1/plants/{plant_id}/qr-code` | Create or regenerate QR token | Bearer JWT | QR Codes |
| `GET` | `/api/v1/plants/{plant_id}/qr-code` | Fetch active QR token | Bearer JWT | QR Codes |
| `GET` | `/api/v1/qr/{token}/scan` | Public QR plant lookup (rate-limited) | Public | QR Scanning |
| `POST` | `/api/v1/qr/{token}/water` | Atomic authenticated QR watering | Bearer JWT | QR Watering |
| `DELETE` | `/api/v1/qr/{token}` | Deactivate owned QR token | Bearer JWT | QR Codes |
| `POST` | `/api/v1/plants/{plant_id}/care-logs` | Create care log entry | Bearer JWT | Care Logs |
| `GET` | `/api/v1/plants/{plant_id}/care-logs` | List care logs for plant | Bearer JWT | Care Logs |
| `PATCH` | `/api/v1/care-logs/{log_id}` | Update own care log | Bearer JWT | Care Logs |
| `DELETE` | `/api/v1/care-logs/{log_id}` | Delete own care log | Bearer JWT | Care Logs |
| `POST` | `/api/v1/groups` | Create group (creator auto-admin) | Bearer JWT | Groups |
| `GET` | `/api/v1/groups` | List accessible groups | Bearer JWT | Groups |
| `GET` | `/api/v1/groups/{group_id}` | Get group details | Bearer JWT | Groups |
| `PATCH` | `/api/v1/groups/{group_id}` | Update group (admin only) | Bearer JWT | Groups |
| `DELETE` | `/api/v1/groups/{group_id}` | Delete group (admin only) | Bearer JWT | Groups |
| `POST` | `/api/v1/groups/{group_id}/join` | Join public group | Bearer JWT | Group Memberships |
| `POST` | `/api/v1/groups/{group_id}/leave` | Leave group | Bearer JWT | Group Memberships |
| `GET` | `/api/v1/groups/{group_id}/members` | List group members | Bearer JWT | Group Memberships |
| `PATCH` | `/api/v1/groups/{group_id}/members/{user_id}` | Update member role (admin only) | Bearer JWT | Group Memberships |
| `POST` | `/api/v1/schedules` | Create care schedule | Bearer JWT | Schedules |
| `GET` | `/api/v1/schedules` | List user's schedules | Bearer JWT | Schedules |
| `GET` | `/api/v1/schedules/upcoming` | List upcoming due schedules | Bearer JWT | Schedules |
| `GET` | `/api/v1/plants/{plant_id}/schedules` | List schedules for a plant | Bearer JWT | Schedules |
| `GET` | `/api/v1/schedules/{schedule_id}` | Get single schedule | Bearer JWT | Schedules |
| `PATCH` | `/api/v1/schedules/{schedule_id}` | Update schedule / reminder | Bearer JWT | Schedules |
| `DELETE` | `/api/v1/schedules/{schedule_id}` | Delete schedule | Bearer JWT | Schedules |
| `POST` | `/api/v1/posts` | Create community post | Bearer JWT | Community |
| `GET` | `/api/v1/posts` | List paginated posts (optional group/type filter) | Optional JWT | Community |
| `GET` | `/api/v1/posts/{post_id}` | Get single post | Optional JWT | Community |
| `PATCH` | `/api/v1/posts/{post_id}` | Update own post | Bearer JWT | Community |
| `DELETE` | `/api/v1/posts/{post_id}` | Delete own post | Bearer JWT | Community |
| `POST` | `/api/v1/posts/{post_id}/comments` | Add comment to post | Bearer JWT | Comments |
| `GET` | `/api/v1/posts/{post_id}/comments` | List comments on post | Bearer JWT | Comments |
| `PATCH` | `/api/v1/comments/{comment_id}` | Update own comment | Bearer JWT | Comments |
| `DELETE` | `/api/v1/comments/{comment_id}` | Delete own comment | Bearer JWT | Comments |
| `POST` | `/api/v1/posts/{post_id}/like` | Like post (unique per user) | Bearer JWT | Likes |
| `DELETE` | `/api/v1/posts/{post_id}/like` | Unlike post | Bearer JWT | Likes |
| `GET` | `/api/v1/posts/{post_id}/likes` | Get like count & caller status | Optional JWT | Likes |
| `POST` | `/api/v1/storage/{bucket}/upload` | Upload JPEG/PNG/WebP image | Bearer JWT | Storage |
| `DELETE` | `/api/v1/storage/{bucket}/{file_path}` | Delete user-owned image | Bearer JWT | Storage |

---

## 6. Database Architecture & ER Diagram (`supabase/migrations/001`–`013`)

**Tables (all RLS-enabled in `008_enable_rls.sql`):**
- `public.profiles` (1:1 with `auth.users`)
- `public.plants` (`user_id -> profiles.id`, `group_id -> groups.id`)
- `public.plant_qr_codes` (1:1 `plant_id -> plants.id`, `owner_id -> profiles.id`)
- `public.plant_care_logs` (`plant_id -> plants.id`, `user_id -> profiles.id`)
- `public.care_schedules` (`plant_id -> plants.id`, `user_id -> profiles.id`)
- `public.groups` (`created_by -> profiles.id`)
- `public.group_members` (`group_id -> groups.id`, `user_id -> profiles.id`, unique `(group_id, user_id)`)
- `public.community_posts` (`user_id -> profiles.id`, nullable `group_id -> groups.id`)
- `public.post_comments` (`post_id -> community_posts.id`, `user_id -> profiles.id`)
- `public.post_likes` (`post_id -> community_posts.id`, `user_id -> profiles.id`, unique `(post_id, user_id)`)

**Triggers & RPCs:**
- `trg_auth_users_create_profile` (`009`): Auto-creates `profiles` row on `auth.users` insert.
- `trg_groups_add_creator_admin` (`009`): Auto-enrolls group creator as `admin` in `group_members`.
- `trg_*_updated_at` (`009`): Maintains `updated_at` timestamps.
- `get_public_plant_by_qr_token` (`004`/`011`): `SECURITY DEFINER` (`search_path = public`) returning only approved public plant fields.
- `record_authenticated_watering_by_qr_token` (`012`): `SECURITY DEFINER` (`search_path = public`) verifying `auth.uid()`, ownership/membership, `FOR UPDATE` row lock, cooldown, and atomic `plant_care_logs` insert.
- **Storage Buckets (`010`):** `avatars` (5 MiB), `plant-images`, `group-covers`, `community-posts` (10 MiB); public read, authenticated `{auth.uid()}/` folder write/delete.

```mermaid
erDiagram
    PROFILES ||--o{ PLANTS : owns
    PROFILES ||--o{ GROUPS : creates
    PROFILES ||--o{ GROUP_MEMBERS : joins
    GROUPS ||--o{ GROUP_MEMBERS : has
    GROUPS ||--o{ PLANTS : shares
    GROUPS ||--o{ COMMUNITY_POSTS : scopes
    PLANTS ||--|| PLANT_QR_CODES : has
    PLANTS ||--o{ PLANT_CARE_LOGS : logs
    PLANTS ||--o{ CARE_SCHEDULES : schedules
    PROFILES ||--o{ PLANT_CARE_LOGS : performs
    PROFILES ||--o{ COMMUNITY_POSTS : authors
    COMMUNITY_POSTS ||--o{ POST_COMMENTS : has
    COMMUNITY_POSTS ||--o{ POST_LIKES : receives
```

---

## 7. Feature Verification Results

| Feature | Classification | Evidence |
| --- | --- | --- |
| Authentication & Session | **WORKING** | Live JWT tests passed (`200` valid, `401` invalid/expired/missing/wrong-project); Playwright login/signup/logout/guard passed |
| Dashboard | **WORKING** | Playwright verified stats, filters, and session reload (`21/21` E2E) |
| Plants CRUD & Image Upload | **WORKING** | Playwright verified add + PNG upload to `plant-images`, edit, delete; `pytest` passed |
| QR Generation, Scan & Watering | **WORKING** | Live QR security check + Playwright verified public scan (`200`, no private fields), unauth redirect, owner water (`200`), cross-user `403`, spoof `422` |
| Care Schedules & Reminders | **WORKING** | Playwright verified create, reminder toggle, delete; `pytest` passed |
| Care Logs History | **PARTIALLY WORKING** | Backend CRUD & QR watering log creation **verified working** (`pytest` + DB); frontend has no dedicated care-logs history list UI |
| Groups & Memberships | **PARTIALLY WORKING** | Backend CRUD, join/leave, permissions, and `BUG-005` fix **verified working** (`pytest` + Playwright create group); frontend `/groups` only exposes list & create (no join/leave/member UI) |
| Community Posts, Comments, Likes | **WORKING** | Playwright verified feed, create, like, comment, delete; `pytest` passed (post editing UI & unlike button are optional omissions) |
| User Profile & Avatar Upload | **WORKING** | Playwright verified view, edit, and `avatars` bucket upload |
| Responsive Design | **WORKING** | Playwright verified zero overflow at `1440×900`, `768×1024`, `390×844` |

---

## 8. Application Request Lifecycle (Key Flows)

All authenticated flows follow:
`User Action -> Next.js Client Component -> lib/data.ts -> lib/api-client.ts (attaches Supabase JWT Bearer token) -> FastAPI Router -> Depends(get_current_user) [Supabase Auth get_user(token)] -> Depends(get_user_supabase_client) [JWT attached to PostgREST/Storage] -> Service Layer -> PostgreSQL RLS / RPC -> Pydantic Response -> React State Update`.

- **Scanning a QR Code:** Unauthenticated visitor opens `/p/[qr_token]` -> `getPlantByQrToken` (`requireAuth: false`) -> `GET /api/v1/qr/{token}/scan` -> `qr_scan_limiter` -> `create_public_supabase_client().rpc("get_public_plant_by_qr_token")` -> public fields rendered in `CareCard`.
- **Watering via QR:** Authenticated user submits `CareCard` -> `POST /api/v1/qr/{token}/water` -> JWT verified -> `record_authenticated_watering_by_qr_token` locks plant row `FOR UPDATE`, checks `auth.uid()` ownership/membership and cooldown, updates `plants` & inserts `plant_care_logs`.
- **Uploading an Image:** `ImageUpload` sends `FormData` -> `POST /api/v1/storage/{bucket}/upload` -> `storage_upload_limiter` + MIME/size validation -> `client.storage.from_(bucket).upload` with caller JWT -> Storage RLS `{auth.uid()}/` check -> returns `public_url`.

---

## 9. Security Architecture

- **RLS on all 10 tables** + Storage `{auth.uid()}/` folder isolation; no service-role key is used in request handlers or frontend.
- **JWT Verification:** Real-time verification via Supabase Auth (`get_user`), never decoding unverified JWT claims and never logging tokens/passwords.
- **Input & Redirect Hardening:** Pydantic `extra="forbid"` blocks client `user_id`/`created_by` spoofing; `safeRedirectPath` prevents open redirects; `0` `dangerouslySetInnerHTML`/`eval` calls.
- **CORS & Rate Limiting:** Explicit `FRONTEND_URL` origins; sliding-window rate limiters on QR scan, QR water, and storage upload.

---

## 10. Remaining Issues, Unused Files & Deployment Readiness

### Incomplete / Optional Enhancements
1. **Frontend UI coverage gaps:** `/groups` lacks join/leave/member-management UI even though `joinGroup`/`leaveGroup` exist in `lib/data.ts`; `/community` lacks an edit-post UI and explicit unlike toggle; no dedicated care-logs history viewer UI.
2. **Backend `DEBUG` default:** `Settings.debug` in `apps/api/app/core/config.py` defaults to `True` for local dev (already overridden to `"false"` in `render.yaml`, must be set to `false` in any deployment).
3. **In-memory rate limiting:** `SlidingWindowRateLimiter` is per-process; multi-worker deployments do not share counters.
4. **Live Supabase migration `013`:** Ensure `supabase/migrations/013_fix_groups_select_rls_for_insert_returning.sql` is applied in Supabase SQL Editor if any direct PostgREST client performs `INSERT ... RETURNING *` on `groups`.

### Unnecessary / Unused Files Identified (Not Deleted in Audit)
- `apps/web/public/file.svg`, `globe.svg`, `next.svg`, `vercel.svg`, `window.svg` — leftover Create Next App starter SVGs (zero references in `apps/web`).
- `RUN_LOCALHOST.txt` — local developer quick-start text file redundant with `README.md`.
- `apps/web/lib/mock-data.ts` — fallback mock data only used when `NEXT_PUBLIC_ENABLE_MOCK_FALLBACK=true` (disabled by default).

### Deployment Readiness Assessment
**READY FOR DEPLOYMENT** (with standard production env configuration: `APP_ENV=production`, `DEBUG=false`, exact `FRONTEND_URL`, and `NEXT_PUBLIC_ENABLE_MOCK_FALLBACK=false`). All core features, authentication, RLS policies, QR security, backend tests, frontend typecheck/lint/build, and Playwright E2E flows are verified and passing.

