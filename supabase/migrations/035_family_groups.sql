-- ── 035: family_groups entity + guest linkage ────────────────────────────────

CREATE TABLE IF NOT EXISTS public.family_groups (
  id          uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  name        text        NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS family_groups_name_unique
  ON public.family_groups (lower(trim(name)));

CREATE TRIGGER trg_family_groups_updated_at
  BEFORE UPDATE ON public.family_groups
  FOR EACH ROW EXECUTE PROCEDURE public.set_updated_at();

ALTER TABLE public.guests
  ADD COLUMN IF NOT EXISTS family_group_id uuid
    REFERENCES public.family_groups (id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS is_family_primary boolean NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS idx_guests_family_group_id
  ON public.guests (family_group_id)
  WHERE family_group_id IS NOT NULL;

-- Backfill from legacy family_group text column
INSERT INTO public.family_groups (name)
SELECT DISTINCT trim(g.family_group)
FROM public.guests g
WHERE g.family_group IS NOT NULL
  AND trim(g.family_group) <> ''
  AND NOT EXISTS (
    SELECT 1
    FROM public.family_groups fg
    WHERE lower(trim(fg.name)) = lower(trim(g.family_group))
  );

UPDATE public.guests g
SET family_group_id = fg.id
FROM public.family_groups fg
WHERE g.family_group IS NOT NULL
  AND trim(g.family_group) <> ''
  AND lower(trim(fg.name)) = lower(trim(g.family_group))
  AND g.family_group_id IS NULL;

-- One primary per group: prefer credentials, else earliest created
WITH ranked AS (
  SELECT
    g.id,
    ROW_NUMBER() OVER (
      PARTITION BY g.family_group_id
      ORDER BY
        CASE WHEN g.username IS NOT NULL THEN 0 ELSE 1 END,
        CASE WHEN g.credentials_generated_at IS NOT NULL THEN 0 ELSE 1 END,
        g.created_at
    ) AS rn
  FROM public.guests g
  WHERE g.family_group_id IS NOT NULL
    AND g.deleted_at IS NULL
)
UPDATE public.guests g
SET is_family_primary = (r.rn = 1)
FROM ranked r
WHERE g.id = r.id;

ALTER TABLE public.family_groups ENABLE ROW LEVEL SECURITY;

CREATE POLICY "family_groups: admin all"
  ON public.family_groups FOR ALL
  USING (get_my_role() = 'admin')
  WITH CHECK (get_my_role() = 'admin');

CREATE POLICY "family_groups: viewer select own group"
  ON public.family_groups FOR SELECT
  USING (
    get_my_role() = 'viewer'
    AND EXISTS (
      SELECT 1
      FROM public.guests primary_g
      JOIN public.profiles p ON p.id = primary_g.profile_id
      WHERE primary_g.is_family_primary = true
        AND primary_g.family_group_id = family_groups.id
        AND p.user_id = auth.uid()
        AND primary_g.active = true
        AND primary_g.deleted_at IS NULL
    )
  );
