# PlantCircle — Single Render Docker Service Deployment Guide

This guide documents the **₹0 (Free Tier)** single-service Docker deployment for **PlantCircle** on **Render**, backed by your existing **Supabase** project (PostgreSQL, Auth, and Storage).

> **Important:** Do **not** add a Render PostgreSQL database or Persistent Disk—PostgreSQL and image Storage are hosted by Supabase, and Render Persistent Disks require a paid plan.

---

## 1. Architecture Overview

One Render Free Web Service (`plantcircle`, `runtime: docker`, `plan: free`) runs three internal processes:
- **Nginx** (public Render `$PORT`):
  - `/health` → `http://127.0.0.1:8000/health` (FastAPI health check)
  - `/api/` → `http://127.0.0.1:8000` (FastAPI REST API `/api/v1/*`, up to `12m` upload body)
  - `/` → `http://127.0.0.1:3000` (Next.js frontend)
- **FastAPI / Uvicorn** (`127.0.0.1:8000`, `--workers 1`, loopback-only)
- **Next.js** (`127.0.0.1:3000`, `NODE_OPTIONS=--max-old-space-size=256`, loopback-only)

---

## 2. Repository Deployment Files

- [Dockerfile](../../Dockerfile): Multi-stage build (builds Next.js with `NEXT_PUBLIC_API_URL=/api/v1`, prunes `devDependencies`, installs Python 3.12 + Nginx + Node 20 runtime).
- [nginx.conf.template](../../nginx.conf.template): Reverse proxy routing `/health` and `/api/` to FastAPI and `/` to Next.js, with `client_max_body_size 12m;`.
- [start.sh](../../start.sh): Renders `nginx.conf` with `${PORT}`, boots Uvicorn and Next.js, supervises all 3 PIDs, and handles `SIGTERM`/`SIGINT` graceful shutdown.
- [render.yaml](../../render.yaml): Render Blueprint defining the single `plantcircle` Docker Web Service (`plan: free`, `healthCheckPath: /health`).
- [.dockerignore](../../.dockerignore): Excludes `.git`, `.venv`, `node_modules`, `.next`, `.env*`, and screenshots from build context.

---

## 3. Environment Variables

### Required on Render (`plantcircle` Web Service)
| Variable | Value / Notes |
| --- | --- |
| `APP_NAME` | `PlantCircle API` |
| `APP_ENV` | `production` |
| `DEBUG` | `false` |
| `API_V1_PREFIX` | `/api/v1` |
| `RATE_LIMIT_ENABLED` | `true` |
| `WATERING_COOLDOWN_HOURS` | `12` |
| `FRONTEND_URL` | `https://<your-service>.onrender.com` *(exact Render URL, no trailing slash)* |
| `SUPABASE_URL` | `https://<your-project-ref>.supabase.co` |
| `SUPABASE_ANON_KEY` | `<your-supabase-anon-or-publishable-key>` |
| `NEXT_PUBLIC_API_URL` | `/api/v1` *(same-origin via Nginx)* |
| `NEXT_PUBLIC_SUPABASE_URL` | `https://<your-project-ref>.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | `<your-supabase-publishable-or-anon-key>` |
| `NEXT_PUBLIC_ENABLE_MOCK_FALLBACK` | `false` |

> **Docker Build-Time Note:** Render passes configured environment variables as Docker build arguments (`ARG`). Ensure `NEXT_PUBLIC_API_URL=/api/v1`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, and `NEXT_PUBLIC_ENABLE_MOCK_FALLBACK=false` are set **before** deploying so they are baked into the Next.js bundle.

---

## 4. Render & Supabase Setup Sequence

1. **Create Web Service on Render:**
   - Connect `sahilbeck89-commits/PlantCircle` (`master` branch) using **Blueprint (`render.yaml`)** or manual **Docker** Web Service (`plan: free`, Health Check Path: `/health`).
   - Enter all environment variables listed in Section 3 (leave `FRONTEND_URL` as placeholder until Render assigns your `.onrender.com` URL, then update it and redeploy).
2. **Configure Supabase Authentication:**
   - In Supabase Dashboard → **Authentication → URL Configuration**:
     - **Site URL:** `https://<your-service>.onrender.com`
     - **Redirect URLs:** `https://<your-service>.onrender.com/**`
3. **Verify Supabase Migrations (`001`–`013`):**
   - Apply `supabase/migrations/013_fix_groups_select_rls_for_insert_returning.sql` in Supabase SQL Editor if any direct SQL/PostgREST client uses `INSERT ... RETURNING *` on `groups`.

---

## 5. Free-Tier Limitations & Memory Budget

- **512 MB RAM / 0.1 CPU:** Nginx (~15 MB) + Uvicorn 1 worker + Next.js (`--max-old-space-size=256`) must share 512 MB. This configuration **has not yet been memory-profiled inside a live Docker container locally** (Docker was not installed on the audit workstation). Monitor Render **Metrics → Memory** on first deploy.
- **15-Minute Idle Spin-Down:** Free Web Services sleep after 15 minutes of inactivity (~30–50s cold start).
- **Ephemeral Filesystem:** Container storage is non-persistent; all uploads go directly to Supabase Storage.

---

## 6. Troubleshooting

- **`413 Request Entity Too Large` on image upload:** Confirm `nginx.conf.template` includes `client_max_body_size 12m;`.
- **`502 Bad Gateway` immediately after boot:** FastAPI or Next.js took longer than 15s on cold CPU; check Render logs for `[start.sh]` messages.
- **Frontend shows "Missing Supabase environment variables":** `NEXT_PUBLIC_SUPABASE_URL` or `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` was missing during `docker build` — set them in Render Environment and trigger **Clear build cache & deploy**.
