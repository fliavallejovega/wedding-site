/** Normaliza nombres para comparar sin distinguir mayúsculas ni acentos. */
export function normalizeGuestNameForMatch(name: string): string {
  return name
    .trim()
    .toLocaleLowerCase("es")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ");
}
