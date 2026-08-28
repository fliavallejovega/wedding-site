/**
 * Flag «luxury»: prompt de instalación PWA en el hub del invitado
 * para guardar acceso en la pantalla de inicio.
 *
 * - `LUXURY_HUB_PWA_ENABLED=true` en env activa la feature.
 * - `site_settings.luxury_hub_pwa_enabled` permite desactivarla desde admin.
 */
export function isLuxuryHubPwaEnvEnabled(): boolean {
  return process.env.LUXURY_HUB_PWA_ENABLED === "true";
}

export function resolveLuxuryHubPwaEnabled(settingValue: string | undefined): boolean {
  if (process.env.LUXURY_HUB_PWA_ENABLED === "false") return false;
  if (settingValue === "false") return false;
  return true;
}
