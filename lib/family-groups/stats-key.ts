/** Clave estable para agrupar invitados por grupo familiar (FK o texto legacy). */
export function familyGroupStatsKey(
  familyGroupId: string | null,
  familyGroupName: string | null
): string | null {
  if (familyGroupId) return familyGroupId;
  const name = familyGroupName?.trim();
  if (!name) return null;
  return `legacy:${name.toLowerCase()}`;
}
