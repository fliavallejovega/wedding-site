-- Seguimiento de primer acceso y recordatorio WhatsApp (3 días).

ALTER TABLE public.guests
  ADD COLUMN IF NOT EXISTS first_login_at timestamptz,
  ADD COLUMN IF NOT EXISTS whatsapp_followup_sent_at timestamptz;

COMMENT ON COLUMN public.guests.first_login_at IS
  'Primera vez que el invitado inició sesión en la invitación.';
COMMENT ON COLUMN public.guests.whatsapp_followup_sent_at IS
  'Último recordatorio automático de invitación por WhatsApp (cron 3 días).';
