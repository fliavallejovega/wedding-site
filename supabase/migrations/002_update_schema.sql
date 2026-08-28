-- ============================================================
-- Wedding Platform — Migration 002: Schema Update
-- ============================================================
-- Applies on top of the v1 schema already executed.
--
-- Changes:
--   1. Add invitation_type_id to guests (move from profiles)
--   2. Migrate existing data profile → guest
--   3. Drop invitation_type_id from profiles
--   4. Expand site_settings (add 2 keys, remove gallery_mode)
--   5. Add get_setting() helper function
--   6. Add missing trg_wedding_content_updated_at trigger
--   7. Drop and recreate outdated RLS policies
--   8. Seed wedding_content placeholder keys
-- ============================================================

begin;

-- ─── 1. Add invitation_type_id to guests ─────────────────────────────────────

alter table public.guests
  add column invitation_type_id uuid
    references public.invitation_types (id) on delete set null;

create index idx_guests_inv_type on public.guests (invitation_type_id);

-- ─── 2. Migrate existing data: profiles → guests ──────────────────────────────
-- Copy the invitation_type_id from each profile to its linked guest record.
-- Safe to run even if guests table is empty.

update public.guests g
set    invitation_type_id = p.invitation_type_id
from   public.profiles p
where  g.profile_id          = p.id
  and  p.invitation_type_id  is not null;

-- ─── 3. Drop the stale policy before dropping the column ────────────────────
-- This policy read invitation_type_id directly from profiles; it will be
-- recreated below to read through guests instead.

drop policy if exists "wedding_content: viewer can read content for own type"
  on public.wedding_content;

-- Drop invitation_type_id from profiles (now lives on guests)

alter table public.profiles
  drop column if exists invitation_type_id;

-- ─── 4. Expand site_settings ─────────────────────────────────────────────────

-- Add the two new boolean settings
insert into public.site_settings (key, value)
values
  ('gallery_public_uploads_enabled', 'false'),
  ('public_gallery_enabled',         'false')
on conflict (key) do nothing;

-- Remove the legacy key (replaced by public_gallery_enabled)
delete from public.site_settings where key = 'gallery_mode';

-- ─── 5. Add get_setting() helper ─────────────────────────────────────────────
-- Stable, security-definer function used inside RLS policies so they can
-- read site_settings without granting direct table access to the caller.

create or replace function public.get_setting(p_key text)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select value
  from   public.site_settings
  where  key = p_key
  limit  1;
$$;

-- ─── 6. Add missing trigger ──────────────────────────────────────────────────

create trigger trg_wedding_content_updated_at
  before update on public.wedding_content
  for each row execute procedure public.set_updated_at();

-- ─── 7. Update RLS policies ──────────────────────────────────────────────────

-- 7a. wedding_content: drop old (reads profiles.invitation_type_id)
--     and recreate reading through guests join

create policy "wedding_content: viewer can read own type"
  on public.wedding_content for select
  using (
    invitation_type_id = (
      select g.invitation_type_id
      from   public.guests   g
      join   public.profiles p on p.id = g.profile_id
      where  p.user_id    = auth.uid()
        and  g.active     = true
        and  g.deleted_at is null
      limit  1
    )
  );

-- 7b. gallery_images: replace flat approved-read with settings-aware versions

drop policy if exists "gallery_images: viewer can read approved"
  on public.gallery_images;

-- Public (unauthenticated) can read approved only when public_gallery_enabled
create policy "gallery_images: public can read approved when public gallery enabled"
  on public.gallery_images for select
  using (
    status = 'approved'
    and public.get_setting('public_gallery_enabled') = 'true'
  );

-- Authenticated users can always read approved photos
create policy "gallery_images: authenticated can read approved"
  on public.gallery_images for select
  using (
    status = 'approved'
    and auth.uid() is not null
  );

-- 7c. gallery_images: replace open insert with gallery_enabled-gated insert

drop policy if exists "gallery_images: authenticated can insert"
  on public.gallery_images;

create policy "gallery_images: authenticated can insert when gallery enabled"
  on public.gallery_images for insert
  with check (
    auth.uid() is not null
    and uploader_id = auth.uid()
    and public.get_setting('gallery_enabled') = 'true'
  );

-- ─── 8. Seed wedding_content placeholder keys ─────────────────────────────────
-- Provides the CMS with a known set of editable keys per template.
-- on conflict do nothing = safe to re-run.

insert into public.wedding_content (invitation_type_id, key, value)
select id, 'headline',       '' from public.invitation_types where slug = 'invitation_type_a'
union all
select id, 'subheadline',    '' from public.invitation_types where slug = 'invitation_type_a'
union all
select id, 'body',           '' from public.invitation_types where slug = 'invitation_type_a'
union all
select id, 'date_label',     '' from public.invitation_types where slug = 'invitation_type_a'
union all
select id, 'venue_name',     '' from public.invitation_types where slug = 'invitation_type_a'
union all
select id, 'venue_address',  '' from public.invitation_types where slug = 'invitation_type_a'
union all
select id, 'rsvp_url',       '' from public.invitation_types where slug = 'invitation_type_a'
union all
select id, 'headline',       '' from public.invitation_types where slug = 'invitation_type_b'
union all
select id, 'subheadline',    '' from public.invitation_types where slug = 'invitation_type_b'
union all
select id, 'body',           '' from public.invitation_types where slug = 'invitation_type_b'
union all
select id, 'date_label',     '' from public.invitation_types where slug = 'invitation_type_b'
union all
select id, 'venue_name',     '' from public.invitation_types where slug = 'invitation_type_b'
union all
select id, 'venue_address',  '' from public.invitation_types where slug = 'invitation_type_b'
union all
select id, 'rsvp_url',       '' from public.invitation_types where slug = 'invitation_type_b'
on conflict (invitation_type_id, key) do nothing;

commit;
