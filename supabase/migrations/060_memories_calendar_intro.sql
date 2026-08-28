-- Seed calendar intro copy for Memories invitation (Type A), only when missing.

INSERT INTO public.wedding_content (invitation_type_id, key, value)
SELECT it.id, 'memories_calendar_intro', 'Te esperamos para celebrar nuestra boda'
FROM public.invitation_types it
WHERE it.slug = 'invitation_type_a'
  AND NOT EXISTS (
    SELECT 1
    FROM public.wedding_content wc
    WHERE wc.invitation_type_id = it.id
      AND wc.key = 'memories_calendar_intro'
  );
