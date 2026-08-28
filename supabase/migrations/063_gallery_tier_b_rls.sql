-- ── 063: cerrar la fuga de fotos del Party Mode (gallery_tier = 'b') ─────────
--
-- Problema: la política "authenticated can read approved" dejaba leer TODAS las
-- fotos aprobadas a cualquier invitado autenticado, sin mirar gallery_tier. El
-- filtro por tier vivía solo en el servidor (fetchGuestHubGallery) y en el
-- cliente (mem-hub-gallery), así que:
--   1. Un invitado tipo A recibía las filas tier 'b' por Realtime (postgres_changes
--      respeta RLS) y solo las descartaba en JS.
--   2. Cualquiera con la anon key podía consultar gallery_tier = 'b' directamente.
--
-- Esta migración es aditiva en datos (no borra filas) y solo endurece lectura.

-- Helper: ¿el usuario actual es un invitado de tipo B?
create or replace function public.is_type_b_guest()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from   public.guests           g
    join   public.profiles         p  on p.id = g.profile_id
    join   public.invitation_types it on it.id = g.invitation_type_id
    where  p.user_id    = auth.uid()
      and  g.active     = true
      and  g.deleted_at is null
      and  it.slug      = 'invitation_type_b'
  );
$$;

comment on function public.is_type_b_guest() is
  'true si auth.uid() corresponde a un invitado activo con invitation_type_b. Usado por las políticas de gallery_images para el tier b (Party Mode).';

-- Lectura autenticada: el tier 'b' solo para invitados tipo B (y admins).
drop policy if exists "gallery_images: authenticated can read approved"
  on public.gallery_images;

create policy "gallery_images: authenticated can read approved"
  on public.gallery_images for select
  using (
    status = 'approved'
    and auth.uid() is not null
    and (
      gallery_tier <> 'b'
      or public.is_type_b_guest()
      or public.get_my_role() = 'admin'
    )
  );

-- Lectura pública (galería pública abierta): nunca expone el tier 'b'.
drop policy if exists "gallery_images: public can read approved when public gallery enabled"
  on public.gallery_images;

create policy "gallery_images: public can read approved when public gallery enabled"
  on public.gallery_images for select
  using (
    status = 'approved'
    and gallery_tier = 'a'
    and public.get_setting('public_gallery_enabled') = 'true'
  );

-- Nota: "gallery_images: uploader can read own" y "gallery_images: admin full access"
-- se dejan intactas — un invitado sigue viendo sus propias fotos (incluidas las
-- pendientes de moderación) y el admin conserva acceso total.

-- Índice para el filtro tier+evento que usa el hub.
create index if not exists idx_gallery_tier_event_created
  on public.gallery_images (gallery_tier, wedding_event_id, created_at desc);
