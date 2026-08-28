-- ============================================================
-- Seating multi-event: backfill primary + composite unique
-- Migration: 027_seating_multi_event.sql
-- ============================================================

-- Backfill wedding_tables → primary event
UPDATE public.wedding_tables wt
SET wedding_event_id = pe.id
FROM public.wedding_events pe
WHERE pe.is_primary = true
  AND wt.wedding_event_id IS NULL;

-- Backfill table_assignments → primary event
UPDATE public.table_assignments ta
SET wedding_event_id = pe.id
FROM public.wedding_events pe
WHERE pe.is_primary = true
  AND ta.wedding_event_id IS NULL;

-- Drop legacy single-guest unique constraint
ALTER TABLE public.table_assignments
  DROP CONSTRAINT IF EXISTS table_assignments_guest_id_key;

-- Composite unique: one assignment per guest per event
CREATE UNIQUE INDEX IF NOT EXISTS table_assignments_guest_event_unique
  ON public.table_assignments (guest_id, wedding_event_id);

-- Timeline backfill → primary only
UPDATE public.wedding_timeline_events te
SET wedding_event_id = pe.id
FROM public.wedding_events pe
WHERE pe.is_primary = true
  AND te.wedding_event_id IS NULL;

-- Budget / ops backfill → primary (NULL reserved for shared later)
UPDATE public.wedding_budget_items bi
SET wedding_event_id = pe.id
FROM public.wedding_events pe
WHERE pe.is_primary = true
  AND bi.wedding_event_id IS NULL;

UPDATE public.wedding_payments p
SET wedding_event_id = pe.id
FROM public.wedding_events pe
WHERE pe.is_primary = true
  AND p.wedding_event_id IS NULL;

UPDATE public.wedding_purchases pu
SET wedding_event_id = pe.id
FROM public.wedding_events pe
WHERE pe.is_primary = true
  AND pu.wedding_event_id IS NULL;

UPDATE public.wedding_vendors v
SET wedding_event_id = pe.id
FROM public.wedding_events pe
WHERE pe.is_primary = true
  AND v.wedding_event_id IS NULL;

UPDATE public.wedding_tasks t
SET wedding_event_id = pe.id
FROM public.wedding_events pe
WHERE pe.is_primary = true
  AND t.wedding_event_id IS NULL;

UPDATE public.wedding_documents d
SET wedding_event_id = pe.id
FROM public.wedding_events pe
WHERE pe.is_primary = true
  AND d.wedding_event_id IS NULL;

UPDATE public.wedding_notes n
SET wedding_event_id = pe.id
FROM public.wedding_events pe
WHERE pe.is_primary = true
  AND n.wedding_event_id IS NULL;
