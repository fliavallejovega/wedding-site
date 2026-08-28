-- 048_bingo.sql
-- Photo Bingo: challenge content + guest completions tracking

-- ── bingo_challenges ──────────────────────────────────────────────────────────
CREATE TABLE public.bingo_challenges (
  id          uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  page_number int         NOT NULL CHECK (page_number BETWEEN 1 AND 3),
  position    int         NOT NULL CHECK (position BETWEEN 1 AND 9),
  text        text        NOT NULL DEFAULT '',
  is_active   boolean     NOT NULL DEFAULT true,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (page_number, position)
);

-- ── bingo_completions ─────────────────────────────────────────────────────────
CREATE TABLE public.bingo_completions (
  id               uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  guest_id         uuid        NOT NULL,
  guest_name       text        NOT NULL DEFAULT '',
  challenge_id     uuid        NOT NULL REFERENCES public.bingo_challenges(id) ON DELETE CASCADE,
  photo_url        text,
  gallery_image_id uuid,
  completed_at     timestamptz NOT NULL DEFAULT now(),
  UNIQUE (guest_id, challenge_id)
);

-- ── source column on gallery_images ──────────────────────────────────────────
ALTER TABLE public.gallery_images
  ADD COLUMN IF NOT EXISTS source text NOT NULL DEFAULT 'gallery'
  CHECK (source IN ('gallery', 'bingo'));

-- ── Row Level Security ────────────────────────────────────────────────────────
ALTER TABLE public.bingo_challenges  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bingo_completions ENABLE ROW LEVEL SECURITY;

-- Any authenticated user can read challenges
CREATE POLICY "bingo_challenges_read" ON public.bingo_challenges
  FOR SELECT TO authenticated USING (true);

-- Any authenticated user can read completions (leaderboard)
CREATE POLICY "bingo_completions_read" ON public.bingo_completions
  FOR SELECT TO authenticated USING (true);

-- Any authenticated user can submit a completion
CREATE POLICY "bingo_completions_insert" ON public.bingo_completions
  FOR INSERT TO authenticated WITH CHECK (true);

-- ── Seed 27 challenges (3 pages × 9) ─────────────────────────────────────────
INSERT INTO public.bingo_challenges (page_number, position, text) VALUES
-- Cartón 1: Los Novios
(1, 1, 'Foto con los anillos en la mano'),
(1, 2, 'Foto del novio llorando de emoción'),
(1, 3, 'Selfie con la novia antes del altar'),
(1, 4, 'Foto del primer beso oficial'),
(1, 5, 'Foto con el ramo de flores'),
(1, 6, 'Brindis junto a los novios'),
(1, 7, 'Foto con el pastel de bodas'),
(1, 8, 'Foto en el carro de los novios'),
(1, 9, 'Foto bajo las luces del salón'),
-- Cartón 2: La Familia
(2, 1, 'Foto con el abuelo o abuela bailando'),
(2, 2, 'Foto con el niño más pequeño de la boda'),
(2, 3, 'Foto con alguien embarazada en la boda'),
(2, 4, 'Foto con los papás de los novios juntos'),
(2, 5, 'Foto de alguien llorando de emoción'),
(2, 6, 'Foto con todos los hermanos o primos'),
(2, 7, 'Foto del brindis familiar en voz alta'),
(2, 8, 'Foto de grupo familiar espontánea'),
(2, 9, 'Foto de un abrazo muy apretado'),
-- Cartón 3: La Fiesta
(3, 1, 'Foto bailando en la pista'),
(3, 2, 'Foto con el plato de comida más elegante'),
(3, 3, 'Video cantando la canción favorita de la noche'),
(3, 4, 'Foto tirando confeti o globos al aire'),
(3, 5, 'Selfie en el open bar'),
(3, 6, 'Foto imitando el baile de los novios'),
(3, 7, 'Foto del momento más divertido de la noche'),
(3, 8, 'Foto del salón decorado de noche'),
(3, 9, 'Foto entregando o recibiendo el regalo');
