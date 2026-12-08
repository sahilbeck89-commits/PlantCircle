-- 002_create_plants.sql
-- Plant management module (owned by profiles)

create table if not exists public.plants (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  plant_name text not null,
  species text,
  scientific_name text,
  description text,
  image_url text,
  sunlight_requirement text,
  watering_frequency text,
  last_watered_at timestamptz,
  next_watering_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.plants is 'Plants managed by PlantCircle users.';

