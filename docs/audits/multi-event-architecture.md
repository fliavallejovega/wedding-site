# Auditoría — Arquitectura Multi‑Evento (Religiosa + Civil)

**Estado:** Fase 0 (auditoría obligatoria del RFC). Documento de referencia previo a implementación.
**Fecha:** 2026‑06‑18.
**Alcance:** soportar múltiples eventos dentro de una misma boda (caso inicial Religiosa + Civil), cada uno independiente, **sin migraciones destructivas** y **sin romper compatibilidad** (flag OFF = comportamiento actual).
**Regla rectora:** **ADDITIVE‑ONLY**. No borrar datos/columnas/tablas. No reinterpretar `reception_*` como Civil. Civil inicia vacío.

> **Hallazgo principal:** ~⅔ del RFC **ya está implementado** por trabajo previo (migraciones 026/027, `lib/wedding-events/*`, rutas `[eventSlug]`, reporte de migración, dual‑read RSVP). Este documento mapea lo existente vs lo pedido y define las brechas restantes. Complementa a [`multi-event-cms-invitations.md`](multi-event-cms-invitations.md) y [`../activation/multi-event-wedding.md`](../activation/multi-event-wedding.md).

---

## 1. Modelo objetivo (separación de conceptos)

```
Wedding
├── Religious Event  (wedding_events.slug='religious', is_primary=true)
└── Civil Event      (wedding_events.slug='civil',     is_primary=false, vacío)

Templates (ORTOGONAL a eventos)
├── Type A  (invitation_types.slug='invitation_type_a')
└── Type B  (invitation_types.slug='invitation_type_b')

Contenido
├── Global       (wedding_content sobre Type A: narrativa, hero, guest experience)
├── Por evento   (wedding_event_content: venue, fecha, hora, mapa, dress code, itinerario, galería)
└── Template B    (reception_* / party_* — fiesta exclusiva, NO es Civil)
```

Un evento puede usar cualquier plantilla (Religious+A, Religious+B, Civil+A, Civil+B) **sin duplicar CMS**. Plantilla = forma visual; Evento = ocasión con su logística y RSVP.

---

## 2. Inventario de esquema existente vs RFC

### 2.1 `wedding_events` — EXISTE (migración 026)
Columnas: `id, slug (UNIQUE), name, description, event_type (default 'other'), event_date, venue_name, venue_address, venue_latitude, venue_longitude, sort_order, is_primary, is_active, created_at, updated_at`.
- Índice parcial `wedding_events_one_primary_idx` → garantiza **un solo** `is_primary=true`.
- **Sin CHECK** sobre `event_type` → extensible a futuros eventos. ✓ Cumple RFC.
- Seed idempotente: `('religious','Religiosa','ceremony',0,true,true)`, `('civil','Civil','civil',1,false,true)`. ✓
- **Brecha #1:** falta `event_time`. RFC lo lista como requerido.

### 2.2 `guest_event_participation` — EXISTE (migración 026)
Columnas: `id, guest_id (FK CASCADE), wedding_event_id (FK CASCADE), invited (default true), max_attendees, rsvp_status CHECK(pending|confirmed|declined), number_of_attendees, confirmation_notes, confirmed_at, declined_at, created_at, updated_at`.
- `UNIQUE(guest_id, wedding_event_id)` ✓. CHECKs de no‑negatividad y `<= max_attendees`.
- Backfill al **primary únicamente** (CROSS JOIN con `is_primary=true`, copiando `invitation_status`→`rsvp_status`). ✓ Religiosa hereda histórico; Civil vacío.
- Cubre los 4 casos del RFC (solo Religiosa / solo Civil / ambos / ninguno). ✓ **Sin brechas de columnas.**

### 2.3 `guests` — EXISTE (con RSVP legacy)
Contiene RSVP legacy (`invitation_status, number_of_attendees, max_attendees, confirmation_notes, confirmed_at, declined_at`) **y** RSVP de recepción Template B (`reception_rsvp_status, reception_attendees, reception_confirmed_at, reception_declined_at`).
- **Brecha #4 (no acción destructiva):** el RFC prohíbe **añadir** columnas RSVP por evento en `guests`. No se añadirán; la fuente de verdad multi‑evento es `guest_event_participation`. Las columnas legacy **se conservan** para compatibilidad con flag OFF (dual‑read). `reception_*` permanece como Template B — **NO** se reinterpreta como Civil.

### 2.4 CMS — parcialmente existente
- `wedding_content (invitation_type_id, key, value, UNIQUE(invitation_type_id,key))` — EXISTE, **scope por plantilla**, no por evento.
- `invitation_photos (invitation_type_id, url, caption, display_order)` — EXISTE, por plantilla.
- `invitation_types (slug CHECK(invitation_type_a|invitation_type_b), ...)` — EXISTE.
- **Brecha #2:** `wedding_event_content` **no existe**. Resolver `lib/invitation/wedding-event-content.types.ts` es **no‑op** (`getEventContent → null`).
- **Brecha #3:** `wedding_event_photos` **no existe**.

### 2.5 Seating — EXISTE y event‑scoped
- `wedding_tables` + `table_assignments` con `wedding_event_id` (nullable, añadido en 026, backfilled a primary en 027).
- Migración 027 reemplaza `UNIQUE(guest_id)` por índice único `(guest_id, wedding_event_id)` → un invitado puede tener asiento Religioso **y** Civil. ✓ Cumple RFC.
- **Brecha #6 (riesgo, no acción destructiva):** `wedding_event_id` es nullable; una inserción que omita el evento evade la unicidad. Mitigación: la app **siempre** resuelve evento (`resolveSeatingEventId` → primary por defecto). No se forzará NOT NULL (sería semi‑destructivo); se refuerza en capa de aplicación.

### 2.6 Módulos operativos — event‑scoped por columna
`wedding_timeline_events, wedding_budget_items, wedding_payments, wedding_purchases, wedding_vendors, wedding_tasks, wedding_documents, wedding_notes` recibieron `wedding_event_id` (nullable, backfilled a primary). Timeline ya filtra por evento en rutas `[eventSlug]`. Presupuesto admite `null` (ítems compartidos) → soporta "presupuesto compartido" del RFC.

### 2.7 `site_settings` — global
Pares clave/valor globales (countdown `wedding_date`, colores, fuentes, temas A/B, gallery flags). No scope por evento. Countdown/colores por evento se resolverán vía `wedding_event_content` (overlay), no aquí.

### 2.8 Tracking/analytics — NO EXISTE
**Brecha #8:** ninguna tabla de visitas/clicks/shares. Subsistema nuevo (Fase 5).

---

## 3. Inventario de capa de aplicación (existente)

`lib/feature-flags/multi-event-wedding.ts` → `isMultiEventWeddingEnabled()` lee `MULTI_EVENT_WEDDING_ENABLED === "true"` (default OFF). Consumido en ~26 sitios.

`lib/wedding-events/`:
- `queries.ts` — `getWeddingEvents`, `getWeddingEventsAdmin`, `getPrimaryEvent`, `getEventBySlug`, `getEventById`, `isMultiEventSchemaReady`. Degradación elegante si faltan migraciones (`schema.ts`).
- `resolve-participation.ts` — `resolveParticipationRsvp(...)`: **dual‑read**. Flag OFF → solo legacy del primary. Flag ON → participación si existe; si no y es primary → legacy; resto → no invitado.
- `sync-primary-rsvp.ts` — `syncPrimaryParticipationToGuestLegacy`: **solo el primary** sincroniza de vuelta a `guests.*`. Civil nunca toca `guests`.
- `seed-participation.ts`, `parse-participation-form.ts`, `guest-invited.ts`, `resolve-event-slug.ts`, `resolve-seating-event.ts`, `event-scoped-queries.ts` (KPIs RSVP/seating/timeline/budget por evento), `legacy-redirects.ts`, `migration-gate.ts`.
- `migration-gate.ts` — `runMigrationGateReport()` con 8 checks (guests vs participación primary, distribución RSVP, suma confirmados, tablas, asignaciones, timeline, Civil vacío) + `canActivate`.

`modules/guest/actions/rsvp.ts` — `submitEventRsvpAction` (escribe participación; si primary, espeja a `guests`), `submitRsvpAction` (legacy; si flag ON, upsert a participación del primary).

`lib/invitation/` — `merge-wedding-content.ts` (`mergePart1AndTypeBOverlay`, respeta `MUSIC_GLOBAL_KEYS`), `normalize-invitation-content.ts`, `wedding-event-content.types.ts` (**stub no‑op**).

---

## 4. Inventario de UI/rutas (existente)

Event‑scoped funcional: `admin/wedding/[eventSlug]/{dashboard,timeline,day-control,rsvp,seating}`, nav anidado por evento (`wedding-nested-nav.tsx`), `events/migration-report` (comparativa legacy vs Religiosa vs Civil + "ABORTAR ACTIVACIÓN").
Invitación pública: `MultiEventRsvpSections` (bloques RSVP apilados por evento invitado).

**Brechas UI:**
- **#9** `/admin/content` organizado por Type A/B, **no por evento**; editor por evento inexistente.
- `/admin/guests/[eventSlug]` → **stub vacío** (sin `page.tsx`).
- Invitación: detalles (venue/fecha/hora/mapa/itinerario/countdown) **globales**, no por evento; sin **tabs**.
- `/admin/invitations/preview/[slug]` sin selector de evento.
- **#7** rutas legacy sin redirect: `/admin/wedding/seating`, `/admin/rsvp`, `/admin/wedding/rsvp`.

---

## 5. Tabla de contradicciones / brechas (resumen accionable)

| # | Tema | Estado | RFC | Acción (fase) | Destructivo |
|---|------|--------|-----|---------------|-------------|
| 1 | `event_time` | no existe | requerido | ALTER ADD (F1) | No |
| 2 | `wedding_event_content` | no existe; resolver no‑op | overlay por evento | crear + wirear (F2) | No |
| 3 | `wedding_event_photos` | no existe | galerías por evento | crear (F2) | No |
| 4 | RSVP en `guests` | legacy + reception_* | fuente en participación | conservar legacy; NO añadir columnas; documentar | No |
| 5 | RLS viewer | SELECT solo admin en events/participation | invitado lee su evento | policies SELECT additivas (F1) | No |
| 6 | seating event_id nullable | permite duplicado si se omite | unicidad por evento | reforzar en app; NO forzar NOT NULL | No |
| 7 | rutas legacy | **ya resuelto** | ruta canónica por evento | verificado en F4 (ver nota) | No |
| 8 | tracking | sin tablas | tracking por evento | `event_analytics` + cliente (F5) | No |
| 9 | contenido/countdown/mapas público | global | por evento | overlay en render + tabs (F3) | No |

**Sin contradicciones de principio con el RFC:** la arquitectura previa ya respeta "Civil vacío", "reception_* ≠ Civil", "sin CHECK que limite event_type", "additive‑only" y "dual‑read sin pérdida".

**Nota gap #7 (verificado en F4):** la auditoría de UI sobrestimó este punto. En el código real: `/admin/seating`, `/admin/wedding/timeline` y `/admin/wedding/day-control` **ya redirigen** al evento primario bajo flag ON (`legacy-redirects.ts`); `/admin/wedding/seating` y `/admin/wedding/rsvp` **no existen**; `/admin/wedding/dashboard` es el **Dashboard General** (no debe redirigir); `/admin/rsvp` **ya** renderiza la matriz agregada multi‑evento. No se añaden redirects nuevos para no romper comportamiento intencional.

---

## 6. Dependencias y relaciones

```
wedding_events 1───* guest_event_participation *───1 guests
      │                                              │
      ├──* wedding_event_content (F2)                ├── RSVP legacy (compat, dual-read)
      ├──* wedding_event_photos (F2)                 └── reception_* (Template B, intocable)
      ├──* wedding_tables / table_assignments
      ├──* wedding_timeline_events
      ├──* wedding_budget_items (+ null = compartido)
      └──* event_analytics (F5)

invitation_types (A/B) ──* wedding_content / invitation_photos   [plantilla, ortogonal a evento]
```
Resolución de contenido en runtime (F2): **Type A (Part1) → overlay Type B → overlay por‑evento (`wedding_event_content`)**, con fallback a global si la key por‑evento no existe. Clasificación global vs por‑evento según `multi-event-cms-invitations.md`.

---

## 7. Estrategia de migración (additive)

1. **Nunca** `DROP`/`DELETE`/`ALTER ... DROP`. Solo `CREATE TABLE IF NOT EXISTS`, `ADD COLUMN IF NOT EXISTS`, `CREATE POLICY`, `CREATE INDEX IF NOT EXISTS`. Migraciones idempotentes y numeradas (`028+`).
2. **Civil vacío:** sin seed de contenido/fotos/participación para Civil. Religiosa hereda histórico por backfill (ya hecho) y fallback de contenido (runtime), **no** por copia.
3. **Compatibilidad flag OFF:** toda nueva lectura/escritura multi‑evento detrás de `isMultiEventWeddingEnabled()`; con flag OFF, rutas y RSVP legacy intactos.
4. **Tipos:** regenerar `types/database.ts` tras cada migración.
5. **Gate de activación:** no activar el flag en prod hasta `migration-report` verde (conteos legacy == Religiosa exactos; Civil == 0). Si hay diferencia → **ABORTAR**.

---

## 8. Archivos afectados por fase

- **F1:** `supabase/migrations/028_*.sql`, `types/database.ts`.
- **F2:** `028/029_*.sql`, `lib/invitation/wedding-event-content.types.ts`, `lib/invitation/merge-wedding-content.ts`, `lib/invitation/normalize-invitation-content.ts`, `modules/invitation/queries.ts`, nuevas server actions CMS.
- **F3:** `app/(admin)/admin/content/*`, `app/(admin)/admin/guests/[eventSlug]/page.tsx`, `app/(admin)/admin/invitations/preview/[slug]/page.tsx`, `components/invitations/sections/*`, `modules/invitation/components/invitation-type-a.tsx`/`-b.tsx`.
- **F4:** `lib/wedding-events/legacy-redirects.ts`, `app/(admin)/admin/wedding/seating/page.tsx`, `app/(admin)/admin/rsvp/page.tsx`, `app/(admin)/admin/wedding/rsvp/page.tsx`.
- **F5:** `*.sql` (event_analytics), `app/api/track/route.ts`, dashboard (recharts).
- **F6:** `lib/wedding-events/migration-gate.ts`, `docs/activation/multi-event-wedding.md`.

---

## 9. Riesgos

- **RLS viewer mal acotada** → fuga entre invitados/eventos. Mitigación: policies espejo de las existentes (participación propia) + prueba manual por rol.
- **Merge de contenido (3 capas)** puede pisar keys globales. Mitigación: respetar `MUSIC_GLOBAL_KEYS` y la clasificación documentada; fallback explícito.
- **Tracking expone superficie pública** (INSERT desde cliente). Mitigación: endpoint con validación estricta de `guest_id`/evento invitado + rate‑limit básico; RLS de INSERT acotada.
- **`wedding_event_id` nullable** en seating/operativos: confiar en resolución de evento en app; no forzar NOT NULL.

---

## 10. Decisiones de producto (confirmadas)

1. **Tracking:** subsistema completo de analytics ahora (`event_analytics` + instrumentación cliente) además de métricas derivadas de `guest_event_participation`.
2. **CMS por evento:** seguir clasificación de `multi-event-cms-invitations.md` (por‑evento: venue/fecha/hora/mapa/dress code/itinerario/galería; global: narrativa/hero/guest experience; `reception_*`/`party_*` en Type B).
3. **Invitación pública (invitado a ambos):** **tabs por evento** (Religiosa | Civil) que cambian detalles + bloque RSVP. 1 evento → sin tabs.

---

## 10b. Estado de implementación (Fases 1–6)

| Gap | Entregable | Estado |
|-----|-----------|--------|
| #1 | `028`: `event_time` + backfill | ✅ |
| #5 | `028`: RLS SELECT viewer (events + participation) | ✅ |
| #2 | `029`: `wedding_event_content` + overlay runtime (`lib/wedding-events/event-content.ts`) + CMS UI (`/admin/content/event/[slug]`) | ✅ |
| #3 | `029`: `wedding_event_photos` + gestor de galería | ✅ |
| #9 | Invitación pública con **tabs** por evento (`multi-event-tabs.tsx`, `per-event-sections.tsx`); preview `?event=` | ✅ |
| — | `/admin/guests/event/[eventSlug]` (stub resuelto; nav actualizado) | ✅ |
| #7 | Rutas legacy: verificado ya resuelto (ver nota §5) | ✅ |
| #8 | `030`: `event_analytics` + `/api/track` + instrumentación (visit/location_click/rsvp_sent) + dashboards | ✅ |
| #6 | seating `wedding_event_id` nullable: reforzado en app (sin NOT NULL) | ✅ (sin cambio destructivo) |
| #4 | RSVP legacy en `guests` conservado (additive) | ✅ (documentado, no borrado) |
| F6 | `migration-gate`: checks Civil‑vacío para contenido/galerías/analytics | ✅ |

**Migraciones nuevas (additive):** `028_event_time_and_viewer_rls.sql`, `029_event_content_and_photos.sql`, `030_event_analytics.sql`. **Pendiente operativo:** aplicarlas en Supabase y verificar `migration-report` verde antes de activar el flag (ver `../activation/multi-event-wedding.md`).

## 11. Criterios de éxito (verificación)

Build verde (`npm run build`) + `migration-report` verde antes de cada fase. Flag OFF sin regresiones. Flag ON: invitado solo Religiosa ve un evento; invitado a ambos ve tabs con RSVP independientes (Civil **no** sincroniza `guests`); CMS de Civil no altera Religiosa/Type A; Civil arranca vacío en seating/timeline/galería/tracking; conteos legacy == Religiosa exactos o se **aborta** la activación.
