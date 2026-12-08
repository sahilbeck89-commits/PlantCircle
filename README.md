# PlantCircle

**Shared plant care, one scan away.**

PlantCircle is a community-based plant-care platform designed for hostels, colleges, classrooms, offices, and shared living spaces. Every plant receives a unique QR code—anyone scanning that QR code can view its public care card, while authenticated community members can record watering, manage care schedules, coordinate in groups, and share plant-care discussions.

---

## 1. Key Features

- **Authentication & Profiles**: Supabase Auth signup/login/logout, JWT-verified sessions, and editable user profiles with avatar uploads.
- **Plant Management (`/plants`, `/dashboard`)**: Create, edit, filter, and delete plants with automatic QR token generation and plant photo uploads.
- **Public QR Scan & Authenticated Watering (`/p/[qr_token]`)**: Publicly readable care cards without login; **authenticated-only** watering with atomic PostgreSQL row locking and configurable cooldown protection.
- **Care Schedules (`/schedules`)**: Recurring watering, fertilizing, pruning, and misting reminders with pause/resume toggles.
- **Groups & Memberships (`/groups`)**: Create public/private groups, discover/join public circles, leave groups, and enforce admin/member roles.
- **Community Feed (`/community`)**: Create discussions, questions, and help posts with image uploads, search, type filters, likes, and comments.

---

## 2. Technology Stack

| Layer | Technology |
| --- | --- |
| **Frontend** | Next.js 16 (App Router), TypeScript, Tailwind CSS v4, Lucide Icons |
| **Backend** | Python 3.12+, FastAPI, Pydantic v2, HTTPX, Uvicorn |
| **Database & Storage** | Supabase PostgreSQL (RLS + `SECURITY DEFINER` RPCs), Supabase Storage |
| **Authentication** | Supabase Auth (JWT verified server-side via `supabase.auth.get_user`) |
| **CI/CD** | GitHub Actions, Vercel (frontend config), Render (backend config) |

---

## 3. Architecture & Folder Structure

```text
PlantCircle/
├── apps/
│   ├── web/                 # Next.js frontend (App Router, Tailwind, Supabase Auth)
│   └── api/                 # FastAPI backend (v1 routers, Pydantic schemas, services)
├── supabase/
│   ├── config.toml
│   ├── migrations/          # Ordered PostgreSQL, RLS, Storage & RPC migrations (001–012)
│   └── seed.sql
├── docs/
│   ├── architecture.md
│   ├── database-schema.md
│   ├── api-documentation.md
│   ├── security.md
│   ├── deployment-guide.md
│   └── maintenance-and-monitoring.md
├── scripts/dev.mjs          # Combined local dev launcher (FastAPI + Next.js)
├── .github/workflows/ci.yml
├── .env.example
└── package.json
```

---

## 4. Database Setup & Supabase Configuration

1. Create a Supabase project and note your **Project URL** (`https://<project-ref>.supabase.co`), **Publishable/Anon key**, and **Service Role key** (backend-only).
2. Apply migrations `001` through `012` sequentially using the Supabase CLI (`supabase link` + `supabase db push`) or the Supabase Dashboard SQL Editor.
3. In **Supabase Dashboard → Authentication → URL Configuration**, add `http://localhost:3000/dashboard` to your Redirect URLs.

---

## 5. Environment Configuration

- **Frontend (`apps/web/.env.local`)** — copy from [apps/web/.env.example](apps/web/.env.example):
  - `NEXT_PUBLIC_API_URL=http://localhost:8000/api/v1`
  - `NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co`
  - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<publishable-key>`
- **Backend (`apps/api/.env`)** — copy from [apps/api/.env.example](apps/api/.env.example):
  - `FRONTEND_URL=http://localhost:3000`
  - `SUPABASE_URL=https://<project-ref>.supabase.co`
  - `SUPABASE_ANON_KEY=<publishable-key>`
  - `SUPABASE_SERVICE_ROLE_KEY=<service-role-key>` (never expose to `apps/web`)
  - `WATERING_COOLDOWN_HOURS=12`
  - `RATE_LIMIT_ENABLED=true`

---

## 6. Installation & Local Development

### Frontend Installation
```powershell
npm --prefix apps/web install
```

### Backend Installation
```powershell
cd apps/api
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```
*(Note: If Windows Application Control blocks `.venv\Scripts\python.exe`, use `uv run --no-project` via the root launcher below.)*

### Run Both Servers Together (Recommended)
```powershell
npm.cmd run dev
```
- Frontend: `http://localhost:3000`
- Backend API: `http://127.0.0.1:8000`
- Swagger UI: `http://127.0.0.1:8000/docs`

---

## 7. Testing Commands

```powershell
# Backend unit & security tests (mocked Supabase)
uv run --no-project --with fastapi --with pydantic-settings --with supabase --with python-multipart --with httpx --with pytest python -m pytest apps\api\tests -v

# Live Supabase integration tests (requires apps/api/.env.test)
$env:RUN_LIVE_SUPABASE_TESTS = "1"
uv run --no-project --with fastapi --with pydantic-settings --with supabase --with python-multipart --with httpx --with pytest python -m pytest apps\api\tests\test_live_supabase_integration.py -v -rs

# Frontend TypeScript, ESLint & Build
npm.cmd run typecheck
npm.cmd --prefix apps/web run lint
npm.cmd --prefix apps/web run build
```

---

## 8. API Documentation & Security Notes

- Full endpoint specs: [docs/api-documentation.md](docs/api-documentation.md)
- Security & RLS design: [docs/security.md](docs/security.md)
- Schema & ER diagram: [docs/database-schema.md](docs/database-schema.md)
- Never expose `SUPABASE_SERVICE_ROLE_KEY` in `apps/web` or commit `.env` / `.env.local` / `.env.test`.

---

## 9. Screenshots

*(Screenshots can be added to `docs/screenshots/` after running the app locally at `http://localhost:3000` for Landing, Dashboard, and `/p/qr_monstera_01`.)*

---

## 10. Known Limitations

- Private-group join requests/approvals are not yet supported by the current `005`/`008` schema (`POST /api/v1/groups/{id}/join` returns `403` for private groups).
- Push/email reminder delivery is not implemented; Care Schedules currently track due dates and reminder preferences in PostgreSQL.
- Live Supabase end-to-end tests require populating `apps/api/.env.test` with an existing confirmed test user's credentials.
