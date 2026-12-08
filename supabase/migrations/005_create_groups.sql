-- 005_create_groups.sql
-- Community groups and memberships

create table if not exists public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  cover_image text,
  created_by uuid not null references public.profiles(id) on delete cascade,
  visibility text not null default 'public',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint groups_visibility_check check (visibility in ('public', 'private'))
);

create table if not exists public.group_members (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null default 'member',
  joined_at timestamptz not null default now(),
  constraint group_members_role_check check (role in ('admin', 'member')),
  constraint group_members_unique_membership unique (group_id, user_id)
);

comment on table public.groups is 'PlantCircle community spaces (hostels, classrooms, offices, clubs).';
comment on table public.group_members is 'Group memberships with role-based access control.';

