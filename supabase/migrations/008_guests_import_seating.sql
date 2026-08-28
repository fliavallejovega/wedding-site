-- ── 008: guest import, approval, WhatsApp sessions, seating ─────────────────

-- ── 1. New columns on guests ─────────────────────────────────────────────────

-- We create the import_batches table first so FK reference works
CREATE TABLE IF NOT EXISTS guest_import_batches (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  filename          text NOT NULL,
  total_rows        int  NOT NULL DEFAULT 0,
  valid_rows        int  NOT NULL DEFAULT 0,
  invalid_rows      int  NOT NULL DEFAULT 0,
  duplicate_rows    int  NOT NULL DEFAULT 0,
  bride_side_count  int  NOT NULL DEFAULT 0,
  groom_side_count  int  NOT NULL DEFAULT 0,
  created_by        uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at        timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE guests
  ADD COLUMN IF NOT EXISTS side                     text,
  ADD COLUMN IF NOT EXISTS phone                    text,
  ADD COLUMN IF NOT EXISTS import_batch_id          uuid REFERENCES guest_import_batches(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS approval_status          text NOT NULL DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS approved_at              timestamptz,
  ADD COLUMN IF NOT EXISTS approved_by              uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS invitation_sent_at       timestamptz,
  ADD COLUMN IF NOT EXISTS whatsapp_sent_at         timestamptz,
  ADD COLUMN IF NOT EXISTS credentials_generated_at timestamptz,
  ADD COLUMN IF NOT EXISTS raw_import_data          jsonb,
  ADD COLUMN IF NOT EXISTS import_notes             text;

-- Check constraints
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'guests_side_check'
  ) THEN
    ALTER TABLE guests ADD CONSTRAINT guests_side_check
      CHECK (side IN ('novio', 'novia'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'guests_approval_status_check'
  ) THEN
    ALTER TABLE guests ADD CONSTRAINT guests_approval_status_check
      CHECK (approval_status IN ('pending', 'approved', 'rejected'));
  END IF;
END $$;

-- ── 2. guest_import_errors ────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS guest_import_errors (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_id     uuid NOT NULL REFERENCES guest_import_batches(id) ON DELETE CASCADE,
  row_number   int  NOT NULL,
  field        text,
  message      text NOT NULL,
  raw_data     jsonb,
  created_at   timestamptz NOT NULL DEFAULT now()
);

-- ── 3. invitation_delivery_logs ───────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS invitation_delivery_logs (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  guest_id            uuid NOT NULL REFERENCES guests(id) ON DELETE CASCADE,
  channel             text NOT NULL CHECK (channel IN ('email', 'whatsapp')),
  status              text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'sent', 'failed')),
  provider            text,
  provider_message_id text,
  error_message       text,
  sent_at             timestamptz,
  created_at          timestamptz NOT NULL DEFAULT now()
);

-- ── 4. whatsapp_sessions_config ───────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS whatsapp_sessions_config (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  external_session_id int  NOT NULL,
  name                text NOT NULL,
  phone_number        text,
  api_key             text NOT NULL,
  status              text NOT NULL DEFAULT 'unknown',
  is_default          boolean NOT NULL DEFAULT false,
  created_by          uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now()
);

-- Only one default at a time (partial unique index)
CREATE UNIQUE INDEX IF NOT EXISTS idx_whatsapp_sessions_default
  ON whatsapp_sessions_config (is_default)
  WHERE is_default = true;

-- ── 5. wedding_tables ─────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS wedding_tables (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name         text NOT NULL,
  table_number int,
  shape        text NOT NULL DEFAULT 'round' CHECK (shape IN ('round', 'rectangle')),
  max_seats    int  NOT NULL DEFAULT 10,
  x_position   numeric NOT NULL DEFAULT 100,
  y_position   numeric NOT NULL DEFAULT 100,
  width        numeric NOT NULL DEFAULT 120,
  height       numeric NOT NULL DEFAULT 120,
  rotation     numeric NOT NULL DEFAULT 0,
  color        text,
  notes        text,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now()
);

-- ── 6. table_assignments ─────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS table_assignments (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  table_id      uuid NOT NULL REFERENCES wedding_tables(id) ON DELETE CASCADE,
  guest_id      uuid NOT NULL REFERENCES guests(id) ON DELETE CASCADE,
  seat_number   int,
  assigned_by   uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at    timestamptz NOT NULL DEFAULT now(),
  UNIQUE (guest_id),
  UNIQUE NULLS NOT DISTINCT (table_id, seat_number)
);

-- ── 7. Enable RLS ─────────────────────────────────────────────────────────────

ALTER TABLE guest_import_batches      ENABLE ROW LEVEL SECURITY;
ALTER TABLE guest_import_errors       ENABLE ROW LEVEL SECURITY;
ALTER TABLE invitation_delivery_logs  ENABLE ROW LEVEL SECURITY;
ALTER TABLE whatsapp_sessions_config  ENABLE ROW LEVEL SECURITY;
ALTER TABLE wedding_tables            ENABLE ROW LEVEL SECURITY;
ALTER TABLE table_assignments         ENABLE ROW LEVEL SECURITY;

-- Helper: reuse existing get_my_role() function already in the project

-- Admin full access policies
CREATE POLICY "import_batches: admin all"
  ON guest_import_batches FOR ALL
  USING (get_my_role() = 'admin') WITH CHECK (get_my_role() = 'admin');

CREATE POLICY "import_errors: admin all"
  ON guest_import_errors FOR ALL
  USING (get_my_role() = 'admin') WITH CHECK (get_my_role() = 'admin');

CREATE POLICY "delivery_logs: admin all"
  ON invitation_delivery_logs FOR ALL
  USING (get_my_role() = 'admin') WITH CHECK (get_my_role() = 'admin');

CREATE POLICY "whatsapp_sessions: admin all"
  ON whatsapp_sessions_config FOR ALL
  USING (get_my_role() = 'admin') WITH CHECK (get_my_role() = 'admin');

CREATE POLICY "wedding_tables: admin all"
  ON wedding_tables FOR ALL
  USING (get_my_role() = 'admin') WITH CHECK (get_my_role() = 'admin');

CREATE POLICY "table_assignments: admin all"
  ON table_assignments FOR ALL
  USING (get_my_role() = 'admin') WITH CHECK (get_my_role() = 'admin');
