-- 009_create_indexes_and_triggers.sql
-- Performance indexes, updated_at triggers, signup profile provisioning, and group creator admin trigger

-- ============================================================
-- Updated-At Trigger Function
-- ============================================================

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

create trigger trg_plants_updated_at
  before update on public.plants
  for each row execute function public.set_updated_at();

create trigger trg_plant_qr_codes_updated_at
  before update on public.plant_qr_codes
  for each row execute function public.set_updated_at();

create trigger trg_groups_updated_at
  before update on public.groups
  for each row execute function public.set_updated_at();

create trigger trg_care_schedules_updated_at
  before update on public.care_schedules
  for each row execute function public.set_updated_at();

create trigger trg_community_posts_updated_at
  before update on public.community_posts
  for each row execute function public.set_updated_at();

create trigger trg_post_comments_updated_at
  before update on public.post_comments
  for each row execute function public.set_updated_at();

-- ============================================================
-- Auto-create profile on Supabase Auth signup (1:1 auth.users -> profiles)
-- ============================================================

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, avatar_url)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    new.raw_user_meta_data ->> 'avatar_url'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ============================================================
-- Auto-enroll group creator as admin in group_members
-- ============================================================

create or replace function public.add_group_creator_as_admin()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.group_members (group_id, user_id, role)
  values (new.id, new.created_by, 'admin')
  on conflict (group_id, user_id) do update set role = 'admin';
  return new;
end;
$$;

create trigger trg_groups_add_creator_admin
  after insert on public.groups
  for each row execute function public.add_group_creator_as_admin();

-- ============================================================
-- Indexes for Foreign Keys & Common Query Patterns
-- ============================================================

create index if not exists idx_plants_user_id on public.plants (user_id);
create index if not exists idx_plants_next_watering_at on public.plants (next_watering_at);

create index if not exists idx_plant_care_logs_plant_id on public.plant_care_logs (plant_id, completed_at desc);
create index if not exists idx_plant_care_logs_user_id on public.plant_care_logs (user_id);

create index if not exists idx_plant_qr_codes_owner_id on public.plant_qr_codes (owner_id);
create index if not exists idx_plant_qr_codes_active_token on public.plant_qr_codes (qr_token) where is_active = true;

create index if not exists idx_groups_created_by on public.groups (created_by);
create index if not exists idx_groups_visibility on public.groups (visibility);

create index if not exists idx_group_members_group_id on public.group_members (group_id);
create index if not exists idx_group_members_user_id on public.group_members (user_id);

create index if not exists idx_care_schedules_plant_id on public.care_schedules (plant_id);
create index if not exists idx_care_schedules_due on public.care_schedules (user_id, next_due_at) where reminder_enabled = true;

create index if not exists idx_community_posts_user_id on public.community_posts (user_id);
create index if not exists idx_community_posts_group_id on public.community_posts (group_id, created_at desc);
create index if not exists idx_community_posts_created_at on public.community_posts (created_at desc);

create index if not exists idx_post_comments_post_id on public.post_comments (post_id, created_at asc);
create index if not exists idx_post_comments_user_id on public.post_comments (user_id);

create index if not exists idx_post_likes_post_id on public.post_likes (post_id);
create index if not exists idx_post_likes_user_id on public.post_likes (user_id);

