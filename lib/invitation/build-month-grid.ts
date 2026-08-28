const WEEKDAY_LABELS = ["LUN", "MAR", "MIE", "JUE", "VIE", "SAB", "DOM"] as const;

const MONTH_LABELS = [
  "ENERO",
  "FEBRERO",
  "MARZO",
  "ABRIL",
  "MAYO",
  "JUNIO",
  "JULIO",
  "AGOSTO",
  "SEPTIEMBRE",
  "OCTUBRE",
  "NOVIEMBRE",
  "DICIEMBRE",
] as const;

export type CalendarCell = { day: number | null };

export interface MonthGrid {
  year: number;
  month: number;
  monthLabel: string;
  yearLabel: string;
  weddingDay: number;
  weekdayLabels: readonly string[];
  cells: CalendarCell[];
}

export function buildMonthGrid(iso: string): MonthGrid | null {
  const m = iso?.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return null;

  const year = +m[1];
  const month = +m[2] - 1;
  const weddingDay = +m[3];

  const first = new Date(year, month, 1);
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const leadingBlanks = (first.getDay() + 6) % 7;

  const cells: CalendarCell[] = [];
  for (let i = 0; i < leadingBlanks; i++) cells.push({ day: null });
  for (let d = 1; d <= daysInMonth; d++) cells.push({ day: d });

  return {
    year,
    month,
    monthLabel: MONTH_LABELS[month] ?? "",
    yearLabel: String(year),
    weddingDay,
    weekdayLabels: WEEKDAY_LABELS,
    cells,
  };
}
