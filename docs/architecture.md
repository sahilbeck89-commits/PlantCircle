# PlantCircle Architecture

## Overview

PlantCircle is a community-based plant-care platform built as a monorepo with a clear separation between the Next.js frontend and the planned Python FastAPI backend.

## Technology Stack

| Layer | Technology | Purpose |
| --- | --- | --- |
| Frontend | Next.js (App Router), TypeScript, Tailwind CSS | Public landing, auth UI, dashboard, mobile QR care cards |
| Backend (Planned) | Python FastAPI | REST API, watering concurrency checks, QR slug resolution |
| Database (Planned) | Supabase PostgreSQL | Persistent storage for users, groups, plants, care logs |
| Auth (Planned) | Supabase Auth | JWT-based authentication for community stewards |

## Frontend Data-Access Boundary

All frontend data fetching and mutations in `apps/web` are isolated inside `apps/web/lib/data.ts`. Currently, these functions read and mutate in-memory state initialized from `apps/web/lib/mock-data.ts`.

When integrating `apps/api`:
1. UI components in `apps/web/components/` and pages in `apps/web/app/` remain unchanged.
2. Functions in `apps/web/lib/data.ts` are updated to call FastAPI endpoints via `NEXT_PUBLIC_API_URL`.
3. Public QR care cards (`/p/[slug]`) continue to work without authentication, while authenticated dashboard actions pass Supabase Auth JWTs.

