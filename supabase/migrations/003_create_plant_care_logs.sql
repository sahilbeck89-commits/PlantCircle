-- 003_create_plant_care_logs.sql
-- Plant care activity logs (watering, fertilizing, pruning, etc.)

create table if not exists public.plant_care_logs (
  id uuid primary key default gen_random_uuid(),
  plant_id uuid not null references public.plants(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  care_type text not null,
  notes text,
  completed_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  constraint plant_care_logs_care_type_check check (
    care_type in ('watering', 'fertilizing', 'pruning', 'misting', 'repotting', 'other')
  )
);

comment on table public.plant_care_logs is 'Historical care records for plants.';

