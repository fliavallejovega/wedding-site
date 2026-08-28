-- Flag admin: prompt PWA «luxury» en hub del invitado
INSERT INTO site_settings (key, value)
VALUES ('luxury_hub_pwa_enabled', 'true')
ON CONFLICT (key) DO NOTHING;
