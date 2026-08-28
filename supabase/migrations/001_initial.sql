-- ============================================================
-- Wedding Platform — Initial Schema
-- Migration: 001_initial
-- Project:   ibqyobswczonaxaecvuy
-- ============================================================
--
-- Execution order:
--   1. Extensions
--   2. Enums
--   3. Tables (leaf → parent order)
--   4. Indexes
--   5. Functions  (helpers used by triggers and RLS)
--   6. Triggers
--   7. RLS enable + policies
--   8. Seeds
-- ============================================================


-- ─── 1. Extensions ───────────────────────────────────────────────────────────

create extension if not exists "uuid-ossp";
create extension if not exists "pgcrypto";


-- ─── 2. Enums ────────────────────────────────────────────────────────────────

create type public.user_role as enum ('admin', 'viewer');

create type public.gallery_image_status as enum (
  'pending',
  'approved',
  'hidden',
  'deleted'
);


-- ─── 3. Tables ───────────────────────────────────────────────────────────────

-- invitation_types ────────────────────────────────────────────────────────────
-- Defines the two invitation templates (A and B).
create table public.invitation_types (
  id          uuid        primary key default uuid_generate_v4(),
  slug        text        not null unique
                            check (slug in ('invitation_type_a', 'invitation_type_b')),
  name        text        not null,
  active      boolean     not null default true,
  created_at  timestamptz not null default now()
);

-- profiles ────────────────────────────────────────────────────────────────────
-- One row per auth.users entry. Role determines CMS vs viewer access.
-- invitation_type_id lives on guests (not here) — a user may have one guest
-- record that carries the actual invitation assignment.
create table public.profiles (
  id          uuid             primary key default uuid_generate_v4(),
  user_id     uuid             not null unique
                                 references auth.users (id) on delete cascade,
  role        public.user_role not null default 'viewer',
  created_at  timestamptz      not null default now(),
  updated_at  timestamptz      not null default now()
);

-- guests ──────────────────────────────────────────────────────────────────────
-- One row per invited person. Links a profile to their invitation type.
-- Soft-delete via deleted_at; active flag for quick enable/disable.
create table public.guests (
  id                   uuid        primary key default uuid_generate_v4(),
  profile_id           uuid        not null
                                     references public.profiles (id) on delete cascade,
  invitation_type_id   uuid        references public.invitation_types (id) on delete set null,
  email                text        not null unique,
  name                 text        not null,
  active               boolean     not null default true,
  deleted_at           timestamptz,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);

-- wedding_content ─────────────────────────────────────────────────────────────
-- Key-value store for editable content scoped to each invitation type.
-- Example: (invitation_type_a, 'headline') = 'Nos casamos'
create table public.wedding_content (
  id                   uuid        primary key default uuid_generate_v4(),
  invitation_type_id   uuid        not null
                                     references public.invitation_types (id) on delete cascade,
  key                  text        not null,
  value                text        not null default '',
  updated_at           timestamptz not null default now(),
  unique (invitation_type_id, key)
);

-- cms_media ───────────────────────────────────────────────────────────────────
-- Metadata for files uploaded by admins to Cloudflare R2.
-- The actual object lives in R2; this row records the key and public URL.
-- Soft-delete via deleted_at; physical deletion in R2 is a separate admin action.
create table public.cms_media (
  id           uuid        primary key default uuid_generate_v4(),
  key          text        not null unique,      -- R2 object key (media/{year}/{month}/{uuid}.ext)
  url          text        not null,             -- public R2 URL
  mime_type    text        not null,
  size         bigint      not null check (size > 0),
  uploaded_by  uuid        not null
                              references auth.users (id) on delete restrict,
  created_at   timestamptz not null default now(),
  deleted_at   timestamptz                       -- soft delete
);

-- gallery_images ──────────────────────────────────────────────────────────────
-- Photos uploaded by guests on the wedding day.
-- status flow: pending → approved | hidden | deleted
-- When moderation_enabled = false, rows are inserted as 'approved' directly.
create table public.gallery_images (
  id           uuid                       primary key default uuid_generate_v4(),
  uploader_id  uuid                       not null
                                            references auth.users (id) on delete restrict,
  key          text                       not null unique,  -- R2 object key (gallery/…)
  url          text                       not null,
  caption      text,
  status       public.gallery_image_status not null default 'pending',
  created_at   timestamptz                not null default now(),
  updated_at   timestamptz                not null default now()
);

-- site_settings ───────────────────────────────────────────────────────────────
-- Global key-value configuration controlled by admins from the CMS.
-- All boolean settings are stored as the strings 'true' or 'false'.
create table public.site_settings (
  key         text        primary key,
  value       text        not null default '',
  updated_by  uuid        references auth.users (id) on delete set null,
  updated_at  timestamptz not null default now()
);

-- audit_logs ──────────────────────────────────────────────────────────────────
-- Append-only log of significant admin actions. Never update or delete rows.
create table public.audit_logs (
  id          uuid        primary key default uuid_generate_v4(),
  actor_id    uuid        not null
                            references auth.users (id) on delete restrict,
  action      text        not null,   -- e.g. 'guest.create', 'gallery.approve'
  entity      text        not null,   -- e.g. 'guests', 'gallery_images'
  entity_id   uuid,                   -- the affected row's id
  metadata    jsonb,                  -- arbitrary context snapshot
  created_at  timestamptz not null default now()
);


-- ─── 4. Indexes ──────────────────────────────────────────────────────────────

create index idx_profiles_user_id    on public.profiles (user_id);
create index idx_profiles_role       on public.profiles (role);

create index idx_guests_profile_id   on public.guests (profile_id);
create index idx_guests_email        on public.guests (email);
create index idx_guests_inv_type     on public.guests (invitation_type_id);
-- Partial index: active guests not soft-deleted
create index idx_guests_active       on public.guests (active)
  where deleted_at is null;

create index idx_wc_type_key         on public.wedding_content (invitation_type_id, key);

create index idx_cms_media_uploader  on public.cms_media (uploaded_by);
-- Only non-deleted media
create index idx_cms_media_active    on public.cms_media (created_at desc)
  where deleted_at is null;

create index idx_gallery_status      on public.gallery_images (status, created_at desc);
create index idx_gallery_uploader    on public.gallery_images (uploader_id);

create index idx_audit_actor         on public.audit_logs (actor_id);
create index idx_audit_entity        on public.audit_logs (entity, entity_id);
create index idx_audit_created       on public.audit_logs (created_at desc);


-- ─── 5. Helper functions ─────────────────────────────────────────────────────
-- All functions use SECURITY DEFINER so RLS policies can call them without
-- needing the caller to have direct table access.

-- get_my_role(): returns the role of the current authenticated user.
-- Used extensively in RLS policies instead of a subquery.
create or replace function public.get_my_role()
returns public.user_role
language sql
stable
security definer
set search_path = public
as $$
  select role
  from   public.profiles
  where  user_id = auth.uid()
  limit  1;
$$;

-- get_setting(key): reads a site_settings value for use in RLS policies.
-- This allows gallery upload/read policies to respect admin-controlled flags.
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

-- set_updated_at(): generic trigger function to stamp updated_at.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- handle_new_user(): creates a viewer profile for every new auth.users row.
-- Fires after INSERT on auth.users via the trigger below.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (user_id, role)
  values (new.id, 'viewer');
  return new;
end;
$$;


-- ─── 6. Triggers ─────────────────────────────────────────────────────────────

-- Auto-create profile on new user registration
create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute procedure public.handle_new_user();

-- updated_at stamping
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute procedure public.set_updated_at();

create trigger trg_guests_updated_at
  before update on public.guests
  for each row execute procedure public.set_updated_at();

create trigger trg_wedding_content_updated_at
  before update on public.wedding_content
  for each row execute procedure public.set_updated_at();

create trigger trg_gallery_images_updated_at
  before update on public.gallery_images
  for each row execute procedure public.set_updated_at();


-- ─── 7. Row Level Security ───────────────────────────────────────────────────

alter table public.profiles         enable row level security;
alter table public.invitation_types  enable row level security;
alter table public.guests            enable row level security;
alter table public.wedding_content   enable row level security;
alter table public.cms_media         enable row level security;
alter table public.gallery_images    enable row level security;
alter table public.site_settings     enable row level security;
alter table public.audit_logs        enable row level security;


-- ── profiles ─────────────────────────────────────────────────────────────────

-- Each user can always read their own profile (needed for role detection).
create policy "profiles: owner can read own"
  on public.profiles for select
  using (user_id = auth.uid());

-- Admins can read every profile (needed for CMS guest management).
create policy "profiles: admin can read all"
  on public.profiles for select
  using (public.get_my_role() = 'admin');

-- Admins can update profiles (to assign/change roles).
create policy "profiles: admin can update"
  on public.profiles for update
  using (public.get_my_role() = 'admin');


-- ── invitation_types ─────────────────────────────────────────────────────────

-- Any authenticated user can see active invitation types
-- (needed when rendering the invite page).
create policy "invitation_types: authenticated can read active"
  on public.invitation_types for select
  using (auth.uid() is not null and active = true);

-- Admins have full control.
create policy "invitation_types: admin full access"
  on public.invitation_types for all
  using (public.get_my_role() = 'admin');


-- ── guests ────────────────────────────────────────────────────────────────────

-- A viewer can read their own guest record (to get their invitation type).
create policy "guests: owner can read own"
  on public.guests for select
  using (
    profile_id = (
      select id from public.profiles
      where  user_id = auth.uid()
      limit  1
    )
  );

-- Admins have full control (create, read, update, soft-delete).
create policy "guests: admin full access"
  on public.guests for all
  using (public.get_my_role() = 'admin');


-- ── wedding_content ───────────────────────────────────────────────────────────

-- A viewer can only read content for their assigned invitation type.
-- Resolved through their guest record (not profiles, since invitation_type_id
-- now lives on guests).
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

-- Admins can manage all content.
create policy "wedding_content: admin full access"
  on public.wedding_content for all
  using (public.get_my_role() = 'admin');


-- ── cms_media ─────────────────────────────────────────────────────────────────

-- Any authenticated user can view non-deleted media
-- (images are referenced inside invitation templates).
create policy "cms_media: authenticated can read active"
  on public.cms_media for select
  using (auth.uid() is not null and deleted_at is null);

-- Admins have full control (upload, soft-delete).
create policy "cms_media: admin full access"
  on public.cms_media for all
  using (public.get_my_role() = 'admin');


-- ── gallery_images ────────────────────────────────────────────────────────────

-- Public (unauthenticated) read of approved photos —
-- only active when public_gallery_enabled = 'true'.
create policy "gallery_images: public can read approved when public gallery enabled"
  on public.gallery_images for select
  using (
    status = 'approved'
    and public.get_setting('public_gallery_enabled') = 'true'
  );

-- Authenticated users can always read approved photos.
create policy "gallery_images: authenticated can read approved"
  on public.gallery_images for select
  using (
    status = 'approved'
    and auth.uid() is not null
  );

-- An uploader can always see their own photos regardless of status
-- (so they can see "pending" after uploading).
create policy "gallery_images: uploader can read own"
  on public.gallery_images for select
  using (uploader_id = auth.uid());

-- Authenticated users can upload when gallery_enabled = 'true'.
-- Row must claim the caller's user_id as uploader_id.
create policy "gallery_images: authenticated can insert when gallery enabled"
  on public.gallery_images for insert
  with check (
    auth.uid() is not null
    and uploader_id = auth.uid()
    and public.get_setting('gallery_enabled') = 'true'
  );

-- Admins have full control (approve, hide, delete, read all statuses).
create policy "gallery_images: admin full access"
  on public.gallery_images for all
  using (public.get_my_role() = 'admin');


-- ── site_settings ─────────────────────────────────────────────────────────────

-- Any authenticated user can read settings
-- (needed to show/hide gallery links, wedding date, etc.).
create policy "site_settings: authenticated can read"
  on public.site_settings for select
  using (auth.uid() is not null);

-- Only admins can write settings.
create policy "site_settings: admin can write"
  on public.site_settings for all
  using (public.get_my_role() = 'admin');


-- ── audit_logs ────────────────────────────────────────────────────────────────

-- Only admins can read the audit trail.
create policy "audit_logs: admin can read all"
  on public.audit_logs for select
  using (public.get_my_role() = 'admin');

-- Any authenticated user (i.e. server-side code running as the caller)
-- can append to the audit log.
create policy "audit_logs: authenticated can insert"
  on public.audit_logs for insert
  with check (auth.uid() is not null);


-- ─── 8. Seeds ────────────────────────────────────────────────────────────────

-- invitation_types ────────────────────────────────────────────────────────────
insert into public.invitation_types (slug, name)
values
  ('invitation_type_a', 'Invitation Type A'),
  ('invitation_type_b', 'Invitation Type B');

-- site_settings ───────────────────────────────────────────────────────────────
insert into public.site_settings (key, value)
values
  -- Controls whether the /gallery route accepts uploads
  ('gallery_enabled',              'false'),
  -- Controls whether non-logged-in visitors can upload to the gallery
  ('gallery_public_uploads_enabled', 'false'),
  -- Controls whether uploaded photos need admin approval before appearing
  ('moderation_enabled',           'true'),
  -- Controls whether non-logged-in visitors can VIEW the gallery
  ('public_gallery_enabled',       'false'),
  -- ISO date string, e.g. '2025-06-14'
  ('wedding_date',                 ''),
  -- Display names of the couple
  ('couple_names',                 ''),
  -- Browser tab / page title
  ('site_title',                   'Our Wedding');

-- wedding_content placeholder keys ────────────────────────────────────────────
-- These give the CMS a known set of editable keys for each template.
-- Values are left empty and filled by the admin from the CMS UI.
insert into public.wedding_content (invitation_type_id, key, value)
select id, 'headline',    '' from public.invitation_types where slug = 'invitation_type_a'
union all
select id, 'subheadline', '' from public.invitation_types where slug = 'invitation_type_a'
union all
select id, 'body',        '' from public.invitation_types where slug = 'invitation_type_a'
union all
select id, 'date_label',  '' from public.invitation_types where slug = 'invitation_type_a'
union all
select id, 'venue_name',  '' from public.invitation_types where slug = 'invitation_type_a'
union all
select id, 'venue_address', '' from public.invitation_types where slug = 'invitation_type_a'
union all
select id, 'rsvp_url',     '' from public.invitation_types where slug = 'invitation_type_a'
union all
select id, 'headline',     '' from public.invitation_types where slug = 'invitation_type_b'
union all
select id, 'subheadline',  '' from public.invitation_types where slug = 'invitation_type_b'
union all
select id, 'body',         '' from public.invitation_types where slug = 'invitation_type_b'
union all
select id, 'date_label',   '' from public.invitation_types where slug = 'invitation_type_b'
union all
select id, 'venue_name',   '' from public.invitation_types where slug = 'invitation_type_b'
union all
select id, 'venue_address', '' from public.invitation_types where slug = 'invitation_type_b'
union all
select id, 'rsvp_url',     '' from public.invitation_types where slug = 'invitation_type_b'
on conflict (invitation_type_id, key) do nothing;
