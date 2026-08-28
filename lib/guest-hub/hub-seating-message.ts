export const HUB_SEATING_INTRO_DEFAULT =
  "Con mucho cariño hemos preparado tu asiento para que compartas esta celebración junto a los tuyos. Te esperamos en la {mesa}, asiento {asiento}.";

export const HUB_SEATING_FAMILY_NOTE_DEFAULT =
  "Todos en {grupo} pueden ver aquí los asientos de la familia.";

export const HUB_SEATING_PENDING_DEFAULT =
  "Tu mesa se publicará pronto. Vuelve a consultar más cerca del evento.";

export function applyHubSeatingTemplate(
  template: string,
  vars: {
    nombre: string;
    mesa: string;
    mesa_numero: string;
    asiento: string;
    grupo: string;
  }
): string {
  return template
    .replace(/\{nombre\}/g, vars.nombre)
    .replace(/\{mesa\}/g, vars.mesa)
    .replace(/\{mesa_numero\}/g, vars.mesa_numero)
    .replace(/\{asiento\}/g, vars.asiento)
    .replace(/\{grupo\}/g, vars.grupo)
    .replace(/\s{2,}/g, " ")
    .trim();
}

export function hubSeatingVars(params: {
  guestName: string;
  tableName?: string | null;
  tableNumber?: number | null;
  seatNumber?: number | null;
  familyGroupName?: string | null;
}) {
  const mesa = params.tableName?.trim() || "—";
  const mesaNumero =
    params.tableNumber != null ? ` (n.º ${params.tableNumber})` : "";
  const asiento = params.seatNumber != null ? String(params.seatNumber) : "—";
  const grupo = params.familyGroupName?.trim() || "";
  return {
    nombre: params.guestName.trim() || "Invitado",
    mesa,
    mesa_numero: mesaNumero,
    asiento,
    grupo,
  };
}
