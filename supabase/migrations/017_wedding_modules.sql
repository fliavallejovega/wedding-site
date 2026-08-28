-- ============================================================
-- Wedding Platform — Wedding Management Modules
-- Migration: 017_wedding_modules
-- ============================================================
--
-- Creates all tables for the wedding management suite:
--   budget categories & items, purchases, timeline events,
--   music tracks, playlists, tasks, vendors, payments,
--   documents, notes, day-control event status
--
-- RLS: admin-only access via get_my_role() helper (defined in 001_initial)
-- ============================================================


-- ─── wedding_budget_categories ────────────────────────────────────────────────

create table if not exists public.wedding_budget_categories (
  id          uuid        primary key default uuid_generate_v4(),
  name        text        not null,
  description text,
  color       text        not null default '#6E7B63',
  icon        text,
  sort_order  integer     not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create trigger trg_wedding_budget_categories_updated_at
  before update on public.wedding_budget_categories
  for each row execute procedure public.set_updated_at();


-- ─── wedding_vendors ──────────────────────────────────────────────────────────
-- Defined before budget_items so FK can reference it.

create table if not exists public.wedding_vendors (
  id                    uuid        primary key default uuid_generate_v4(),
  name                  text        not null,
  contact_name          text,
  category              text        not null default 'other',
  phone                 text,
  email                 text,
  website               text,
  instagram             text,
  contract_status       text        not null default 'pending'
                                      check (contract_status in ('pending','sent','signed','cancelled')),
  payment_status        text        not null default 'not_started'
                                      check (payment_status in ('not_started','partial','paid','overdue')),
  total_contract_amount numeric(12,2),
  amount_paid           numeric(12,2) not null default 0,
  remaining_amount      numeric(12,2),
  next_payment_due      date,
  arrival_time          time,
  event_day_contact     text,
  notes                 text,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);

create trigger trg_wedding_vendors_updated_at
  before update on public.wedding_vendors
  for each row execute procedure public.set_updated_at();


-- ─── wedding_budget_items ─────────────────────────────────────────────────────

create table if not exists public.wedding_budget_items (
  id               uuid        primary key default uuid_generate_v4(),
  category_id      uuid        references public.wedding_budget_categories(id) on delete set null,
  name             text        not null,
  description      text,
  estimated_budget numeric(12,2) not null default 0,
  final_cost       numeric(12,2),
  amount_paid      numeric(12,2) not null default 0,
  amount_to_raise  numeric(12,2) not null default 0,
  payment_status   text        not null default 'not_started'
                                 check (payment_status in ('not_started','partial','paid','overdue','cancelled')),
  priority         text        not null default 'medium'
                                 check (priority in ('low','medium','high','critical')),
  vendor_id        uuid        references public.wedding_vendors(id) on delete set null,
  due_date         date,
  paid_at          date,
  notes            text,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create trigger trg_wedding_budget_items_updated_at
  before update on public.wedding_budget_items
  for each row execute procedure public.set_updated_at();


-- ─── wedding_purchases ────────────────────────────────────────────────────────

create table if not exists public.wedding_purchases (
  id                   uuid        primary key default uuid_generate_v4(),
  budget_item_id       uuid        references public.wedding_budget_items(id) on delete set null,
  name                 text        not null,
  description          text,
  category             text        not null default 'other',
  estimated_cost       numeric(12,2),
  final_cost           numeric(12,2),
  quantity             integer     not null default 1,
  purchased_quantity   integer     not null default 0,
  status               text        not null default 'needed'
                                     check (status in ('needed','quoted','ordered','purchased','delivered','cancelled')),
  priority             text        not null default 'medium'
                                     check (priority in ('low','medium','high','critical')),
  needed_by            date,
  store_name           text,
  store_url            text,
  vendor_id            uuid        references public.wedding_vendors(id) on delete set null,
  responsible_person   text,
  notes                text,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);

create trigger trg_wedding_purchases_updated_at
  before update on public.wedding_purchases
  for each row execute procedure public.set_updated_at();


-- ─── wedding_music_tracks ─────────────────────────────────────────────────────

create table if not exists public.wedding_music_tracks (
  id                uuid        primary key default uuid_generate_v4(),
  title             text        not null,
  artist            text,
  version           text,
  usage_context     text        not null default 'other'
                                  check (usage_context in (
                                    'bride_entrance','groom_entrance','parents_entrance',
                                    'wedding_party_entrance','rings','kiss','exit',
                                    'first_dance','dinner','party','background',
                                    'special_moment','other'
                                  )),
  spotify_url       text,
  youtube_url       text,
  file_url          text,
  start_at_seconds  integer,
  fade_in_seconds   integer,
  fade_out_seconds  integer,
  notes             text,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create trigger trg_wedding_music_tracks_updated_at
  before update on public.wedding_music_tracks
  for each row execute procedure public.set_updated_at();


-- ─── wedding_playlists ────────────────────────────────────────────────────────

create table if not exists public.wedding_playlists (
  id            uuid        primary key default uuid_generate_v4(),
  name          text        not null,
  description   text,
  event_section text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create trigger trg_wedding_playlists_updated_at
  before update on public.wedding_playlists
  for each row execute procedure public.set_updated_at();


-- ─── wedding_playlist_tracks ──────────────────────────────────────────────────

create table if not exists public.wedding_playlist_tracks (
  id          uuid        primary key default uuid_generate_v4(),
  playlist_id uuid        not null references public.wedding_playlists(id) on delete cascade,
  track_id    uuid        not null references public.wedding_music_tracks(id) on delete cascade,
  sort_order  integer     not null default 0,
  created_at  timestamptz not null default now()
);


-- ─── wedding_timeline_events ──────────────────────────────────────────────────

create table if not exists public.wedding_timeline_events (
  id                    uuid        primary key default uuid_generate_v4(),
  title                 text        not null,
  description           text,
  event_date            date,
  start_time            time,
  end_time              time,
  duration_minutes      integer,
  location              text,
  event_type            text        not null default 'other'
                                      check (event_type in (
                                        'preparation','ceremony','cocktail','reception',
                                        'dinner','party','photo','video','transport',
                                        'vendor','technical','other'
                                      )),
  responsible_person    text,
  vendor_id             uuid        references public.wedding_vendors(id) on delete set null,
  music_track_id        uuid        references public.wedding_music_tracks(id) on delete set null,
  playlist_id           uuid        references public.wedding_playlists(id) on delete set null,
  cue_type              text        not null default 'none'
                                      check (cue_type in (
                                        'manual','music','lighting','speech',
                                        'entrance','exit','photo','video','none'
                                      )),
  is_critical           boolean     not null default false,
  requires_microphone   boolean     not null default false,
  requires_lighting     boolean     not null default false,
  requires_projector    boolean     not null default false,
  requires_music        boolean     not null default false,
  notes                 text,
  sort_order            integer     not null default 0,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);

create trigger trg_wedding_timeline_events_updated_at
  before update on public.wedding_timeline_events
  for each row execute procedure public.set_updated_at();


-- ─── wedding_tasks ────────────────────────────────────────────────────────────

create table if not exists public.wedding_tasks (
  id                        uuid        primary key default uuid_generate_v4(),
  title                     text        not null,
  description               text,
  category                  text,
  status                    text        not null default 'todo'
                                          check (status in ('todo','in_progress','blocked','done','cancelled')),
  priority                  text        not null default 'medium'
                                          check (priority in ('low','medium','high','critical')),
  due_date                  date,
  assigned_to               text,
  related_vendor_id         uuid        references public.wedding_vendors(id) on delete set null,
  related_budget_item_id    uuid        references public.wedding_budget_items(id) on delete set null,
  related_purchase_id       uuid        references public.wedding_purchases(id) on delete set null,
  related_timeline_event_id uuid        references public.wedding_timeline_events(id) on delete set null,
  completed_at              timestamptz,
  notes                     text,
  created_at                timestamptz not null default now(),
  updated_at                timestamptz not null default now()
);

create trigger trg_wedding_tasks_updated_at
  before update on public.wedding_tasks
  for each row execute procedure public.set_updated_at();


-- ─── wedding_payments ─────────────────────────────────────────────────────────

create table if not exists public.wedding_payments (
  id                uuid        primary key default uuid_generate_v4(),
  budget_item_id    uuid        references public.wedding_budget_items(id) on delete set null,
  vendor_id         uuid        references public.wedding_vendors(id) on delete set null,
  amount            numeric(12,2) not null,
  payment_date      date        not null default current_date,
  payment_method    text        not null default 'transfer',
  reference_number  text,
  receipt_url       text,
  receipt_r2_key    text,
  notes             text,
  created_by        uuid        references auth.users(id) on delete set null,
  created_at        timestamptz not null default now()
);


-- ─── wedding_documents ────────────────────────────────────────────────────────

create table if not exists public.wedding_documents (
  id              uuid        primary key default uuid_generate_v4(),
  title           text        not null,
  description     text,
  document_type   text        not null default 'other'
                                check (document_type in (
                                  'contract','receipt','quote','invoice','image','pdf','other'
                                )),
  file_url        text        not null,
  r2_key          text        not null,
  vendor_id       uuid        references public.wedding_vendors(id) on delete set null,
  budget_item_id  uuid        references public.wedding_budget_items(id) on delete set null,
  uploaded_by     uuid        references auth.users(id) on delete set null,
  created_at      timestamptz not null default now()
);


-- ─── wedding_notes ────────────────────────────────────────────────────────────

create table if not exists public.wedding_notes (
  id          uuid        primary key default uuid_generate_v4(),
  title       text        not null,
  body        text        not null default '',
  category    text,
  pinned      boolean     not null default false,
  created_by  uuid        references auth.users(id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create trigger trg_wedding_notes_updated_at
  before update on public.wedding_notes
  for each row execute procedure public.set_updated_at();


-- ─── wedding_day_event_status ─────────────────────────────────────────────────

create table if not exists public.wedding_day_event_status (
  id                  uuid        primary key default uuid_generate_v4(),
  timeline_event_id   uuid        not null references public.wedding_timeline_events(id) on delete cascade,
  status              text        not null default 'pending'
                                    check (status in ('pending','active','completed','delayed','skipped')),
  actual_start_time   timestamptz,
  actual_end_time     timestamptz,
  delay_minutes       integer     not null default 0,
  notes               text,
  updated_by          uuid        references auth.users(id) on delete set null,
  updated_at          timestamptz not null default now(),
  constraint uq_day_status_event unique (timeline_event_id)
);

create trigger trg_wedding_day_event_status_updated_at
  before update on public.wedding_day_event_status
  for each row execute procedure public.set_updated_at();


-- ─── Indexes ─────────────────────────────────────────────────────────────────

create index if not exists idx_wedding_budget_items_category
  on public.wedding_budget_items(category_id);

create index if not exists idx_wedding_budget_items_vendor
  on public.wedding_budget_items(vendor_id);

create index if not exists idx_wedding_budget_items_status
  on public.wedding_budget_items(payment_status);

create index if not exists idx_wedding_purchases_status
  on public.wedding_purchases(status);

create index if not exists idx_wedding_purchases_priority
  on public.wedding_purchases(priority);

create index if not exists idx_wedding_timeline_events_date
  on public.wedding_timeline_events(event_date, start_time);

create index if not exists idx_wedding_timeline_events_sort
  on public.wedding_timeline_events(sort_order);

create index if not exists idx_wedding_tasks_status
  on public.wedding_tasks(status);

create index if not exists idx_wedding_tasks_due_date
  on public.wedding_tasks(due_date);

create index if not exists idx_wedding_payments_date
  on public.wedding_payments(payment_date);

create index if not exists idx_wedding_notes_pinned
  on public.wedding_notes(pinned, created_at desc);

create index if not exists idx_wedding_day_status_event
  on public.wedding_day_event_status(timeline_event_id);


-- ─── Row Level Security ───────────────────────────────────────────────────────

alter table public.wedding_budget_categories  enable row level security;
alter table public.wedding_budget_items        enable row level security;
alter table public.wedding_vendors             enable row level security;
alter table public.wedding_purchases           enable row level security;
alter table public.wedding_music_tracks        enable row level security;
alter table public.wedding_playlists           enable row level security;
alter table public.wedding_playlist_tracks     enable row level security;
alter table public.wedding_timeline_events     enable row level security;
alter table public.wedding_tasks               enable row level security;
alter table public.wedding_payments            enable row level security;
alter table public.wedding_documents           enable row level security;
alter table public.wedding_notes               enable row level security;
alter table public.wedding_day_event_status    enable row level security;


-- Admin-only policies

create policy "wedding_budget_categories: admin full access"
  on public.wedding_budget_categories for all
  using (public.get_my_role() = 'admin');

create policy "wedding_budget_items: admin full access"
  on public.wedding_budget_items for all
  using (public.get_my_role() = 'admin');

create policy "wedding_vendors: admin full access"
  on public.wedding_vendors for all
  using (public.get_my_role() = 'admin');

create policy "wedding_purchases: admin full access"
  on public.wedding_purchases for all
  using (public.get_my_role() = 'admin');

create policy "wedding_music_tracks: admin full access"
  on public.wedding_music_tracks for all
  using (public.get_my_role() = 'admin');

create policy "wedding_playlists: admin full access"
  on public.wedding_playlists for all
  using (public.get_my_role() = 'admin');

create policy "wedding_playlist_tracks: admin full access"
  on public.wedding_playlist_tracks for all
  using (public.get_my_role() = 'admin');

create policy "wedding_timeline_events: admin full access"
  on public.wedding_timeline_events for all
  using (public.get_my_role() = 'admin');

create policy "wedding_tasks: admin full access"
  on public.wedding_tasks for all
  using (public.get_my_role() = 'admin');

create policy "wedding_payments: admin full access"
  on public.wedding_payments for all
  using (public.get_my_role() = 'admin');

create policy "wedding_documents: admin full access"
  on public.wedding_documents for all
  using (public.get_my_role() = 'admin');

create policy "wedding_notes: admin full access"
  on public.wedding_notes for all
  using (public.get_my_role() = 'admin');

create policy "wedding_day_event_status: admin full access"
  on public.wedding_day_event_status for all
  using (public.get_my_role() = 'admin');


-- ─── Seed: Budget Categories ──────────────────────────────────────────────────

insert into public.wedding_budget_categories (name, color, sort_order) values
  ('Ceremonia',              '#6E7B63', 1),
  ('Recepción',              '#7A8C6E', 2),
  ('Comida y Bebida',        '#8C7A6E', 3),
  ('Pastel',                 '#C4A882', 4),
  ('Decoración',             '#96A493', 5),
  ('Flores',                 '#A8B99A', 6),
  ('Fotografía',             '#545454', 7),
  ('Video',                  '#6B6B6B', 8),
  ('Música Ceremonia',       '#8E7D62', 9),
  ('DJ / Rumba',             '#A0522D', 10),
  ('Vestido Novia',          '#D4B8A0', 11),
  ('Traje Novio',            '#8B7355', 12),
  ('Maquillaje y Peinado',   '#C9A98A', 13),
  ('Anillos',                '#B8860B', 14),
  ('Invitaciones',           '#A49C90', 15),
  ('Transporte',             '#708090', 16),
  ('Hospedaje',              '#6B8E9F', 17),
  ('Luna de Miel',           '#5F9EA0', 18),
  ('Coordinación',           '#7B68EE', 19),
  ('Iglesia / Oficiante',    '#8B6914', 20),
  ('Licencias / Trámites',   '#696969', 21),
  ('Regalos / Recuerdos',    '#BC8F8F', 22),
  ('Extras / Emergencia',    '#CD5C5C', 23)
on conflict do nothing;


-- ─── Seed: Tasks ──────────────────────────────────────────────────────────────

insert into public.wedding_tasks (title, category, priority, status) values
  ('Confirmar lugar de la ceremonia',        'Logística',   'critical', 'todo'),
  ('Confirmar recepción / salón',            'Logística',   'critical', 'todo'),
  ('Definir lista de invitados',             'Invitados',   'critical', 'todo'),
  ('Enviar invitaciones',                    'Invitados',   'high',     'todo'),
  ('Confirmar menú con catering',            'Comida',      'high',     'todo'),
  ('Confirmar música ceremonia',             'Música',      'high',     'todo'),
  ('Confirmar DJ / rumba',                   'Música',      'high',     'todo'),
  ('Comprar anillos',                        'Vestimenta',  'critical', 'todo'),
  ('Confirmar fotógrafo',                    'Foto/Video',  'critical', 'todo'),
  ('Confirmar videógrafo',                   'Foto/Video',  'high',     'todo'),
  ('Definir seating chart',                  'Logística',   'high',     'todo'),
  ('Confirmar transporte',                   'Logística',   'medium',   'todo'),
  ('Preparar votos',                         'Ceremonia',   'high',     'todo'),
  ('Confirmar maquillaje y peinado',         'Belleza',     'high',     'todo'),
  ('Confirmar vestido de novia',             'Vestimenta',  'critical', 'todo'),
  ('Confirmar traje del novio',              'Vestimenta',  'high',     'todo'),
  ('Preparar timeline final',                'Coordinación','critical', 'todo'),
  ('Compartir timeline con proveedores',     'Coordinación','high',     'todo'),
  ('Confirmar coordinador/a de eventos',     'Coordinación','high',     'todo'),
  ('Gestionar trámites legales de la boda',  'Legal',       'critical', 'todo')
on conflict do nothing;
