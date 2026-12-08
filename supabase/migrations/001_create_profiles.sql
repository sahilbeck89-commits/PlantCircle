-- 001_create_profiles.sql
-- User profiles (1:1 with auth.users)

create extension if not exists pgcrypto with schema extensions;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique,
  full_name text not null default '',
  avatar_url text,
  bio text,
  location text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_username_length check (
    username is null or (char_length(username) >= 3 and char_length(username) <= 32)
  )
);

comment on table public.profiles is 'Public and community profile information for authenticated PlantCircle users.';

