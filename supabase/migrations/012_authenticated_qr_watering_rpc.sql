-- 012_authenticated_qr_watering_rpc.sql
-- Prepared migration (not applied):
-- Authenticated-only atomic QR watering RPC.
-- Verifies auth.uid(), checks plant ownership or group membership, locks the plant row
-- with FOR UPDATE to prevent concurrent double-watering, updates plant watering fields,
-- and inserts the corresponding plant_care_logs entry in one transaction.

create or replace function public.record_authenticated_watering_by_qr_token(
  p_qr_token text,
  p_notes text default null,
  p_cooldown_hours integer default 12
)
returns table (
  status text,
  plant_id uuid,
  qr_token text,
  plant_name text,
  last_watered_at timestamptz,
  last_watered_by text,
  next_watering_at timestamptz,
  care_log_id uuid
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_plant public.plants%rowtype;
  v_actor_name text;
  v_now timestamptz := now();
  v_next timestamptz;
  v_log_id uuid;
begin
  if v_uid is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  if p_qr_token is null or char_length(trim(p_qr_token)) = 0 then
    raise exception 'qr_token is required' using errcode = '22023';
  end if;

  if p_cooldown_hours is null or p_cooldown_hours < 0 or p_cooldown_hours > 720 then
    raise exception 'cooldown_hours must be between 0 and 720' using errcode = '22023';
  end if;

  -- Lock the plant row if an active QR token matches
  select p.*
  into v_plant
  from public.plant_qr_codes q
  inner join public.plants p on p.id = q.plant_id
  where q.qr_token = trim(p_qr_token)
    and q.is_active = true
  for update of p;

  if not found then
    return query
    select
      'not_found'::text,
      null::uuid,
      trim(p_qr_token),
      null::text,
      null::timestamptz,
      null::text,
      null::timestamptz,
      null::uuid;
    return;
  end if;

  -- Verify plant ownership or shared group membership
  if v_plant.user_id <> v_uid and (
    v_plant.group_id is null
    or not public.is_group_member(v_plant.group_id, v_uid)
  ) then
    return query
    select
      'forbidden'::text,
      v_plant.id,
      trim(p_qr_token),
      v_plant.plant_name,
      v_plant.last_watered_at,
      v_plant.last_watered_by,
      v_plant.next_watering_at,
      null::uuid;
    return;
  end if;

  -- Enforce configurable cooldown atomically while row lock is held
  if p_cooldown_hours > 0
     and v_plant.last_watered_at is not null
     and v_plant.last_watered_at > (v_now - make_interval(hours => p_cooldown_hours)) then
    return query
    select
      'cooldown_active'::text,
      v_plant.id,
      trim(p_qr_token),
      v_plant.plant_name,
      v_plant.last_watered_at,
      v_plant.last_watered_by,
      v_plant.next_watering_at,
      null::uuid;
    return;
  end if;

  select coalesce(nullif(trim(pr.full_name), ''), pr.username, 'Community Member')
  into v_actor_name
  from public.profiles pr
  where pr.id = v_uid;

  v_actor_name := coalesce(v_actor_name, 'Community Member');
  v_next := v_now + make_interval(days => greatest(coalesce(v_plant.watering_interval_days, 7), 1));

  update public.plants
  set
    last_watered_at = v_now,
    last_watered_by = v_actor_name,
    next_watering_at = v_next
  where id = v_plant.id
  returning * into v_plant;

  insert into public.plant_care_logs (plant_id, user_id, care_type, notes, completed_at)
  values (
    v_plant.id,
    v_uid,
    'watering',
    coalesce(nullif(left(trim(p_notes), 500), ''), 'Watered via QR scan'),
    v_now
  )
  returning id into v_log_id;

  return query
  select
    'watered'::text,
    v_plant.id,
    trim(p_qr_token),
    v_plant.plant_name,
    v_plant.last_watered_at,
    v_plant.last_watered_by,
    v_plant.next_watering_at,
    v_log_id;
end;
$$;

revoke all on function public.record_authenticated_watering_by_qr_token(text, text, integer) from public;
grant execute on function public.record_authenticated_watering_by_qr_token(text, text, integer) to authenticated;

