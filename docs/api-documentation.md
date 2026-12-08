# PlantCircle API Documentation (FastAPI — `/api/v1`)

> Updated alongside **Phase 1 (Backend Foundation & Authentication)**. All authenticated endpoints verify Supabase Auth JWTs and enforce PostgreSQL RLS via user-scoped clients.

## Base URL & Interactive Docs

- Local API: `http://localhost:8000`
- Versioned prefix: `/api/v1`
- Swagger UI: `http://localhost:8000/docs`
- OpenAPI JSON: `http://localhost:8000/openapi.json`

---

## Phase 1 Endpoints (Implemented)

### `GET /health`
Public service health check.
- **Auth:** None
- **200 Response:**
  ```json
  {
    "status": "ok",
    "app_name": "PlantCircle API",
    "environment": "development",
    "supabase_configured": true
  }
  ```

### `GET /api/v1/auth/health`
Public auth configuration check.
- **Auth:** None
- **200 Response:**
  ```json
  {
    "status": "ok",
    "supabase_auth_configured": true
  }
  ```

### `GET /api/v1/auth/me`
Verify Supabase Bearer JWT and return user identity.
- **Auth:** `Authorization: Bearer <jwt>`
- **200 Response:** `{ "id": "<uuid>", "email": "user@example.com" }`
- **401 Error:** `{ "detail": "Missing or invalid Authorization header" }`

### `GET /api/v1/profiles/me`
Fetch the authenticated user's profile (`profiles` table under RLS).
- **Auth:** `Authorization: Bearer <jwt>`
- **200 Response:**
  ```json
  {
    "id": "<uuid>",
    "username": "aarav",
    "full_name": "Aarav",
    "avatar_url": null,
    "bio": "Hostel steward",
    "location": "West Wing",
    "created_at": "2026-12-08T18:00:00Z",
    "updated_at": "2026-12-08T18:00:00Z"
  }
  ```
- **401 / 404 Errors:** Invalid JWT (`401`) or profile not found (`404`).

### `PATCH /api/v1/profiles/me`
Update the authenticated user's own profile (`username`, `full_name`, `avatar_url`, `bio`, `location`). Rejects unknown fields (`422`).
- **Auth:** `Authorization: Bearer <jwt>`
- **Request Body:** `{ "bio": "Updated bio", "location": "Floor 2" }`
- **200 Response:** Updated `ProfileResponse`
- **401 / 409 / 422 Errors:** Unauthorized (`401`), duplicate username (`409`), validation error (`422`).

---

## Phase 2 Endpoints (Implemented — Plants, QR Codes & Care Logs)

### Plants (Authenticated — Bearer JWT, RLS-enforced)
- `POST /api/v1/plants` — Create a plant (`201`).
- `GET /api/v1/plants?q=&status=&limit=&offset=` — Search, filter, and paginate accessible plants (`200`).
- `GET /api/v1/plants/{plant_id}` — Retrieve plant details (`200` / `404`).
- `PATCH /api/v1/plants/{plant_id}` — Update owned plant (`200` / `403` / `404`).
- `DELETE /api/v1/plants/{plant_id}` — Delete owned plant (`204` / `403` / `404`).

### QR Codes & Authenticated QR Watering
- `POST /api/v1/plants/{plant_id}/qr-code` — Generate or regenerate an unpredictable QR token (`201`; `409` if active QR already exists and `regenerate=false`).
- `GET /api/v1/plants/{plant_id}/qr-code` — Fetch active QR code metadata for an owned plant (`200` / `403` / `404`).
- `GET /api/v1/qr/{token}/scan` — **Public (no auth required)**: Fetch approved public plant-care card fields via `get_public_plant_by_qr_token` RPC (`200` / `404`). Never exposes `user_id`, `owner_id`, or private profile fields.
- `POST /api/v1/qr/{token}/water` — **Authenticated-only (`401` without valid JWT)**: Calls `record_authenticated_watering_by_qr_token` RPC, verifies ownership or group membership (`403` if unauthorized), locks the plant row atomically (`409` on cooldown conflict), updates `plants`, and inserts a `plant_care_logs` entry with `user_id = auth.uid()`.
- `DELETE /api/v1/qr/{token}` — Deactivate an owned QR code (`204` / `404`).

### Care Logs (Authenticated — Bearer JWT, RLS-enforced)
- `POST /api/v1/plants/{plant_id}/care-logs` — Record watering, fertilizing, pruning, misting, repotting, or other care (`201`).
- `GET /api/v1/plants/{plant_id}/care-logs` — List care logs for an accessible plant (`200`).
- `PATCH /api/v1/care-logs/{log_id}` — Update own care log (`200` / `404`).
- `DELETE /api/v1/care-logs/{log_id}` — Delete own care log (`204` / `404`).

---

## Phase 3 Endpoints (Implemented — Groups & Memberships)

- `POST /api/v1/groups` — Create a group (`201`; creator auto-enrolled as `admin` by DB trigger).
- `GET /api/v1/groups` — List public groups and private groups the user belongs to (`200`).
- `GET /api/v1/groups/{group_id}` — Retrieve group details (`200` / `404`).
- `PATCH /api/v1/groups/{group_id}` — Update group settings (group `admin` only: `200` / `403`).
- `DELETE /api/v1/groups/{group_id}` — Delete group (group `admin` only: `204` / `403`).
- `POST /api/v1/groups/{group_id}/join` — Join a `public` group as `member` (`201` / `403` for private / `409` if already a member).
- `POST /api/v1/groups/{group_id}/leave` — Leave a group (`200` / `404`).
- `GET /api/v1/groups/{group_id}/members` — List members of an accessible group (`200` / `404`).
- `PATCH /api/v1/groups/{group_id}/members/{user_id}` — Update member role (`admin` / `member`; group `admin` only: `200` / `403`).

---

## Phase 4–6 Endpoints (Implemented)

### Phase 4 — Care Schedules (`/api/v1/schedules`)
- `POST /api/v1/schedules` — Create recurring schedule (`201`; `409` on duplicate `care_type` per plant).
- `GET /api/v1/schedules` — List user's schedules (`200`).
- `GET /api/v1/schedules/upcoming?days=7` — List enabled schedules due within `days` (`200`).
- `GET /api/v1/plants/{plant_id}/schedules` — List schedules for a plant (`200`).
- `GET /api/v1/schedules/{schedule_id}`, `PATCH /api/v1/schedules/{schedule_id}`, `DELETE /api/v1/schedules/{schedule_id}` (`204`).

### Phase 5 — Community Posts, Comments & Likes
- `POST /api/v1/posts`, `GET /api/v1/posts?post_type=&group_id=&q=&sort=&limit=&offset=`, `GET /api/v1/posts/{post_id}`, `PATCH /api/v1/posts/{post_id}`, `DELETE /api/v1/posts/{post_id}` (`204`).
- `POST /api/v1/posts/{post_id}/comments`, `GET /api/v1/posts/{post_id}/comments`, `PATCH /api/v1/comments/{comment_id}`, `DELETE /api/v1/comments/{comment_id}` (`204`).
- `POST /api/v1/posts/{post_id}/like` (`201` / `409` duplicate), `DELETE /api/v1/posts/{post_id}/like` (`204`), `GET /api/v1/posts/{post_id}/likes`.

### Phase 6 — Supabase Storage (`/api/v1/storage`)
- `POST /api/v1/storage/{bucket}/upload` — Upload JPEG/PNG/WebP image into `{auth.uid()}/{uuid}.{ext}` (`avatars` max 5 MiB; `plant-images`, `group-covers`, `community-posts` max 10 MiB).
- `DELETE /api/v1/storage/{bucket}/{file_path}` — Delete own file (`403` if outside `{auth.uid()}/`).
