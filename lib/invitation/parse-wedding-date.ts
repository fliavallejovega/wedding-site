/** Parsea fecha ISO (YYYY-MM-DD) y hora opcional (HH:MM o h:mm a.m./p.m.) en hora local. */
export function parseWeddingDate(iso: string, time?: string): Date | null {
  const m = iso?.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return null;

  let h = 12;
  let min = 0;
  const raw = time?.trim() ?? "";

  if (raw) {
    const meridiem = raw.match(/\b(p\.?\s*m\.?|a\.?\s*m\.?)\b/i);
    const t = raw.match(/(\d{1,2}):(\d{2})/);
    if (t) {
      h = parseInt(t[1], 10);
      min = parseInt(t[2], 10);
      if (meridiem) {
        const isPm = /^p/i.test(meridiem[1]);
        if (h === 12) h = isPm ? 12 : 0;
        else if (isPm && h < 12) h += 12;
        else if (!isPm && h === 12) h = 0;
      }
    }
  }

  return new Date(+m[1], +m[2] - 1, +m[3], h, min, 0);
}
