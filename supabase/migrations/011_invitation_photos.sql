-- ── 011: per-invitation mini-gallery photos ──────────────────────────────────

CREATE TABLE IF NOT EXISTS invitation_photos (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invitation_type_id uuid NOT NULL REFERENCES invitation_types(id) ON DELETE CASCADE,
  url               text NOT NULL,
  caption           text,
  display_order     integer NOT NULL DEFAULT 0,
  created_at        timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS invitation_photos_type_order_idx
  ON invitation_photos (invitation_type_id, display_order);

-- RLS
ALTER TABLE invitation_photos ENABLE ROW LEVEL SECURITY;

CREATE POLICY "admins_all_invitation_photos" ON invitation_photos
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.user_id = auth.uid()
        AND profiles.role = 'admin'
    )
  );

CREATE POLICY "guests_read_invitation_photos" ON invitation_photos
  FOR SELECT USING (true);

-- Seed: example placeholder photos so the UI looks populated from the start
-- These will be replaced by real uploads from the admin.
-- Using placeholder images to demonstrate the layout.
INSERT INTO invitation_photos (invitation_type_id, url, caption, display_order)
SELECT
  it.id,
  photo.url,
  photo.caption,
  photo.ord
FROM invitation_types it
CROSS JOIN (
  VALUES
    ('https://images.unsplash.com/photo-1519225421980-715cb0215aed?w=600&q=80', 'Ceremonia', 0),
    ('https://images.unsplash.com/photo-1537633552985-df8429e8048b?w=600&q=80', 'Los novios', 1),
    ('https://images.unsplash.com/photo-1511285560929-80b456fea0bc?w=600&q=80', 'Recepción', 2),
    ('https://images.unsplash.com/photo-1465495976277-4387d4b0b4c6?w=600&q=80', 'Detalles', 3),
    ('https://images.unsplash.com/photo-1518621736915-f3b1c41bfd00?w=600&q=80', 'Decoración', 4),
    ('https://images.unsplash.com/photo-1522673607200-164d1b6ce486?w=600&q=80', 'Primera danza', 5)
) AS photo(url, caption, ord)
ON CONFLICT DO NOTHING;
