# PlantCircle — Bug Report

**Test Date:** 2026-12-09  
**Environment:** Local Next.js (`http://localhost:3000`) + FastAPI (`http://127.0.0.1:8000`) + Live Supabase

---

## BUG-001: Storage Upload Fails with HTTP 500 (`StorageApiError`)
- **Severity:** High
- **Status:** Fixed
- **Affected Endpoints:** `POST /api/v1/storage/plant-images/upload`, `POST /api/v1/storage/avatars/upload`
- **Root Cause:** `create_user_supabase_client` in `apps/api/app/db/supabase.py` called `client.postgrest.auth(access_token)` without passing the `Authorization: Bearer <access_token>` header to `ClientOptions`, leaving `client.storage` unauthenticated against Supabase Storage RLS (`{auth.uid()}/...`).
- **Resolution:** Updated `create_user_supabase_client` to initialize `create_client` with `ClientOptions(headers={"Authorization": f"Bearer {access_token}"})`. Verified via E2E plant image and avatar uploads.

## BUG-002: Plant QR Code Creation Fails with HTTP 500 (`AttributeError`)
- **Severity:** High
- **Status:** Fixed
- **Affected Endpoint:** `POST /api/v1/plants/{plant_id}/qr-code`
- **Root Cause:** `apps/api/app/services/qr_service.py` accessed `existing_res.data` after `.maybe_single().execute()`, which in `supabase-py` returns `None` (not an object with `.data = None`) when zero rows match.
- **Resolution:** Added `None` guards (`existing = existing_res.data if existing_res else None` and `if not res or not res.data:`). Verified via E2E plant creation and QR card scan.

## BUG-003: Care Schedule Creation Fails with HTTP 500 (`AttributeError`)
- **Severity:** High
- **Status:** Fixed
- **Affected Endpoint:** `POST /api/v1/schedules`
- **Root Cause:** `apps/api/app/services/schedule_service.py` accessed `dup.data` without guarding `None` returned by `.maybe_single().execute()` when no duplicate schedule exists.
- **Resolution:** Updated to `if dup and dup.data:` and guarded `get_schedule` with `if not res or not res.data:`. Verified via E2E schedule creation, reminder toggle, and deletion.

## BUG-004: Post Like Fails with HTTP 500 (`AttributeError`)
- **Severity:** Medium
- **Status:** Fixed
- **Affected Endpoint:** `POST /api/v1/posts/{post_id}/like`
- **Root Cause:** `apps/api/app/services/post_service.py` accessed `existing.data` without guarding `None` returned by `.maybe_single().execute()` when the user had not yet liked the post.
- **Resolution:** Guarded `existing` and other `.maybe_single().execute()` results in `post_service.py`. Verified via E2E post creation, like, comment, and deletion.

## BUG-005: Group Creation Fails with HTTP 500 (`42501` RLS Policy Violation)
- **Severity:** High
- **Status:** Open (Live Supabase Database RLS)
- **Affected Endpoint:** `POST /api/v1/groups` (`/groups` page)
- **Reproduction Steps:**
  1. Sign in as an authenticated user.
  2. Navigate to `/groups`.
  3. Click `Create group`, fill name and description, and submit.
  4. Observe `POST /api/v1/groups` returning `500 Internal Server Error` (`APIError: 42501: new row violates row-level security policy for table "groups"`).
- **Root Cause:** The live Supabase database rejects `INSERT` into `public.groups` under RLS policy `42501` even when `created_by = auth.uid()`, indicating the live database's `groups` RLS policy or trigger differs from or has not been aligned with `supabase/migrations/008_enable_rls.sql`.
- **Recommended Fix:** Inspect and re-apply the `groups` `INSERT`/`SELECT` RLS policies (`008_enable_rls.sql` lines 265–274) in the Supabase SQL editor with owner privileges. (Not modified during QA per production database safety rules.)

