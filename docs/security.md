# PlantCircle Security Architecture

## 1. Authentication & JWT Verification
- **Supabase Auth** handles signup, login, and session management.
- FastAPI verifies every Bearer token via `supabase.auth.get_user(token)` (`apps/api/app/core/security.py`).
- Tokens are **never** decoded without signature/server verification and are **never** logged.
- Frontend-supplied user IDs are ignored; identity always comes from `AuthenticatedUser.id` (`auth.uid()`).

## 2. Row Level Security (RLS) & User-Scoped Clients
- All ordinary user requests use `get_user_supabase_client()`, which initializes Supabase with `SUPABASE_ANON_KEY` + the caller's verified JWT so PostgreSQL RLS policies execute as `auth.uid()`.
- `SUPABASE_SERVICE_ROLE_KEY` is never exposed to Next.js and is not used for ordinary user endpoints.

## 3. Public QR Scanning vs. Authenticated-Only QR Watering
- **Public Scan (`GET /api/v1/qr/{token}/scan`)**: Calls `get_public_plant_by_qr_token(p_qr_token)` RPC, returning only approved public plant-care fields when `is_active = true`. Never exposes `user_id`, `owner_id`, or private profile fields.
- **Authenticated Watering (`POST /api/v1/qr/{token}/water`)**:
  - Requires a valid Supabase JWT (`401` if missing/invalid).
  - Calls `record_authenticated_watering_by_qr_token(p_qr_token, p_notes, p_cooldown_hours)` (`012_authenticated_qr_watering_rpc.sql`).
  - Function permissions: `REVOKE ALL FROM PUBLIC; GRANT EXECUTE TO authenticated;` (never accessible to `anon`).
  - Uses `SECURITY DEFINER SET search_path = public` with explicit checks: `auth.uid() IS NOT NULL`, `plants.user_id = auth.uid()` OR `is_group_member(plants.group_id, auth.uid())`, row-level `FOR UPDATE OF p` locking, configurable cooldown enforcement, and atomic update + `plant_care_logs` insert in one transaction.

## 4. Storage Security
- Buckets (`avatars`, `plant-images`, `group-covers`, `community-posts`) enforce `{auth.uid()}/{uuid}.{ext}` object paths.
- MIME types restricted to `image/jpeg`, `image/png`, `image/webp`; sizes capped at `5 MiB` (avatars) and `10 MiB` (others).
- Deletion validates `path.startswith(f"{user.id}/")` before calling Supabase Storage.

