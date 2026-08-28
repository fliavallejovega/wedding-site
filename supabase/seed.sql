-- ============================================================
-- Wedding Platform — Seed: Promote user to admin
-- Run AFTER 001_initial.sql has been applied.
-- ============================================================
--
-- Step 1: Find your user UUID in:
--   Supabase Dashboard → Authentication → Users → copy the UUID column
--
-- Step 2: Run this statement replacing the placeholder UUID:

update public.profiles
set role = 'admin'
where user_id = 'xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx';

-- Verify:
-- select user_id, role from public.profiles where role = 'admin';
