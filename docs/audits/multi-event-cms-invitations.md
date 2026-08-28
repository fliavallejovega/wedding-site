# Auditoría CMS — Invitaciones multi-evento

**Estado:** Documento de referencia (Fase 6). **No se migró** `wedding_content` en este proyecto.

## Clasificación de keys actuales (`wedding_content`)

| Categoría | Keys ejemplo | Scope futuro recomendado |
|-----------|--------------|------------------------|
| Ceremonia / venue | `venue_name`, `venue_address`, `ceremony_time`, `venue_lat`, `venue_lng` | **Por evento** (overlay sobre type A) |
| Narrativa compartida | `story_*`, `hero_*`, `couple_photo` | **Global** (pareja / marca) |
| Itinerario día | `itinerary` | **Por evento** o global con secciones |
| Dress code | `dress_code_*` | **Por evento** si difiere Civil vs Religiosa |
| Regalos / notas | `gift_*`, `notes` | **Global** o por evento según producto |
| Guest Experience | `gx_*`, `guest_experience_enabled` | **Global** (Type A) hasta decisión de producto |
| Template B party | `party_*`, `reception_*` | **Mantener** en overlay type B — **no** mapear a Civil |

## Semántica `reception_*` (intocable)

Las columnas y keys `reception_rsvp_status`, `reception_attendees`, `party_*` pertenecen al **Template B — fiesta exclusiva**. No deben reinterpretarse como evento Civil ni migrarse automáticamente.

## Opciones de arquitectura CMS (post-auditoría)

1. **Overlay por evento** (`wedding_event_content` tabla nueva) — keys por `wedding_event_id` + merge en runtime.
2. **Duplicar invitation types** — alto coste de mantenimiento; descartado.
3. **Secciones JSON en `wedding_content`** — un key por evento; requiere normalizer.

**Stub actual:** [`lib/invitation/wedding-event-content.types.ts`](../lib/invitation/wedding-event-content.types.ts) con resolver no-op.

## Rutas CMS (actualizado)

- `/admin/content` — hub por evento (Religiosa, Civil); sin tarjetas de plantilla sueltas.
- `/admin/content/event/religious` — invitación compartida (Type A), detalles religiosa, **fiesta privada (Type B)**, galerías.
- `/admin/content/event/civil` — invitación compartida (Type A), detalles civil, galería del evento.
- `/admin/content/invitation_type_a` → redirect a Religiosa `#invitacion-compartida`.
- `/admin/content/invitation_type_b` → redirect a Religiosa `#fiesta-privada`.

## Viewer

- Preset **memories**: bloque Fiesta (`reception_*`) solo para `invitation_type_b`.
- Type A (default): `EventDetailsSection` no muestra recepción/fiesta en variant `a`.

## Rutas públicas

- `/invite` — **sin cambio de URL**. RSVP multi-evento usa bloques apilados según `guest_event_participation`.
- Contenido visual sigue siendo el de `invitation_type_a` / merge type B hasta CMS por evento.

## Checklist antes de migrar CMS

- [ ] Inventario completo de keys en producción
- [ ] Decisión global vs per-event por key
- [ ] Diseño de merge: `normalizeInvitationContent` + `WeddingEventContentResolver`
- [ ] Preview admin por evento
- [ ] No eliminar templates A/B ni `wedding_content` legacy
