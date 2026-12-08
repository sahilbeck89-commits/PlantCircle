-- 008_enable_rls.sql
-- Enable Row Level Security (RLS) on all application tables and define non-recursive policies

-- ============================================================
-- Security Helper Functions (SECURITY DEFINER to avoid RLS recursion)
-- ============================================================

create or replace function public.is_group_member(p_group_id uuid, p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.group_members gm
    where gm.group_id = p_group_id
      and gm.user_id = p_user_id
  );
$$;

create or replace function public.is_group_admin(p_group_id uuid, p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.group_members gm
    where gm.group_id = p_group_id
      and gm.user_id = p_user_id
      and gm.role = 'admin'
  );
$$;

create or replace function public.can_access_group(p_group_id uuid, p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.groups g
    where g.id = p_group_id
      and (
        g.visibility = 'public'
        or g.created_by = p_user_id
        or exists (
          select 1
          from public.group_members gm
          where gm.group_id = g.id
            and gm.user_id = p_user_id
        )
      )
  );
$$;

create or replace function public.can_access_post(p_post_id uuid, p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.community_posts cp
    where cp.id = p_post_id
      and (
        cp.group_id is null
        or public.can_access_group(cp.group_id, p_user_id)
      )
  );
$$;

revoke all on function public.is_group_member(uuid, uuid) from public;
revoke all on function public.is_group_admin(uuid, uuid) from public;
revoke all on function public.can_access_group(uuid, uuid) from public;
revoke all on function public.can_access_post(uuid, uuid) from public;

grant execute on function public.is_group_member(uuid, uuid) to authenticated;
grant execute on function public.is_group_admin(uuid, uuid) to authenticated;
grant execute on function public.can_access_group(uuid, uuid) to authenticated;
grant execute on function public.can_access_post(uuid, uuid) to authenticated;

-- ============================================================
-- Enable RLS on all tables
-- ============================================================

alter table public.profiles enable row level security;
alter table public.plants enable row level security;
alter table public.plant_care_logs enable row level security;
alter table public.plant_qr_codes enable row level security;
alter table public.groups enable row level security;
alter table public.group_members enable row level security;
alter table public.care_schedules enable row level security;
alter table public.community_posts enable row level security;
alter table public.post_comments enable row level security;
alter table public.post_likes enable row level security;

-- ============================================================
-- 1. Profiles Policies
-- ============================================================

create policy "Authenticated users can read profiles"
  on public.profiles for select
  to authenticated
  using (auth.uid() is not null);

create policy "Users can insert their own profile"
  on public.profiles for insert
  to authenticated
  with check (auth.uid() = id);

create policy "Users can update only their own profile"
  on public.profiles for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- ============================================================
-- 2. Plants Policies
-- ============================================================

create policy "Users can view their own plants"
  on public.plants for select
  to authenticated
  using (auth.uid() = user_id);

create policy "Users can create their own plants"
  on public.plants for insert
  to authenticated
  with check (auth.uid() = user_id);

create policy "Users can update their own plants"
  on public.plants for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete their own plants"
  on public.plants for delete
  to authenticated
  using (auth.uid() = user_id);

-- ============================================================
-- 3. Plant Care Logs Policies
-- ============================================================

create policy "Users can view care logs for their own plants"
  on public.plant_care_logs for select
  to authenticated
  using (
    auth.uid() = user_id
    and exists (
      select 1 from public.plants p
      where p.id = plant_id and p.user_id = auth.uid()
    )
  );

create policy "Users can create care logs for their own plants"
  on public.plant_care_logs for insert
  to authenticated
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.plants p
      where p.id = plant_id and p.user_id = auth.uid()
    )
  );

create policy "Users can update care logs for their own plants"
  on public.plant_care_logs for update
  to authenticated
  using (
    auth.uid() = user_id
    and exists (
      select 1 from public.plants p
      where p.id = plant_id and p.user_id = auth.uid()
    )
  )
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.plants p
      where p.id = plant_id and p.user_id = auth.uid()
    )
  );

create policy "Users can delete care logs for their own plants"
  on public.plant_care_logs for delete
  to authenticated
  using (
    auth.uid() = user_id
    and exists (
      select 1 from public.plants p
      where p.id = plant_id and p.user_id = auth.uid()
    )
  );

-- ============================================================
-- 4. QR Codes Policies (Public read via get_public_plant_by_qr_token RPC only)
-- ============================================================

create policy "Plant owners can view their QR codes"
  on public.plant_qr_codes for select
  to authenticated
  using (
    auth.uid() = owner_id
    and exists (
      select 1 from public.plants p
      where p.id = plant_id and p.user_id = auth.uid()
    )
  );

create policy "Plant owners can create QR codes"
  on public.plant_qr_codes for insert
  to authenticated
  with check (
    auth.uid() = owner_id
    and exists (
      select 1 from public.plants p
      where p.id = plant_id and p.user_id = auth.uid()
    )
  );

create policy "Plant owners can update their QR codes"
  on public.plant_qr_codes for update
  to authenticated
  using (
    auth.uid() = owner_id
    and exists (
      select 1 from public.plants p
      where p.id = plant_id and p.user_id = auth.uid()
    )
  )
  with check (
    auth.uid() = owner_id
    and exists (
      select 1 from public.plants p
      where p.id = plant_id and p.user_id = auth.uid()
    )
  );

create policy "Plant owners can delete their QR codes"
  on public.plant_qr_codes for delete
  to authenticated
  using (
    auth.uid() = owner_id
    and exists (
      select 1 from public.plants p
      where p.id = plant_id and p.user_id = auth.uid()
    )
  );

-- ============================================================
-- 5. Groups Policies
-- ============================================================

create policy "Authenticated users can view public or member groups"
  on public.groups for select
  to authenticated
  using (public.can_access_group(id, auth.uid()));

create policy "Authenticated users can create groups"
  on public.groups for insert
  to authenticated
  with check (auth.uid() = created_by);

create policy "Group admins can update group settings"
  on public.groups for update
  to authenticated
  using (public.is_group_admin(id, auth.uid()))
  with check (public.is_group_admin(id, auth.uid()));

create policy "Group admins can delete groups"
  on public.groups for delete
  to authenticated
  using (public.is_group_admin(id, auth.uid()));

-- ============================================================
-- 6. Group Members Policies (No self-promotion to admin)
-- ============================================================

create policy "Group members can view memberships of accessible groups"
  on public.group_members for select
  to authenticated
  using (public.can_access_group(group_id, auth.uid()));

create policy "Users can join public groups as member or admins can add members"
  on public.group_members for insert
  to authenticated
  with check (
    (
      auth.uid() = user_id
      and role = 'member'
      and exists (
        select 1 from public.groups g
        where g.id = group_id and g.visibility = 'public'
      )
    )
    or public.is_group_admin(group_id, auth.uid())
  );

create policy "Only group admins can update member roles"
  on public.group_members for update
  to authenticated
  using (public.is_group_admin(group_id, auth.uid()))
  with check (public.is_group_admin(group_id, auth.uid()));

create policy "Users can leave groups or admins can remove members"
  on public.group_members for delete
  to authenticated
  using (
    auth.uid() = user_id
    or public.is_group_admin(group_id, auth.uid())
  );

-- ============================================================
-- 7. Care Schedules Policies
-- ============================================================

create policy "Plant owners can view their care schedules"
  on public.care_schedules for select
  to authenticated
  using (
    auth.uid() = user_id
    and exists (
      select 1 from public.plants p
      where p.id = plant_id and p.user_id = auth.uid()
    )
  );

create policy "Plant owners can create care schedules"
  on public.care_schedules for insert
  to authenticated
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.plants p
      where p.id = plant_id and p.user_id = auth.uid()
    )
  );

create policy "Plant owners can update their care schedules"
  on public.care_schedules for update
  to authenticated
  using (
    auth.uid() = user_id
    and exists (
      select 1 from public.plants p
      where p.id = plant_id and p.user_id = auth.uid()
    )
  )
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.plants p
      where p.id = plant_id and p.user_id = auth.uid()
    )
  );

create policy "Plant owners can delete their care schedules"
  on public.care_schedules for delete
  to authenticated
  using (
    auth.uid() = user_id
    and exists (
      select 1 from public.plants p
      where p.id = plant_id and p.user_id = auth.uid()
    )
  );

-- ============================================================
-- 8. Community Posts, Comments, and Likes Policies
-- ============================================================

create policy "Users can view global posts or accessible group posts"
  on public.community_posts for select
  to authenticated
  using (
    group_id is null
    or public.can_access_group(group_id, auth.uid())
  );

create policy "Users can create posts in global feed or accessible groups"
  on public.community_posts for insert
  to authenticated
  with check (
    auth.uid() = user_id
    and (
      group_id is null
      or public.can_access_group(group_id, auth.uid())
    )
  );

create policy "Users can update their own posts"
  on public.community_posts for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete their own posts"
  on public.community_posts for delete
  to authenticated
  using (auth.uid() = user_id);

create policy "Users can view comments on accessible posts"
  on public.post_comments for select
  to authenticated
  using (public.can_access_post(post_id, auth.uid()));

create policy "Users can create comments on accessible posts"
  on public.post_comments for insert
  to authenticated
  with check (
    auth.uid() = user_id
    and public.can_access_post(post_id, auth.uid())
  );

create policy "Users can update their own comments"
  on public.post_comments for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete their own comments"
  on public.post_comments for delete
  to authenticated
  using (auth.uid() = user_id);

create policy "Users can view likes on accessible posts"
  on public.post_likes for select
  to authenticated
  using (public.can_access_post(post_id, auth.uid()));

create policy "Users can like accessible posts"
  on public.post_likes for insert
  to authenticated
  with check (
    auth.uid() = user_id
    and public.can_access_post(post_id, auth.uid())
  );

create policy "Users can remove their own likes"
  on public.post_likes for delete
  to authenticated
  using (auth.uid() = user_id);

