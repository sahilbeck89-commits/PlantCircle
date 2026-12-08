# PlantCircle API (`apps/api`)

FastAPI backend for **PlantCircle**, integrated with Supabase Auth and Supabase PostgreSQL (with Row Level Security preserved on all user-scoped requests).

> **Current Stage:** **Phase 1 — Backend Foundation & Authentication** is implemented. Phases 2–6 will be added incrementally after Phase 1 review.

---

## Architecture & Folder Structure

```text
apps/api/
├── app/
│   ├── main.py                  # FastAPI app, CORS, /health, OpenAPI (/docs)
│   ├── core/
│   │   ├── config.py            # Environment settings (Pydantic Settings)
│   │   ├── security.py          # Supabase Auth JWT verification
│   │   ├── dependencies.py      # get_current_user, get_optional_user, get_user_supabase_client
│   │   ├── exceptions.py        # Centralized HTTP & validation error handling
│   │   └── logging.py           # Structured logging (never logs tokens/secrets)
│   ├── api/
│   │   └── v1/
│   │       ├── router.py        # /api/v1 router
│   │       └── endpoints/
│   │           ├── auth.py      # /api/v1/auth/health, /api/v1/auth/me
│   │           └── profiles.py  # /api/v1/profiles/me
│   ├── schemas/                 # Pydantic v2 request/response schemas
│   ├── services/                # Business logic
│   └── db/
│       └── supabase.py          # Public & user-scoped Supabase clients
├── tests/
├── requirements.txt
├── .env.example
└── README.md
```

---

## Windows PowerShell Setup

```powershell
cd apps/api
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
copy .env.example .env
uvicorn app.main:app --reload
```

*(If `uv` is used on Windows: `uv run --no-project --with-requirements requirements.txt uvicorn app.main:app --reload`.)*

---

## Environment Variables

Configure `apps/api/.env` (never commit `.env`):
- `APP_NAME`, `APP_ENV`, `DEBUG`, `API_V1_PREFIX`
- `FRONTEND_URL` (CORS origin, e.g., `http://localhost:3000`)
- `SUPABASE_URL` (base project URL, e.g., `https://<ref>.supabase.co`)
- `SUPABASE_ANON_KEY` (publishable/anon key used for token verification and user-scoped RLS clients)
- `SUPABASE_SERVICE_ROLE_KEY` (backend-only; not required for normal user-scoped operations)

---

## Phase 1 Endpoints

- `GET /health` — Service health & Supabase configuration status
- `GET /api/v1/auth/health` — Auth configuration status
- `GET /api/v1/auth/me` — Verify Bearer JWT & return `{ id, email }`
- `GET /api/v1/profiles/me` — Fetch authenticated user's profile (RLS-enforced)
- `PATCH /api/v1/profiles/me` — Update authenticated user's profile (RLS-enforced)

Swagger UI: `http://localhost:8000/docs`

---

## Authentication Flow & Supabase Integration

1. The Next.js frontend signs users in via Supabase Auth and obtains an access token (JWT).
2. Requests to FastAPI include `Authorization: Bearer <access_token>`.
3. `get_current_user` verifies the token via `supabase.auth.get_user(token)` (never trusting unverified decoded JWTs).
4. `get_user_supabase_client` attaches the verified JWT to PostgREST so PostgreSQL RLS policies execute as `auth.uid()`.

---

## Testing

```powershell
pytest apps/api/tests -v
```

*(Or with `uv`: `uv run --no-project --with-requirements requirements.txt python -m pytest apps/api/tests -v`.)*
