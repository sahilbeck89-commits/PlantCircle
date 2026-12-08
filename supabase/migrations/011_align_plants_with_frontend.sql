-- 011_align_plants_with_frontend.sql
-- Prepared migration (not applied):
-- 1. Aligns `plants` with frontend group/location/watering metadata without adding a separate `slug` column.
-- 2. Keeps `plant_qr_codes.qr_token` as the sole public QR identifier for `/p/[qr_token]`.
-- 3. Extends `get_public_plant_by_qr_token` and group-member read access for shared plants.

alter table public.plants
  add column if not exists group_id uuid references public.groups(id) on delete set null,
  add column if not exists location_detail text,
  add column if not exists watering_interval_days integer not null default 7,
  add column if not exists last_watered_by text;

alter table public.plants
  drop constraint if exists plants_watering_interval_positive;

alter table public.plants
  add constraint plants_watering_interval_positive check (watering_interval_days > 0);

create index if not exists idx_plants_group_id on public.plants (group_id);

-- Allow group members to view shared plants belonging to their accessible groups
create policy "Group members can view shared group plants"
  on public.plants for select
  to authenticated
  using (
    group_id is not null
    and public.can_access_group(group_id, auth.uid())
  );

-- Update public QR lookup RPC to include group_name, location_detail,
-- watering_interval_days, and last_watered_by (still no private user IDs/emails).
drop function if exists public.get_public_plant_by_qr_token(text);

create or replace function public.get_public_plant_by_qr_token(p_qr_token text)
returns table (
  plant_id uuid,
  qr_token text,
  plant_name text,
  species text,
  scientific_name text,
  description text,
  image_url text,
  group_name text,
  location_detail text,
  sunlight_requirement text,
  watering_frequency text,
  watering_interval_days integer,
  last_watered_at timestamptz,
  last_watered_by text,
  next_watering_at timestamptz
)
language sql
stable
security definer
set search_path = public
as $$
  select
    p.id as plant_id,
    q.qr_token,
    p.plant_name,
    p.species,
    p.scientific_name,
    p.description,
    p.image_url,
    g.name as group_name,
    p.location_detail,
    p.sunlight_requirement,
    p.watering_frequency,
    p.watering_interval_days,
    p.last_watered_at,
    p.last_watered_by,
    p.next_watering_at
  from public.plant_qr_codes q
  inner join public.plants p on p.id = q.plant_id
  left join public.groups g on g.id = p.group_id
  where q.qr_token = p_qr_token
    and q.is_active = true
  limit 1;
$$;

revoke all on function public.get_public_plant_by_qr_token(text) from public;
grant execute on function public.get_public_plant_by_qr_token(text) to anon, authenticated;

