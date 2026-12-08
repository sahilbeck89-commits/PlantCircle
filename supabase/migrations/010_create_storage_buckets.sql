-- 010_create_storage_buckets.sql
-- Supabase Storage buckets and per-user folder access policies
-- Convention: objects are stored under {user_id}/{filename}

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('avatars', 'avatars', true, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('plant-images', 'plant-images', true, 10485760, array['image/jpeg', 'image/png', 'image/webp']),
  ('group-covers', 'group-covers', true, 10485760, array['image/jpeg', 'image/png', 'image/webp']),
  ('community-posts', 'community-posts', true, 10485760, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Authenticated users can read objects from PlantCircle buckets
create policy "Authenticated users can read PlantCircle storage images"
  on storage.objects for select
  to authenticated
  using (bucket_id in ('avatars', 'plant-images', 'group-covers', 'community-posts'));

-- Users can upload only into their own {auth.uid()}/ folder
create policy "Users can upload into their own folder"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id in ('avatars', 'plant-images', 'group-covers', 'community-posts')
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- Users can update/overwrite only their own files
create policy "Users can update their own files"
  on storage.objects for update
  to authenticated
  using (
    bucket_id in ('avatars', 'plant-images', 'group-covers', 'community-posts')
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id in ('avatars', 'plant-images', 'group-covers', 'community-posts')
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- Users can delete only their own files
create policy "Users can delete their own files"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id in ('avatars', 'plant-images', 'group-covers', 'community-posts')
    and (storage.foldername(name))[1] = auth.uid()::text
  );

