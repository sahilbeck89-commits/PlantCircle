# PlantCircle

A community-based plant-care platform for coordinating plant watering, care schedules, QR-tagged care cards, and shared green spaces across homes, hostels, offices, and botanical clubs.

---

## 1. Project Introduction

**PlantCircle** solves the everyday coordination problem in shared spaces where multiple people care for the same plants—leading to missed waterings, accidental over-watering, and scattered care instructions.

- **Target Users:** Apartment/hostel residents, office teams, campus clubs, and home plant enthusiasts sharing plant care responsibilities.
- **Core Solution:** Each plant gets a unique QR care card (`/p/[qr_token]`). Anyone can scan it to view public care instructions, while authenticated stewards can log watering atomically with built-in cooldown protection, manage care schedules, and collaborate in community feeds.

---

## 2. Features

### Fully Implemented
- **Authentication & Session Management:** Email/password registration (`/signup`), login (`/login`), logout, protected route guards, session persistence, and real-time Supabase JWT verification (`GET /api/v1/auth/me`).
- **Dashboard (`/dashboard`):** Plant overview statistics, status filter tabs (`All plants`, `Overdue`, `Due today`, `On schedule`, `Watered recently`), upcoming tasks, and quick watering.
- **Plant Management (`/plants`):** Full CRUD (list, filter, add, inline edit, delete) with automatic QR token generation.
- **Plant Image & Avatar Uploads:** Authenticated JPEG/PNG/WebP uploads to Supabase Storage (`plant-images`, `avatars`, `community-posts`, `group-covers`) with MIME, size, and `{user_id}/` folder isolation.
- **QR Code Generation & Public Scanning (`/p/[qr_token]`):** Cryptographically random 48-char hex tokens (`secrets.token_hex(24)`) with public read-only care card lookup exposing only approved public fields.
- **Authenticated QR Watering:** Atomic PostgreSQL RPC (`record_authenticated_watering_by_qr_token`) verifying `auth.uid()`, ownership/group membership, `FOR UPDATE` row locking, and configurable watering cooldown (`WATERING_COOLDOWN_HOURS=12`).
- **Care Schedules (`/schedules`):** Create recurring care schedules (`watering`, `fertilizing`, `pruning`, `misting`, `other`), toggle reminder notifications, and delete schedules.
- **Community Feed, Comments & Likes (`/community`):** Create posts with optional images, view feed, like posts, expand/add comments, and delete own posts.
- **User Profiles (`/profile`):** View and update full name, username, location, bio, and avatar image.
- **Responsive Design:** Desktop sidebar, mobile bottom navigation, and verified zero horizontal overflow across `1440×900`, `768×1024`, and `390×844`.

### Partially Implemented (Backend Ready, Frontend UI Incomplete)
- **Group Membership UI:** Backend endpoints for `join`, `leave`, `members`, and admin role updates are complete and tested; `/groups` currently exposes group listing and group creation only.
- **Care History Viewer UI:** Backend CRUD (`GET/POST/PATCH/DELETE /api/v1/plants/{plant_id}/care-logs`) and QR watering log insertion are complete; a dedicated frontend care-logs history drawer is not yet implemented.
- **Community Post Editing & Explicit Unlike UI:** Backend `PATCH /api/v1/posts/{post_id}` and `DELETE /api/v1/posts/{post_id}/like` endpoints exist but are not wired to UI controls.

---

## 3. Technology Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | Next.js `16.5.1` (App Router), React `19.3.1`, TypeScript `5`, Tailwind CSS `4`, `lucide-react`, `@supabase/supabase-js` |
| **Backend** | FastAPI `>=0.115.0`, Python `3.12`, Pydantic `>=2.9.0`, `pydantic-settings`, `uvicorn`, `supabase-py`, `httpx` |
| **Database, Auth & Storage** | Supabase PostgreSQL (13 SQL migrations), Supabase Auth (JWT), Supabase Storage |
| **Tooling & Testing** | `pytest`, Playwright + Google Chrome, ESLint, `tsc`, Node.js unified dev launcher (`scripts/dev.mjs`) |

---

## 4. Application Architecture

```mermaid
flowchart LR
    User["User (Browser / Mobile)"] --> Next["Next.js Frontend (apps/web :3000)"]
    Next -->|"JWT Bearer Token"| FastAPI["FastAPI Backend (apps/api :8000)"]
    Next -->|"Sign In / Sign Up"| SupaAuth["Supabase Auth"]
    FastAPI -->|"Verify JWT (get_user)"| SupaAuth
    FastAPI -->|"RLS-Scoped Queries & RPCs"| SupaDB["Supabase PostgreSQL (RLS)"]
    FastAPI -->|"User-Scoped Uploads"| SupaStorage["Supabase Storage"]
```

---

## 5. Repository Structure

```text
PlantCircle/
├── apps/
│   ├── api/                        # FastAPI backend, Pydantic schemas, services, pytest suite
│   └── web/                        # Next.js App Router frontend, components, lib/data.ts
├── docs/                           # Architecture, API, DB schema, QA reports, and screenshots
│   ├── screenshots/                # 43 Playwright E2E screenshots organized by feature
│   ├── test-results/results.json   # Machine-readable E2E results
│   ├── PROJECT_COMPLETE_AUDIT.md   # Full codebase & verification audit
│   ├── PLANTCIRCLE_TEST_REPORT.md  # E2E & regression test report
│   ├── SCREENSHOT_INDEX.md         # Index of all captured screenshots
│   └── BUG_REPORT.md               # Discovered bugs and resolutions
├── scripts/
│   └── dev.mjs                     # Single-command launcher for FastAPI + Next.js
├── supabase/
│   ├── config.toml                 # Supabase project config
│   ├── seed.sql                    # Sample seed data
│   └── migrations/                 # SQL migrations 001–013
├── package.json                    # Root monorepo scripts (dev, build, lint, typecheck)
├── render.yaml                     # Planned Render backend service blueprint
└── README.md
```

---

## 6. Database Architecture

All 10 application tables enforce PostgreSQL Row Level Security (`supabase/migrations/008_enable_rls.sql`):

| Table | Purpose | Key Relationships |
| --- | --- | --- |
| `public.profiles` | User profile metadata | 1:1 `id -> auth.users(id)` |
| `public.plants` | Tracked plants & watering state | `user_id -> profiles.id`, `group_id -> groups.id` |
| `public.plant_qr_codes` | Active/inactive QR tokens | 1:1 `plant_id -> plants.id`, `owner_id -> profiles.id` |
| `public.plant_care_logs` | Historical watering & care events | `plant_id -> plants.id`, `user_id -> profiles.id` |
| `public.care_schedules` | Recurring reminders per plant | `plant_id -> plants.id`, `user_id -> profiles.id` |
| `public.groups` | Community care spaces | `created_by -> profiles.id` |
| `public.group_members` | Group roles (`admin`, `member`) | Unique `(group_id, user_id)` |
| `public.community_posts` | Global or group-scoped posts | `user_id -> profiles.id`, `group_id -> groups.id` |
| `public.post_comments` | Post replies | `post_id -> community_posts.id`, `user_id -> profiles.id` |
| `public.post_likes` | Per-user post likes | Unique `(post_id, user_id)` |

Additional database details and the full ER diagram are in [docs/database-schema.md](docs/database-schema.md) and [docs/PROJECT_COMPLETE_AUDIT.md](docs/PROJECT_COMPLETE_AUDIT.md).

---

## 7. Installation and Local Setup

### Prerequisites
- Node.js `>=20` and `npm`
- Python `3.12` (or `uv`)
- A Supabase project with migrations `001`–`013` applied

### Setup Steps
1. **Clone the repository:**
   ```bash
   git clone https://github.com/sahilbeck89-commits/PlantCircle.git
   cd PlantCircle
   ```
2. **Install frontend dependencies:**
   ```bash
   npm --prefix apps/web install
   ```
3. **Configure environment files** (copy examples, never commit `.env` or `.env.local`):
   - Backend: copy `apps/api/.env.example` to `apps/api/.env`
   - Frontend: copy `apps/web/.env.example` to `apps/web/.env.local`
4. **Apply database migrations** (`supabase/migrations/001_*.sql` through `013_*.sql`) in your Supabase project.
5. **Start both servers together** from the repository root:
   ```bash
   npm run dev
   ```
   - Frontend: `http://localhost:3000`
   - Backend: `http://127.0.0.1:8000`

*Manual server commands (if running separately):*
```powershell
# Backend (from repo root)
$env:PYTHONPATH = "apps\api"
uv run --no-project --with fastapi --with uvicorn --with pydantic-settings --with supabase --with python-multipart --with httpx python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --env-file apps\api\.env

# Frontend (from apps/web; includes Windows SWC WASM fallback)
$env:NEXT_TEST_WASM_DIR = (Resolve-Path "node_modules\@next\swc-wasm-nodejs").Path
npx.cmd next dev --webpack -p 3000
```

---

## 8. Environment Variables

### Backend (`apps/api/.env`)
| Variable | Description | Example |
| --- | --- | --- |
| `APP_NAME` | API display name | `PlantCircle API` |
| `APP_ENV` | Runtime environment | `development` |
| `DEBUG` | Enable debug mode (`false` in prod) | `true` |
| `API_V1_PREFIX` | REST API base prefix | `/api/v1` |
| `FRONTEND_URL` | Allowed CORS origin(s) | `http://localhost:3000` |
| `SUPABASE_URL` | Supabase project base URL | `https://your-project.supabase.co` |
| `SUPABASE_ANON_KEY` | Supabase public/anon key | `your-supabase-anon-key` |
| `SUPABASE_SERVICE_ROLE_KEY` | Admin key (never sent to frontend) | `your-service-role-key` |
| `WATERING_COOLDOWN_HOURS` | Cooldown window between waterings | `12` |
| `RATE_LIMIT_ENABLED` | Enable API rate limiting | `true` |

### Frontend (`apps/web/.env.local`)
| Variable | Description | Example |
| --- | --- | --- |
| `NEXT_PUBLIC_API_URL` | FastAPI base URL | `http://localhost:8000/api/v1` |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project base URL | `https://your-project.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase public/publishable key | `your-supabase-publishable-key` |
| `NEXT_PUBLIC_ENABLE_MOCK_FALLBACK` | Keep `false` for live API mode | `false` |

---

## 9. API Documentation

All REST endpoints are mounted under `/api/v1` (plus root `GET /health`). Protected endpoints require `Authorization: Bearer <supabase_access_token>`.

- **Local Swagger UI:** `http://127.0.0.1:8000/docs`
- **Local ReDoc:** `http://127.0.0.1:8000/redoc`
- **Reference Docs:** [docs/api-documentation.md](docs/api-documentation.md)

---

## 10. Testing

| Check | Command | Notes |
| --- | --- | --- |
| **Backend Unit & API Suite** | `uv run --no-project --with fastapi --with pydantic-settings --with supabase --with python-multipart --with httpx --with pytest python -m pytest apps/api/tests -v` | `21 passed, 4 skipped` by default |
| **Live Supabase Integration** | Set `RUN_LIVE_SUPABASE_TESTS=1` and dedicated QA credentials in `apps/api/.env.test` | `25 passed` when live QA credentials are supplied; never commit `.env.test` |
| **Frontend Typecheck** | `npm run typecheck` | Runs `tsc --noEmit` (`0` errors) |
| **Frontend Lint** | `npm --prefix apps/web run lint` | Runs ESLint (`0` errors, `6` `<img>` warnings) |
| **Production Build** | `npx next build --webpack` (inside `apps/web` with `NEXT_TEST_WASM_DIR`) | Verified all 12 routes build cleanly |
| **Playwright E2E Suite** | Executed via Playwright + Chrome against running local servers | `21/21` passed; see [docs/PLANTCIRCLE_TEST_REPORT.md](docs/PLANTCIRCLE_TEST_REPORT.md) |

---

## 11. Security

- **Supabase JWT Auth:** Backend validates Bearer tokens via `supabase.auth.get_user(token)`—never trusting unverified JWT claims or frontend-supplied user IDs (`ConfigDict(extra="forbid")`).
- **PostgreSQL RLS:** Enabled on all 10 tables; all `SECURITY DEFINER` functions pin `set search_path = public`.
- **Storage Isolation:** Buckets (`avatars`, `plant-images`, `group-covers`, `community-posts`) enforce MIME type checks, size caps (5–10 MiB), and `{auth.uid()}/` folder ownership.
- **QR Security:** Public scans expose only approved public fields; watering requires authentication, ownership/membership, row locking, and cooldown enforcement.
- **Secrets Hygiene:** `.gitignore` excludes all `.env`, `.env.local`, and `.env.test` files; no service-role keys exist in frontend code. See [docs/security.md](docs/security.md).

---

## 12. Screenshots

Full gallery: [docs/SCREENSHOT_INDEX.md](docs/SCREENSHOT_INDEX.md)

| Dashboard (Desktop) | QR Care Card | Community Feed | Mobile Dashboard |
| --- | --- | --- | --- |
| ![Dashboard](docs/screenshots/02-dashboard/dashboard-desktop.png) | ![QR Care Card](docs/screenshots/03-plant-management/plant-qr-care-card.png) | ![Community Feed](docs/screenshots/05-community/community-feed.png) | ![Mobile Dashboard](docs/screenshots/09-responsive/mobile-dashboard.png) |

---

## 13. Deployment Architecture *(Planned)*

Deployment has not yet been executed; the target production architecture is:
- **Frontend:** Vercel (`apps/web/vercel.json`)
- **Backend:** Render (`render.yaml`, `APP_ENV=production`, `DEBUG=false`, explicit `FRONTEND_URL`)
- **Database, Auth & Storage:** Supabase Cloud

See [docs/deployment-guide.md](docs/deployment-guide.md) for deployment steps.

---

## 14. Future Improvements

- Add frontend UI controls for joining/leaving groups and managing group members (`/groups`).
- Add a plant care-history timeline viewer UI backed by `/api/v1/plants/{plant_id}/care-logs`.
- Add post-editing and explicit unlike UI controls in `/community`.
- Replace in-memory per-process rate limiting with shared storage if scaling backend workers horizontally.
