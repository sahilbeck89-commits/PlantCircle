#!/bin/sh
set -e

export PORT="${PORT:-10000}"
envsubst '${PORT}' < /etc/nginx/nginx.conf.template > /etc/nginx/nginx.conf

# Start FastAPI backend on internal loopback port 8000 (1 worker for 512 MB RAM budget)
uvicorn app.main:app --app-dir /app/apps/api --host 127.0.0.1 --port 8000 --workers 1 &
API_PID=$!

# Start Next.js frontend from /app/apps/web on internal loopback port 3000 with capped V8 heap
(
  cd /app/apps/web
  exec env NODE_OPTIONS="${NODE_OPTIONS:---max-old-space-size=256}" \
    /usr/local/bin/node /app/apps/web/node_modules/next/dist/bin/next start -p 3000 -H 127.0.0.1
) &
WEB_PID=$!

# Wait briefly for internal services before opening Nginx on public $PORT
i=0
while [ "$i" -lt 15 ]; do
  if ! kill -0 "$API_PID" 2>/dev/null || ! kill -0 "$WEB_PID" 2>/dev/null; then
    echo "[start.sh] Internal service exited during startup." >&2
    kill -TERM "$API_PID" "$WEB_PID" 2>/dev/null || true
    wait
    exit 1
  fi
  i=$((i + 1))
  sleep 1
done

nginx -g "daemon off;" &
NGINX_PID=$!

shutdown() {
  echo "[start.sh] Shutting down services gracefully..."
  kill -TERM "$NGINX_PID" "$WEB_PID" "$API_PID" 2>/dev/null || true
  wait
  exit 0
}
trap shutdown TERM INT

# Exit container if any supervised process dies so Render triggers a clean restart
while kill -0 "$API_PID" 2>/dev/null && kill -0 "$WEB_PID" 2>/dev/null && kill -0 "$NGINX_PID" 2>/dev/null; do
  sleep 2
done

echo "[start.sh] A supervised process exited unexpectedly; stopping container." >&2
shutdown

