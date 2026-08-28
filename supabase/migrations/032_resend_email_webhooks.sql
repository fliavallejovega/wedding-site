-- Resend webhook tracking: delivery, opens, clicks, bounces.

ALTER TABLE invitation_delivery_logs
  ADD COLUMN IF NOT EXISTS delivered_at timestamptz,
  ADD COLUMN IF NOT EXISTS opened_at timestamptz,
  ADD COLUMN IF NOT EXISTS clicked_at timestamptz,
  ADD COLUMN IF NOT EXISTS bounced_at timestamptz,
  ADD COLUMN IF NOT EXISTS complained_at timestamptz,
  ADD COLUMN IF NOT EXISTS last_event_type text,
  ADD COLUMN IF NOT EXISTS last_event_at timestamptz;

CREATE INDEX IF NOT EXISTS idx_invitation_delivery_logs_provider_message_id
  ON invitation_delivery_logs (provider_message_id)
  WHERE provider_message_id IS NOT NULL;

ALTER TABLE guests
  ADD COLUMN IF NOT EXISTS invitation_email_delivered_at timestamptz,
  ADD COLUMN IF NOT EXISTS invitation_email_opened_at timestamptz;

CREATE TABLE IF NOT EXISTS email_webhook_events (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  svix_id           text NOT NULL UNIQUE,
  event_type        text NOT NULL,
  resend_email_id   text NOT NULL,
  guest_id          uuid REFERENCES guests(id) ON DELETE SET NULL,
  delivery_log_id   uuid REFERENCES invitation_delivery_logs(id) ON DELETE SET NULL,
  payload           jsonb NOT NULL DEFAULT '{}'::jsonb,
  occurred_at       timestamptz NOT NULL,
  created_at        timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_email_webhook_events_resend_email_id
  ON email_webhook_events (resend_email_id);

ALTER TABLE email_webhook_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "email_webhook_events: admin all"
  ON email_webhook_events FOR ALL
  USING (get_my_role() = 'admin')
  WITH CHECK (get_my_role() = 'admin');
