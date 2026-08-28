-- 050: Party Mode — toggle manual desde admin (reemplaza bloqueo automático 8 PM)

-- Retos de bingo exclusivos del party mode (cartones 4–6)
ALTER TABLE public.bingo_challenges
  ADD COLUMN IF NOT EXISTS party_only boolean NOT NULL DEFAULT false;

ALTER TABLE public.bingo_challenges
  DROP CONSTRAINT IF EXISTS bingo_challenges_page_number_check;

ALTER TABLE public.bingo_challenges
  ADD CONSTRAINT bingo_challenges_page_number_check
  CHECK (page_number BETWEEN 1 AND 6);

-- Seed party challenges por evento (3 cartones × 9 casillas)
INSERT INTO public.bingo_challenges (wedding_event_id, page_number, position, text, party_only, is_active)
SELECT we.id, v.page_number, v.position, v.text, true, true
FROM public.wedding_events we
CROSS JOIN (
  VALUES
    -- Cartón 4: La Pista
    (4, 1, 'Selfie en la pista con alguien nuevo'),
    (4, 2, 'Foto del DJ o la banda en acción'),
    (4, 3, 'Foto de alguien bailando sin parar'),
    (4, 4, 'Foto de tus zapatos después de bailar'),
    (4, 5, 'Foto con el cóctel o shot de la noche'),
    (4, 6, 'Foto del salto más alto en la pista'),
    (4, 7, 'Foto imitando el baile de alguien mayor'),
    (4, 8, 'Foto de grupo bailando en círculo'),
    (4, 9, 'Foto con las luces de la pista de fondo'),
    -- Cartón 5: El Brindis
    (5, 1, 'Foto brindando con los novios'),
    (5, 2, 'Foto del brindis más ruidoso de la mesa'),
    (5, 3, 'Foto con la copa en alto'),
    (5, 4, 'Foto del discurso más emotivo'),
    (5, 5, 'Foto con quien te sentó en la mesa'),
    (5, 6, 'Foto del champagne volando'),
    (5, 7, 'Foto del brindis más divertido'),
    (5, 8, 'Foto con los papás brindando juntos'),
    (5, 9, 'Foto del brindis de medianoche'),
    -- Cartón 6: La Locura
    (6, 1, 'Foto del momento más loco de la noche'),
    (6, 2, 'Foto con el disfraz o accesorio más raro'),
    (6, 3, 'Foto de alguien cantando a gritos'),
    (6, 4, 'Foto del after en la pista vacía'),
    (6, 5, 'Foto con el invitado que más bailó'),
    (6, 6, 'Foto del confeti o serpentinas volando'),
    (6, 7, 'Foto del grupo haciendo pose grupal'),
    (6, 8, 'Foto de la última canción de la fiesta'),
    (6, 9, 'Foto de despedida con los novios')
) AS v(page_number, position, text)
ON CONFLICT (wedding_event_id, page_number, position) DO NOTHING;

-- Config global (off por defecto)
INSERT INTO public.site_settings (key, value)
VALUES ('party_mode_enabled', 'false')
ON CONFLICT (key) DO NOTHING;
