-- 005_gallery_public_uploads.sql
-- Support public (unauthenticated) gallery uploads:
--   1. Make uploader_id nullable (public uploads have no auth session)
--   2. Add uploader_name for identifying anonymous contributors

alter table public.gallery_images
  alter column uploader_id drop not null,
  add column if not exists uploader_name text;
