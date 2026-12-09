# PlantCircle — Single Render Docker Service Feasibility Audit

**Audit Date:** 2026-12-09  
**Target Architecture:** One Render Free Docker Web Service (`Nginx` + `Next.js :3000` + `FastAPI :8000`) + External Supabase (PostgreSQL, Auth, Storage)  
**Final Recommendation:** **READY WITH MODIFICATIONS** *(technically feasible and ₹0, though two separate Render Free Web Services remain simpler and safer for RAM headroom)*

---

## 1. Feasibility Verification (10-Point Audit)

1. **Next.js Support (`apps/web`):** **Compatible.** `apps/web/app/` defines zero `/api/*` Next.js Route Handlers, so there are no route collisions with FastAPI's `/api/v1/*` endpoints. `apps/web/next.config.ts` uses `images: { unoptimized: true }`, avoiding Next.js runtime image-optimization memory overhead.
2. **FastAPI Coexistence (`apps/api`):** **Compatible.** Uvicorn (`--host 127.0.0.1 --port 8000 --workers 1`) can run alongside Next.js inside the same container and connect externally to Supabase over HTTPS.
3. **Nginx Routing (`/api/*` vs `/`):** **Compatible (with config).** Nginx can proxy `/api/` and `/health` to `http://127.0.0.1:8000` and all other paths (`/`) to `http://127.0.0.1:3000`. Must set `client_max_body_size 12m;` in Nginx so `10 MiB` image uploads (`storage_service.py`) are not blocked by Nginx's `1m` default.
4. **Same-Origin Frontend API Calls (`/api/v1`):** **Supported out of the box.** `apps/web/lib/api-client.ts` reads `process.env.NEXT_PUBLIC_API_URL`. Building Next.js with `NEXT_PUBLIC_API_URL=/api/v1` sends same-origin requests, eliminating cross-origin CORS preflights.
5. **Authentication & Supabase Integration:** **Fully functional.** Supabase Auth runs client-to-Supabase (`supabase-js`) and server-to-Supabase (`verify_supabase_token` via `get_user`). Same-origin `/api/v1` simplifies Supabase Auth **Site URL** and **Redirect URLs** to a single Render domain.
6. **Render Free-Tier Resources (512 MB RAM / 0.1 CPU):** **Tight but workable.** Combined RSS of Nginx (~15 MB) + Uvicorn 1 worker (~130 MB) + Next.js (`NODE_OPTIONS="--max-old-space-size=256"`, ~180 MB) totals ~325 MB idle, leaving ~185 MB headroom under 512 MB. Large concurrent uploads or SSR bursts carry moderate OOM risk compared to 2 × 512 MB services.
7. **Process Management & Graceful Shutdown:** **Requires wrapper script.** Because Docker runs one PID 1, a `start.sh` supervisor/trap script (or `supervisord`) is required to listen on Render's dynamic `$PORT`, exit the container if either Uvicorn or Next.js crashes (so Render restarts it), and forward `SIGTERM` cleanly to all child processes.
8. **Exact Required Docker, Nginx & Startup Configuration:** Provided in Section 2 below.
9. **Reliability & Maintenance Risks:** Single-point failure (an OOM in Next.js or Python restarts both tiers), tighter 512 MB memory budget, slower Docker builds on free-tier CPU, and custom `Dockerfile`/`nginx.conf`/`start.sh` maintenance.
10. **Impact on Existing `render.yaml`:** The existing `render.yaml` targets a native Python backend (`rootDir: apps/api`) and would need to be replaced with `runtime: docker` + `plan: free` if adopting the single-service approach.

---

## 2. Reference Configuration (Required Modifications)

*(Not created in the repository during this read-only audit; add these files only if you choose the single-service Docker architecture.)*

### A. `nginx.conf.template`
```nginx
worker_processes 1;

events {
    worker_connections 512;
}

http {
    include       /etc/nginx/mime.types;
    default_type  application/octet-stream;
    sendfile      on;
    client_max_body_size 12m;

    server {
        listen ${PORT};
        server_name _;

        location = /health {
            proxy_pass http://127.0.0.1:8000/health;
            proxy_set_header Host $host;
            proxy_set_header X-Real-IP $remote_addr;
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto $scheme;
        }

        location /api/ {
            proxy_pass http://127.0.0.1:8000;
            proxy_set_header Host $host;
            proxy_set_header X-Real-IP $remote_addr;
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto $scheme;
        }

        location / {
            proxy_pass http://127.0.0.1:3000;
            proxy_http_version 1.1;
            proxy_set_header Upgrade $http_upgrade;
            proxy_set_header Connection "upgrade";
            proxy_set_header Host $host;
            proxy_set_header X-Real-IP $remote_addr;
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto $scheme;
        }
    }
}
```

### B. `start.sh`
```sh
#!/bin/sh
set -e

export PORT="${PORT:-10000}"
envsubst '${PORT}' < /etc/nginx/nginx.conf.template > /etc/nginx/nginx.conf

uvicorn app.main:app --app-dir /app/apps/api --host 127.0.0.1 --port 8000 --workers 1 &
API_PID=$!

NODE_OPTIONS="--max-old-space-size=256" npm --prefix /app/apps/web run start -- -p 3000 -H 127.0.0.1 &
WEB_PID=$!

nginx -g "daemon off;" &
NGINX_PID=$!

shutdown() {
  kill -TERM "$NGINX_PID" "$WEB_PID" "$API_PID" 2>/dev/null || true
  wait
  exit 0
}
trap shutdown TERM INT

while kill -0 "$API_PID" 2>/dev/null && kill -0 "$WEB_PID" 2>/dev/null && kill -0 "$NGINX_PID" 2>/dev/null; do
  sleep 2
done

shutdown
```

### C. `Dockerfile` (Multi-Stage)
```dockerfile
FROM node:20-slim AS web-builder
WORKDIR /app/apps/web
COPY apps/web/package*.json ./
RUN npm ci --include=dev
COPY apps/web/ ./
ARG NEXT_PUBLIC_API_URL=/api/v1
ARG NEXT_PUBLIC_SUPABASE_URL
ARG NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
ARG NEXT_PUBLIC_ENABLE_MOCK_FALLBACK=false
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL \
    NEXT_PUBLIC_SUPABASE_URL=$NEXT_PUBLIC_SUPABASE_URL \
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=$NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY \
    NEXT_PUBLIC_ENABLE_MOCK_FALLBACK=$NEXT_PUBLIC_ENABLE_MOCK_FALLBACK
RUN npm run build

FROM python:3.12-slim
RUN apt-get update && apt-get install -y --no-install-recommends nginx gettext-base nodejs npm \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /app

COPY apps/api/requirements.txt /app/apps/api/requirements.txt
RUN pip install --no-cache-dir -r /app/apps/api/requirements.txt
COPY apps/api/ /app/apps/api/

COPY --from=web-builder /app/apps/web/.next /app/apps/web/.next
COPY --from=web-builder /app/apps/web/public /app/apps/web/public
COPY --from=web-builder /app/apps/web/package.json /app/apps/web/package.json
COPY --from=web-builder /app/apps/web/node_modules /app/apps/web/node_modules

COPY nginx.conf.template /etc/nginx/nginx.conf.template
COPY start.sh /app/start.sh
RUN chmod +x /app/start.sh

CMD ["/app/start.sh"]
```

---

## 3. Comparison: Single Docker Service vs. Two Free Services

| Criterion | Single Render Docker Service | Two Render Free Web Services |
| --- | --- | --- |
| **Monthly Cost** | ₹0 (1 Free Web Service) | ₹0 (2 Free Web Services) |
| **Available RAM** | 512 MB shared across Nginx + Next.js + FastAPI | 512 MB for Next.js + 512 MB for FastAPI (1024 MB total) |
| **Cold Starts** | Single cold start wakes both frontend & backend | Two independent 15-min idle timers |
| **CORS Complexity** | None (same-origin `/api/v1`) | Requires matching `FRONTEND_URL` & `NEXT_PUBLIC_API_URL` |
| **Setup & Maintenance** | Requires `Dockerfile`, `nginx.conf`, `start.sh`, build args | Native Render Python + Node buildpacks (zero Dockerfiles) |
| **Failure Isolation** | Shared OOM / crash domain | Independent restarts & logs |

**Conclusion:** Both options cost **₹0**. Choose the **Single Render Docker Service** if you strongly prefer a single URL, unified cold-start wakeups, and zero CORS configuration; choose **Two Render Free Services** if you prioritize double the RAM headroom and simpler native Render builds.

