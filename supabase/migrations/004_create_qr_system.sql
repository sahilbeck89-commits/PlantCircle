-- 004_create_qr_system.sql
-- QR codes (1:1 with plants) and secure public QR lookup function

create table if not exists public.plant_qr_codes (
  id uuid primary key default gen_random_uuid(),
  plant_id uuid not null unique references public.plants(id) on delete cascade,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  qr_token text not null unique default encode(extensions.gen_random_bytes(24), 'hex'),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.plant_qr_codes is 'Unique unpredictable QR tokens mapped 1:1 to plants.';

-- Secure public QR lookup exposing only explicitly approved plant fields.
-- Never exposes owner_id, user_id, email, or private profile data.
create or replace function public.get_public_plant_by_qr_token(p_qr_token text)
returns table (
  plant_id uuid,
  plant_name text,
  species text,
  scientific_name text,
  description text,
  image_url text,
  sunlight_requirement text,
  watering_frequency text,
  last_watered_at timestamptz,
  next_watering_at timestamptz
)
language sql
stable
security definer
set search_path = public
as $$
  select
    p.id as plant_id,
    p.plant_name,
    p.species,
    p.scientific_name,
    p.description,
    p.image_url,
    p.sunlight_requirement,
    p.watering_frequency,
    p.last_watered_at,
    p.next_watering_at
  from public.plant_qr_codes q
  inner join public.plants p on p.id = q.plant_id
  where q.qr_token = p_qr_token
    and q.is_active = true
  limit 1;
$$;

revoke all on function public.get_public_plant_by_qr_token(text) from public;
grant execute on function public.get_public_plant_by_qr_token(text) to anon, authenticated;

