-- Optional original filename for admin uploads (e.g. MP3 music)
alter table public.cms_media
  add column if not exists original_filename text;

comment on column public.cms_media.original_filename is 'Original client filename at upload time';
