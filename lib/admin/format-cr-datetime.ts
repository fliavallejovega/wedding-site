/** Fecha/hora estable para UI admin (zona CR, sin espacios NBSP). */
export function formatCrDateTime(iso: string | null | undefined): string | null {
  if (!iso) return null;
  return new Intl.DateTimeFormat("es-CR", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "America/Costa_Rica",
  })
    .format(new Date(iso))
    .replace(/\u00a0/g, " ");
}

export function formatCrDate(iso: string | null | undefined): string | null {
  if (!iso) return null;
  return new Intl.DateTimeFormat("es-CR", {
    dateStyle: "short",
    timeZone: "America/Costa_Rica",
  })
    .format(new Date(iso))
    .replace(/\u00a0/g, " ");
}
