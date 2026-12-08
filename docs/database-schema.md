# PlantCircle Database Schema & Supabase Foundation

## 1. Overview

PlantCircle uses **Supabase PostgreSQL** with **Supabase Auth** and **Supabase Storage**. All application tables use UUID primary keys, strict foreign key constraints, `updated_at` triggers, and **Row Level Security (RLS)** enabled by default.

Migrations are organized sequentially in `supabase/migrations/`:

| File | Purpose |
| --- | --- |
| `001_create_profiles.sql` | `pgcrypto` extension and `profiles` table (`auth.users` 1:1) |
| `002_create_plants.sql` | `plants` table |
| `003_create_plant_care_logs.sql` | `plant_care_logs` table |
| `004_create_qr_system.sql` | `plant_qr_codes` table and `get_public_plant_by_qr_token()` RPC |
| `005_create_groups.sql` | `groups` and `group_members` tables |
| `006_create_care_schedules.sql` | `care_schedules` table |
| `007_create_community.sql` | `community_posts`, `post_comments`, and `post_likes` tables |
| `008_enable_rls.sql` | Non-recursive helper functions, RLS activation, and policies |
| `009_create_indexes_and_triggers.sql` | Indexes, `updated_at` triggers, signup trigger, group creator admin trigger |
| `010_create_storage_buckets.sql` | Storage buckets and per-user folder policies |
| `011_align_plants_with_frontend.sql` | Adds `group_id`, `location_detail`, `watering_interval_days`, `last_watered_by` to `plants` and updates `/p/[qr_token]` RPC (prepared, not yet applied) |

---

## 2. Entity-Relationship Diagram

```mermaid
erDiagram
    AUTH_USERS ||--|| PROFILES : "1:1"
    PROFILES ||--o{ PLANTS : "owns"
    PLANTS ||--o{ PLANT_CARE_LOGS : "has"
    PROFILES ||--o{ PLANT_CARE_LOGS : "logs"
    PLANTS ||--|| PLANT_QR_CODES : "1:1"
    PROFILES ||--o{ PLANT_QR_CODES : "owns"
    PLANTS ||--o{ CARE_SCHEDULES : "schedules"
    PROFILES ||--o{ CARE_SCHEDULES : "owns"
    PROFILES ||--o{ GROUPS : "creates"
    GROUPS ||--o{ GROUP_MEMBERS : "has"
    PROFILES ||--o{ GROUP_MEMBERS : "joins"
    PROFILES ||--o{ COMMUNITY_POSTS : "authors"
    GROUPS ||--o{ COMMUNITY_POSTS : "hosts"
    COMMUNITY_POSTS ||--o{ POST_COMMENTS : "has"
    PROFILES ||--o{ POST_COMMENTS : "writes"
    COMMUNITY_POSTS ||--o{ POST_LIKES : "receives"
    PROFILES ||--o{ POST_LIKES : "gives"
```

---

## 3. Table Descriptions

### `profiles`
Stores community profile information for each authenticated user (`id` references `auth.users(id)` with `ON DELETE CASCADE`).
- `id` (`uuid`, PK) — Matches `auth.users.id`
- `username` (`text`, unique, 3–32 chars)
- `full_name` (`text`, not null)
- `avatar_url`, `bio`, `location` (`text`)
- `created_at`, `updated_at` (`timestamptz`)

### `plants`
Stores plants managed by users.
- `id` (`uuid`, PK)
- `user_id` (`uuid`, FK → `profiles.id` `ON DELETE CASCADE`)
- `plant_name` (`text`, not null)
- `species`, `scientific_name`, `description`, `image_url` (`text`)
- `sunlight_requirement`, `watering_frequency` (`text`)
- `last_watered_at`, `next_watering_at` (`timestamptz`)
- `created_at`, `updated_at` (`timestamptz`)

### `plant_care_logs`
Records watering, fertilizing, pruning, misting, repotting, and other care events.
- `id` (`uuid`, PK)
- `plant_id` (`uuid`, FK → `plants.id` `ON DELETE CASCADE`)
- `user_id` (`uuid`, FK → `profiles.id` `ON DELETE CASCADE`)
- `care_type` (`text`, check in `'watering' | 'fertilizing' | 'pruning' | 'misting' | 'repotting' | 'other'`)
- `notes` (`text`)
- `completed_at`, `created_at` (`timestamptz`)

### `plant_qr_codes`
Maps each plant 1:1 to a unique, unpredictable QR token (`encode(extensions.gen_random_bytes(24), 'hex')`).
- `id` (`uuid`, PK)
- `plant_id` (`uuid`, unique FK → `plants.id` `ON DELETE CASCADE`)
- `owner_id` (`uuid`, FK → `profiles.id` `ON DELETE CASCADE`)
- `qr_token` (`text`, unique, not null)
- `is_active` (`boolean`, default `true`)
- `created_at`, `updated_at` (`timestamptz`)

### `groups` & `group_members`
Community spaces (`visibility` in `'public' | 'private'`) and memberships (`role` in `'admin' | 'member'`).
- `group_members` enforces `UNIQUE (group_id, user_id)` to prevent duplicate memberships.
- Creating a group triggers `add_group_creator_as_admin()`, automatically inserting the creator into `group_members` with `role = 'admin'`.

### `care_schedules`
Recurring reminders tied to plant ownership.
- `id` (`uuid`, PK)
- `plant_id` (`uuid`, FK → `plants.id` `ON DELETE CASCADE`)
- `user_id` (`uuid`, FK → `profiles.id` `ON DELETE CASCADE`)
- `care_type` (`text`, check in `'watering' | 'fertilizing' | 'pruning' | 'misting' | 'other'`)
- `frequency_days` (`integer`, check `> 0`)
- `next_due_at` (`timestamptz`, not null)
- `reminder_enabled` (`boolean`, default `true`)

### `community_posts`, `post_comments`, `post_likes`
Community discussions, questions, and help requests.
- `community_posts.group_id` is nullable (global community feed when `NULL`, or scoped to a group).
- `community_posts.post_type` is constrained to `'discussion' | 'question' | 'help'`.
- `post_likes` enforces `UNIQUE (post_id, user_id)` to prevent duplicate likes.

---

## 4. Row Level Security (RLS) Summary

RLS is enabled on all 10 tables in `008_enable_rls.sql`. Helper functions (`is_group_member`, `is_group_admin`, `can_access_group`, `can_access_post`) use `SECURITY DEFINER` with `SET search_path = public` to avoid recursive policy evaluation.

| Table | Access Rules |
| --- | --- |
| `profiles` | Authenticated users can read profiles; users can insert/update only their own (`auth.uid() = id`). |
| `plants` | Owners only (`auth.uid() = user_id`) for select, insert, update, delete. |
| `plant_care_logs` | Owners only, validating both `auth.uid() = user_id` and `plants.user_id = auth.uid()`. |
| `plant_qr_codes` | Owners only for CRUD. Anonymous/public QR scans call `get_public_plant_by_qr_token(p_qr_token)` which returns only approved plant fields when `is_active = true` and never exposes `user_id` or `owner_id`. Anonymous users cannot modify watering records. |
| `groups` | Public groups visible to authenticated users; private groups visible only to members/admins/creator; only group admins can update/delete. |
| `group_members` | Users can join public groups only with `role = 'member'` (cannot self-promote to `'admin'`). Only group admins can update roles or approve private members. Users can leave (`auth.uid() = user_id`), and admins can remove members. |
| `care_schedules` | Plant owners only (`auth.uid() = user_id` and `plants.user_id = auth.uid()`). |
| `community_posts` | Global posts or posts in accessible groups are readable; authors manage only their own posts. |
| `post_comments` | Readable/insertable if the user can access the parent post; authors update/delete only their own comments. |
| `post_likes` | Readable/insertable if the user can access the parent post; users remove only their own likes. |

---

## 5. Supabase Storage Configuration

`010_create_storage_buckets.sql` provisions four buckets:
- `avatars` (5 MiB limit)
- `plant-images` (10 MiB limit)
- `group-covers` (10 MiB limit)
- `community-posts` (10 MiB limit)

All buckets enforce `{auth.uid()}/{filename}` folder isolation on `INSERT`, `UPDATE`, and `DELETE` via `(storage.foldername(name))[1] = auth.uid()::text`, preventing users from overwriting or deleting another user's files.

---

## 6. Migration & Verification Instructions

### Local Development (Supabase CLI)

```bash
# Link or start local Supabase
supabase start

# Apply all migrations and load supabase/seed.sql
supabase db reset
```

### Remote Supabase Project

```bash
supabase link --project-ref <your-project-ref>
supabase db push
```

*(Alternatively, run `001` through `010` in order inside the Supabase Dashboard SQL Editor.)*

### Manual Dashboard Configuration Required

1. **Authentication Providers & Redirect URLs**: In Supabase Dashboard → **Authentication → URL Configuration**, set Site URL and add `http://localhost:3000/dashboard` (and your production URL) to Redirect URLs.
2. **Environment Keys**: Copy `.env.example` to `apps/web/.env.local` (only `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`) and `apps/api/.env` (backend-only `SUPABASE_SERVICE_ROLE_KEY`).
3. **Public QR Watering Endpoint (Next Phase)**: Anonymous QR watering mutations will be handled by a dedicated FastAPI endpoint using server-side validation and cooldown checks, never via direct anonymous table writes.
