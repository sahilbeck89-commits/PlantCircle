-- 006_create_care_schedules.sql
-- Recurring plant-care schedules tied to plant ownership

create table if not exists public.care_schedules (
  id uuid primary key default gen_random_uuid(),
  plant_id uuid not null references public.plants(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  care_type text not null,
  frequency_days integer not null,
  next_due_at timestamptz not null,
  reminder_enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint care_schedules_care_type_check check (
    care_type in ('watering', 'fertilizing', 'pruning', 'misting', 'other')
  ),
  constraint care_schedules_frequency_positive check (frequency_days > 0)
);

comment on table public.care_schedules is 'Recurring care reminders for plants.';

