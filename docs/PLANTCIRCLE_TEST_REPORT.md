# PlantCircle — Complete Website Testing Report

**Test Date:** 2026-12-09 (UTC: `2026-12-08T21:31:46Z`)  
**Browser:** Google Chrome (Headless via Playwright)  
**Viewports Tested:** Desktop (`1440×900`), Tablet (`768×1024`), Mobile (`390×844`)  
**Frontend URL:** `http://localhost:3000` (Next.js 16.5.1)  
**Backend URL:** `http://127.0.0.1:8000` (FastAPI + Supabase PostgreSQL / Auth / Storage)

---

## 1. Executive Summary

| Metric | Value |
| --- | --- |
| Total features discovered | 8 implemented feature areas (`/`, Auth, Dashboard, Plants + QR Care Card, Schedules/Reminders, Groups, Community, Profile) |
| Total features tested | 8 |
| Total automated browser test cases | 19 |
| Passed test cases | 19 |
| Failed test cases | 0 |
| Skipped test cases | 0 (in E2E browser suite; note `/notifications` and `/settings` do not exist as separate routes) |
| Total screenshots captured | 43 PNG screenshots in `docs/screenshots/` |
| Total bugs discovered | 5 |
| Bugs fixed during QA | 5 (all 5 resolved) |
| Remaining open bugs | 0 |

Backend unit/API test verification after all fixes:
- `python -m pytest apps/api/tests -v`: **20 passed, 4 skipped** (`test_live_supabase_integration.py` skipped because `RUN_LIVE_SUPABASE_TESTS=1` and `apps/api/.env.test` are not configured).

---

## 2. Features Discovered vs. Not Implemented

Implemented routes discovered from `apps/web/app/`:
1. **Landing Page** (`/`)
2. **Authentication** (`/login`, `/signup`, protected route guards, session persistence, logout)
3. **Dashboard** (`/dashboard`) — statistics cards, weather widget, upcoming tasks, plant summaries, status filter tabs
4. **Plant Management & QR Care Card** (`/plants`, `/p/[qr_token]`) — list, filter tabs, add with image upload, edit, delete, public QR card, authenticated QR watering
5. **Plant Care Schedules** (`/schedules`) — list, create schedule, toggle reminder notifications, delete schedule
6. **Groups** (`/groups`) — list groups, create group
7. **Community** (`/community`) — feed, filter/composer, create post, like post, view/add comments, delete own post
8. **User Profile** (`/profile`) — view profile, edit profile fields, upload avatar image, sign out

Not implemented as standalone routes in the repository:
- `/notifications` (reminder toggles live inside `/schedules`)
- `/settings` (profile settings and sign-out live inside `/profile`)
- Search input / sort dropdown / post editing UI (not implemented in frontend pages; filter tabs exist on `/dashboard` and `/plants`)

---

## 3. Automated E2E Test Case Results

| # | Feature | Test Case | Status | Duration | Notes |
| --- | --- | --- | --- | --- | --- |
| 1 | Landing Page | Landing page loads | Passed | 3579 ms | Hero, CTAs, and layout rendered |
| 2 | Authentication | Protected route blocks unauthenticated user | Passed | 3714 ms | `/dashboard` displays sign-in prompt |
| 3 | Authentication | Signup page & client validation | Passed | 2889 ms | Empty submit triggers name validation |
| 4 | Authentication | Login page & client validation | Passed | 2754 ms | Invalid email triggers client alert |
| 5 | Authentication | Login invalid credentials error | Passed | 1741 ms | Invalid password displays auth alert |
| 6 | Authentication | Successful login redirects to dashboard | Passed | 5135 ms | Dedicated QA user redirected to `/dashboard` |
| 7 | Dashboard | Dashboard loaded, session persists, & filter tabs | Passed | 4642 ms | Reload preserves session; `Overdue` / `All plants` tabs work |
| 8 | Plant Management | Add plant with image upload | Passed | 9102 ms | Uploaded PNG to `plant-images` & generated QR code |
| 9 | Plant Management | QR care card view & authenticated watering | Passed | 5425 ms | Loaded `/p/<qr_token>` and recorded watering |
| 10 | Plant Management | Invalid QR token error state | Passed | 2723 ms | `/p/nonexistent_qr_token_999` shows empty/not-found state |
| 11 | Plant Management | Edit plant information | Passed | 5877 ms | Renamed plant to `QA Test Fern Updated` |
| 12 | Plant Care | Care schedules create, toggle reminder, & delete | Passed | 8867 ms | Created schedule, toggled reminder, deleted schedule |
| 13 | Plant Management | Delete plant & verify removal | Passed | 5494 ms | Deleted test plant and verified removal from DOM |
| 14 | Groups | Groups list & create group | Passed | 6475 ms | Created `QA Botanical Circle` via `/groups` and verified in UI |
| 15 | Community | Community feed create, like, comment, & delete post | Passed | 13236 ms | Created post, liked, added comment, deleted test post |
| 16 | User Profile | User profile view, edit, & avatar upload | Passed | 8515 ms | Updated name/location/bio & uploaded avatar to `avatars` |
| 17 | Responsive | Tablet responsive layout (`768×1024`) | Passed | 7975 ms | Zero horizontal overflow on `/dashboard`, `/plants` |
| 18 | Responsive | Mobile responsive layout (`390×844`) | Passed | 17645 ms | Zero horizontal overflow on `/`, `/dashboard`, `/plants`, `/community`, `/profile` |
| 19 | Authentication | Logout clears session & restricts protected pages | Passed | 8620 ms | Sign out cleared session and restricted `/plants` |

---

## 4. Bugs Discovered & Fixed

1. **Fixed:** `apps/api/app/db/supabase.py` — `create_user_supabase_client` did not forward the user's JWT to `client.storage`, causing `POST /api/v1/storage/{bucket}/upload` (`plant-images` and `avatars`) to fail with `StorageApiError` (HTTP 500). Fixed by passing `ClientOptions(headers={"Authorization": f"Bearer {access_token}"})`.
2. **Fixed:** `apps/api/app/services/qr_service.py` — `create_qr_code` and `get_active_qr_for_plant` accessed `.data` without guarding `None` returned by `supabase-py`'s `.maybe_single().execute()` when zero rows match, causing `AttributeError` (HTTP 500) on plant QR creation.
3. **Fixed:** `apps/api/app/services/schedule_service.py` — `create_schedule` and `get_schedule` accessed `.data` without guarding `None` from `.maybe_single().execute()`, causing `AttributeError` (HTTP 500) on schedule creation.
4. **Fixed:** `apps/api/app/services/post_service.py` — `like_post`, `get_post`, `update_comment`, and `delete_comment` accessed `.data` without guarding `None` from `.maybe_single().execute()`, causing `AttributeError` (HTTP 500) when liking a post.
5. **Fixed:** `apps/api/app/services/group_service.py` & `supabase/migrations/013_fix_groups_select_rls_for_insert_returning.sql` — `create_group` previously used `INSERT ... RETURNING *`, which failed PostgreSQL `SELECT` RLS (`can_access_group`) on the statement-start snapshot (`42501`). Fixed by inserting with `returning="minimal"` + fetching via `get_group`, plus adding migration `013`.

