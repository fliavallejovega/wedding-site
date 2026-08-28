# Activación — Multi-evento (`MULTI_EVENT_WEDDING_ENABLED`)

## Pre-requisitos

1. Aplicar migraciones en Supabase, en orden:
   - `026_wedding_events_and_participation.sql`
   - `027_seating_multi_event.sql`
   - `028_event_time_and_viewer_rls.sql` — `event_time` + RLS de lectura para invitados.
   - `029_event_content_and_photos.sql` — CMS por evento (`wedding_event_content`) + galerías (`wedding_event_photos`).
   - `030_event_analytics.sql` — tracking por evento (`event_analytics`).
2. Abrir **Admin → Boda → Eventos → Reporte pre-activación** (`/admin/wedding/events/migration-report`).
3. Verificar que **todos los checks están en verde** (`canActivate: true`). Los checks ahora incluyen, además de invitados/RSVP/seating/timeline:
   - `civil_participation_empty`, `civil_wedding_event_content_empty`, `civil_wedding_event_photos_empty`, `civil_event_analytics_empty` → **Civil debe iniciar vacío**.
   - Si una tabla `wedding_event_content` / `wedding_event_photos` / `event_analytics` está ausente, el check falla con un hint para aplicar las migraciones 029/030.
4. Si hay diferencias → **ABORTAR** activación y corregir datos antes de continuar.

## Activación en staging

```bash
# .env.local o Vercel Preview
MULTI_EVENT_WEDDING_ENABLED=true
```

Redesplegar y ejecutar smoke tests:

| Área | Flag `false` | Flag `true` |
|------|--------------|-------------|
| `/invite` | RSVP único (legacy) | Un bloque RSVP por evento con `invited=true` |
| `/admin/rsvp` | Columnas legacy | Matriz por evento |
| `/admin/guests/religious` | N/A (ruta trata como guest id o redirect) | Lista filtrada por participación |
| `/admin/wedding/religious/*` | Redirect a rutas legacy | Dashboard, timeline, seating, RSVP por evento |
| Civil | — | Vacío operativamente tras migración |

## Activación en producción

1. Reporte verde en entorno de producción (mismas migraciones aplicadas).
2. `MULTI_EVENT_WEDDING_ENABLED=true` en Vercel **solo tras reporte verde**.
3. `npx vercel deploy --prod --force` si cambias env vars.
4. Revisar reporte post-deploy.

## Rollback

```bash
MULTI_EVENT_WEDDING_ENABLED=false
```

Dual-read mantiene columnas legacy en `guests`; no se pierden datos. Participación en `guest_event_participation` permanece para reactivación.

## Criterios de éxito (smoke)

- [ ] Invitado solo Religiosa: vista directa del evento (sin tabs) en `/invite`
- [ ] Invitado Religiosa + Civil: **tabs** (Religiosa | Civil) que cambian detalles + RSVP
- [ ] RSVP Civil no sincroniza `guests.invitation_status` (solo primario sincroniza)
- [ ] Seating Religiosa muestra mesas históricas; Civil vacío
- [ ] Dashboard General muestra comparativa Religiosa vs Civil (RSVP + tracking)
- [ ] **CMS por evento** (`/admin/content/event/<slug>`): editar venue/hora de Civil no altera Religiosa ni Type A; vacío hereda global
- [ ] **Galería por evento**: Civil sin fotos cae a la galería global
- [ ] **Preview admin** (`/admin/invitations/preview/<tipo>?event=<slug>`) refleja el overlay del evento
- [ ] **Tracking**: abrir un evento registra `visit`; click de ubicación registra `location_click`; enviar RSVP registra `rsvp_sent`; el dashboard del evento muestra los conteos; Civil arranca en 0

## Decisión UX (invitado a varios eventos)

Patrón elegido: **tabs por evento** (Religiosa | Civil). Cada tab muestra countdown, detalles, itinerario, dress code y RSVP resueltos con el contenido de ESE evento (overlay por evento sobre Type A). Con un solo evento invitado no se muestran tabs. Ref: `components/invitations/sections/multi-event-tabs.tsx`, `per-event-sections.tsx`.
