-- 007_create_community.sql
-- Community discussions, help posts, comments, and likes

create table if not exists public.community_posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  group_id uuid references public.groups(id) on delete cascade,
  title text not null,
  content text not null,
  image_url text,
  post_type text not null default 'discussion',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint community_posts_type_check check (
    post_type in ('discussion', 'question', 'help')
  )
);

create table if not exists public.post_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.community_posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  content text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.post_likes (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.community_posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint post_likes_unique_like unique (post_id, user_id)
);

comment on table public.community_posts is 'Community posts, questions, and help requests.';
comment on table public.post_comments is 'Comments on community posts.';
comment on table public.post_likes is 'Unique per-user likes on community posts.';

