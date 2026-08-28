-- ── 044: galería en tiempo real con separación por tier ─────────────────────
-- gallery_tier 'a' = pública todo el día; 'b' = privada después de las 8 PM
-- Solo invitados tipo B ven el tier B.

ALTER TABLE public.gallery_images
  ADD COLUMN IF NOT EXISTS gallery_tier text NOT NULL DEFAULT 'a'
  CHECK (gallery_tier IN ('a', 'b'));

-- Activar Supabase Realtime en gallery_images para suscripciones de cliente
ALTER PUBLICATION supabase_realtime ADD TABLE gallery_images;
