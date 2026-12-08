-- seed.sql (Optional Development Seed Data)
-- Uses synthetic development UUIDs and non-personal placeholder data.
-- Intended for local Supabase development (`supabase db reset`).

do $$
declare
  v_user_1 uuid := '11111111-1111-4111-8111-111111111111';
  v_user_2 uuid := '22222222-2222-4222-8222-222222222222';
  v_plant_monstera uuid := 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1';
  v_plant_snake uuid := 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2';
  v_plant_peace_lily uuid := 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3';
  v_group_oakwood uuid := 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1';
  v_group_botany uuid := 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2';
  v_post_1 uuid := 'cccccccc-cccc-4ccc-8ccc-ccccccccccc1';
begin
  -- Synthetic auth.users entries for local dev (triggers automatically create profiles)
  insert into auth.users (
    id,
    instance_id,
    aud,
    role,
    email,
    encrypted_password,
    email_confirmed_at,
    raw_user_meta_data,
    created_at,
    updated_at
  )
  values
    (
      v_user_1,
      '00000000-0000-0000-0000-000000000000',
      'authenticated',
      'authenticated',
      'steward1@example.local',
      crypt('dev-password-only', gen_salt('bf')),
      now(),
      '{"full_name": "Demo Steward One"}'::jsonb,
      now(),
      now()
    ),
    (
      v_user_2,
      '00000000-0000-0000-0000-000000000000',
      'authenticated',
      'authenticated',
      'steward2@example.local',
      crypt('dev-password-only', gen_salt('bf')),
      now(),
      '{"full_name": "Demo Steward Two"}'::jsonb,
      now(),
      now()
    )
  on conflict (id) do nothing;

  update public.profiles
  set username = 'demo_steward_1',
      bio = 'Community plant coordinator for shared lounge spaces.',
      location = 'West Wing · Floor 2'
  where id = v_user_1;

  update public.profiles
  set username = 'demo_steward_2',
      bio = 'Botany lab volunteer.',
      location = 'Science Block · Room 204'
  where id = v_user_2;

  -- Sample Plants
  insert into public.plants (
    id, user_id, plant_name, species, scientific_name, description,
    image_url, sunlight_requirement, watering_frequency,
    last_watered_at, next_watering_at
  )
  values
    (
      v_plant_monstera,
      v_user_1,
      'Monstera Deliciosa',
      'Swiss Cheese Plant',
      'Monstera deliciosa',
      'Beside the sunlit window nook in the shared lounge.',
      '/images/plants/monstera.jpg',
      'Bright indirect morning light',
      'Every 7 days (400 ml)',
      now() - interval '7 days',
      now()
    ),
    (
      v_plant_snake,
      v_user_1,
      'Snake Plant',
      'Mother-in-Law''s Tongue',
      'Dracaena trifasciata',
      'Console plant at the studio entrance.',
      '/images/plants/snake-plant.jpg',
      'Low to bright indirect light',
      'Every 14 days (150 ml)',
      now() - interval '2 hours',
      now() + interval '14 days'
    ),
    (
      v_plant_peace_lily,
      v_user_2,
      'Peace Lily',
      'Peace Lily',
      'Spathiphyllum wallisii',
      'Near the east-facing reading bench.',
      '/images/plants/peace-lily.jpg',
      'Indirect bright to medium light',
      'Every 4 days (250 ml)',
      now() - interval '5 days',
      now() - interval '1 day'
    )
  on conflict (id) do nothing;

  -- Sample QR Codes (1:1 with plants)
  insert into public.plant_qr_codes (plant_id, owner_id, is_active)
  values
    (v_plant_monstera, v_user_1, true),
    (v_plant_snake, v_user_1, true),
    (v_plant_peace_lily, v_user_2, true)
  on conflict (plant_id) do nothing;

  -- Sample Care Logs
  insert into public.plant_care_logs (plant_id, user_id, care_type, notes, completed_at)
  values
    (v_plant_snake, v_user_1, 'watering', 'Soil was dry; watered 150 ml.', now() - interval '2 hours'),
    (v_plant_monstera, v_user_1, 'watering', 'Weekly soak and leaf wipe.', now() - interval '7 days');

  -- Sample Care Schedules
  insert into public.care_schedules (plant_id, user_id, care_type, frequency_days, next_due_at, reminder_enabled)
  values
    (v_plant_monstera, v_user_1, 'watering', 7, now(), true),
    (v_plant_monstera, v_user_1, 'fertilizing', 30, now() + interval '14 days', true),
    (v_plant_snake, v_user_1, 'watering', 14, now() + interval '14 days', true);

  -- Sample Groups (creator auto-enrolled as admin by trigger)
  insert into public.groups (id, name, description, created_by, visibility)
  values
    (v_group_oakwood, 'Oakwood Hostel Lounge', 'Shared greenery in West Wing Floor 2.', v_user_1, 'public'),
    (v_group_botany, 'Botany Lab 204', 'Private coordination group for lab specimens.', v_user_2, 'private')
  on conflict (id) do nothing;

  -- Sample Community Post
  insert into public.community_posts (id, user_id, group_id, title, content, post_type)
  values
    (
      v_post_1,
      v_user_1,
      v_group_oakwood,
      'Monstera leaf yellowing on lower stem',
      'Noticed one lower leaf turning pale yellow. Soil feels dry 2 inches down—should we hold off or water lightly?',
      'question'
    )
  on conflict (id) do nothing;
end $$;

