-- Remove orphan empty audio_url on invitation_type_b (seeded by 004 for all types).
-- That row overwrote type A ceremony audio in merge; CMS B never persists this key.

delete from public.wedding_content
where key = 'audio_url'
  and trim(value) = ''
  and invitation_type_id = (
    select id from public.invitation_types where slug = 'invitation_type_b' limit 1
  );
