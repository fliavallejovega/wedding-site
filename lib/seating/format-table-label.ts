/** Etiqueta de mesa coherente con el plano de mesas (`#número nombre`). */
export function formatWeddingTableLabel(
  table: { table_number: number | null; name: string } | null | undefined
): string | null {
  if (!table) return null;
  const name = table.name?.trim();
  if (table.table_number != null) {
    return name ? `#${table.table_number} ${name}` : `#${table.table_number}`;
  }
  return name || null;
}
