# Stage 1: Build Next.js production bundle
FROM node:22-slim AS web-builder
WORKDIR /app/apps/web

COPY apps/web/package*.json ./
RUN npm ci --include=dev

COPY apps/web/ ./

ARG NEXT_PUBLIC_API_URL=/api/v1
ARG NEXT_PUBLIC_SUPABASE_URL=""
ARG NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=""
ARG NEXT_PUBLIC_ENABLE_MOCK_FALLBACK=false

ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL \
    NEXT_PUBLIC_SUPABASE_URL=$NEXT_PUBLIC_SUPABASE_URL \
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=$NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY \
    NEXT_PUBLIC_ENABLE_MOCK_FALLBACK=$NEXT_PUBLIC_ENABLE_MOCK_FALLBACK

RUN npm run build

# Stage 2: Production-only Node dependencies (excludes devDependencies)
FROM node:22-slim AS web-prod-deps
WORKDIR /app/apps/web
COPY apps/web/package*.json ./
RUN npm ci --omit=dev

# Stage 3: Final single-container runtime (Nginx + FastAPI + Next.js)
FROM python:3.12-slim

RUN apt-get update && apt-get install -y --no-install-recommends \
      nginx \
      gettext-base \
      libstdc++6 \
      libatomic1 \
    && rm -rf /var/lib/apt/lists/*

# Copy Node.js 22 runtime binary from official image
COPY --from=node:22-slim /usr/local/bin/node /usr/local/bin/node

WORKDIR /app

# Install FastAPI backend dependencies
COPY apps/api/requirements.txt /app/apps/api/requirements.txt
RUN pip install --no-cache-dir -r /app/apps/api/requirements.txt

# Copy FastAPI application
COPY apps/api/ /app/apps/api/

# Copy built Next.js application & production-only dependencies
COPY --from=web-builder /app/apps/web/.next /app/apps/web/.next
COPY --from=web-builder /app/apps/web/public /app/apps/web/public
COPY --from=web-builder /app/apps/web/package.json /app/apps/web/package.json
COPY --from=web-prod-deps /app/apps/web/node_modules /app/apps/web/node_modules

# Copy Nginx reverse-proxy template and process supervisor script
COPY nginx.conf.template /etc/nginx/nginx.conf.template
COPY start.sh /app/start.sh
RUN sed -i 's/\r$//' /app/start.sh && chmod +x /app/start.sh

ENV NODE_ENV=production \
    PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

CMD ["/app/start.sh"]

