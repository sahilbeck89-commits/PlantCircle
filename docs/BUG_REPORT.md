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
- **Status:** Fixed
- **Affected Endpoint:** `POST /api/v1/groups` (`/groups` page)
- **Root Cause:** During `INSERT INTO public.groups (...) VALUES (...) RETURNING *`, PostgreSQL evaluated the `SELECT` RLS policy (`public.can_access_group(id, auth.uid())`) using the statement-start snapshot, before the newly inserted row was visible to the `STABLE` subquery inside `can_access_group`. That caused `SELECT` RLS to return `false` during `RETURNING *` and raise `42501: new row violates row-level security policy for table "groups"`.
- **Resolution:**
  1. Updated `create_group` in `apps/api/app/services/group_service.py` to generate a UUID primary key, insert with `returning="minimal"`, and immediately fetch the created row via `get_group(group_id, client)` (preserving all `INSERT` `WITH CHECK` and `SELECT` RLS checks).
  2. Added `supabase/migrations/013_fix_groups_select_rls_for_insert_returning.sql` to update the `public.groups` `SELECT` policy to `using (created_by = auth.uid() or public.can_access_group(id, auth.uid()))` so direct `INSERT ... RETURNING *` also succeeds without weakening RLS.
  3. Added `test_group_creation_security_controls` in `apps/api/tests/test_phase3_groups.py` and verified `19/19` E2E browser tests passing (including live group creation).

