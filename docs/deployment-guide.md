# PlantCircle Deployment Guide

## 1. Prerequisites
- **Supabase Project** (PostgreSQL + Auth + Storage)
- **Python 3.12+** for `apps/api`
- **Node.js 20+** for `apps/web`

## 2. Database Migrations (Manual Step)
Apply `supabase/migrations/001` through `012` in order:

```bash
supabase login
supabase link --project-ref <your-project-ref>
supabase db push
```

*(Or run `001`–`012` sequentially in the Supabase Dashboard SQL Editor.)*

## 3. Environment Configuration
- **Frontend (`apps/web/.env.local`)**:
  - `NEXT_PUBLIC_API_URL=http://localhost:8000/api/v1` (or production API URL)
  - `NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co`
  - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<publishable-key>`
- **Backend (`apps/api/.env`)**:
  - `FRONTEND_URL=http://localhost:3000` (or production web URL)
  - `SUPABASE_URL=https://<project-ref>.supabase.co`
  - `SUPABASE_ANON_KEY=<publishable-or-anon-key>`
  - `SUPABASE_SERVICE_ROLE_KEY=<service-role-key>` (backend-only)
  - `WATERING_COOLDOWN_HOURS=12`

## 4. Running Locally (Windows PowerShell)

### Backend (`apps/api`)
```powershell
cd apps/api
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

### Frontend (`apps/web`)
```powershell
cd apps/web
npm install
npm run dev
```

