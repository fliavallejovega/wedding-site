-- ── 064: la Tabla de Honor no se actualizaba en vivo ─────────────────────────
--
-- mem-hub-bingo.tsx se suscribe a postgres_changes sobre bingo_completions
-- para mover el ranking en tiempo real (y pinta un indicador "En Vivo"), pero
-- la tabla nunca se añadió a la publicación de Realtime: la 044 solo añadió
-- gallery_images. Sin estar en la publicación, Postgres no emite eventos WAL
-- de esa tabla y la suscripción no recibe absolutamente nada.
--
-- La RLS ya estaba bien: 048 crea "bingo_completions_read" para authenticated,
-- que es lo que Realtime evalúa por suscriptor.
--
-- Aditiva y reversible: no toca datos ni políticas.

do $$
begin
  if not exists (
    select 1
    from   pg_publication_tables
    where  pubname     = 'supabase_realtime'
      and  schemaname  = 'public'
      and  tablename   = 'bingo_completions'
  ) then
    alter publication supabase_realtime add table public.bingo_completions;
  end if;
end
$$;
