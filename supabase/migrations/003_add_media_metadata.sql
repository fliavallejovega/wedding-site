-- ============================================================
-- Wedding Platform — Migration 003: Media Metadata Columns
-- ============================================================
-- Adds bucket, width, height to cms_media.
-- Adds width, height to gallery_images.
-- Safe to run on an existing database (IF NOT EXISTS guards).
-- ============================================================

begin;

alter table public.cms_media
  add column if not exists bucket  text,
  add column if not exists width   integer,
  add column if not exists height  integer;

alter table public.gallery_images
  add column if not exists width   integer,
  add column if not exists height  integer;

comment on column public.cms_media.bucket is 'R2 bucket name at upload time';
comment on column public.cms_media.width  is 'Image width in pixels';
comment on column public.cms_media.height is 'Image height in pixels';
comment on column public.gallery_images.width  is 'Image width in pixels';
comment on column public.gallery_images.height is 'Image height in pixels';

commit;
