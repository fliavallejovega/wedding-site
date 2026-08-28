-- Re-enlaza invitados con family_group (texto) pero sin family_group_id.
-- Idempotente: seguro ejecutar varias veces.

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

-- Titular por grupo donde aún no hay ninguno
WITH ranked AS (
  SELECT
    g.id,
    ROW_NUMBER() OVER (
      PARTITION BY g.family_group_id
      ORDER BY
        CASE WHEN g.is_family_primary THEN 0 ELSE 1 END,
        CASE WHEN g.username IS NOT NULL THEN 0 ELSE 1 END,
        CASE WHEN g.credentials_generated_at IS NOT NULL THEN 0 ELSE 1 END,
        g.created_at
    ) AS rn
  FROM public.guests g
  WHERE g.family_group_id IS NOT NULL
    AND g.deleted_at IS NULL
    AND NOT EXISTS (
      SELECT 1
      FROM public.guests p
      WHERE p.family_group_id = g.family_group_id
        AND p.is_family_primary = true
        AND p.deleted_at IS NULL
    )
)
UPDATE public.guests g
SET is_family_primary = (r.rn = 1)
FROM ranked r
WHERE g.id = r.id;
