type CivilDate = { year: number; month: number; day: number };

export function columnDate(day: string, days: string[]): string {
  const spansMonths = new Set(days.map((value) => value.slice(0, 7))).size > 1;
  const parsed = parseCivilDay(day);
  if (!parsed) return day.slice(8);
  if (!spansMonths) return String(parsed.day);
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    month: "short",
    day: "numeric",
  }).format(civilNoon(parsed));
}

export function formatWeekSpan(start: string, end: string): string {
  const first = parseCivilDay(start);
  const last = parseCivilDay(end);
  if (!first || !last) return `${start} – ${end}`;
  const sameYear = first.year === last.year;
  const sameMonth = sameYear && first.month === last.month;
  if (sameMonth) {
    return `${monthName(first, "long")} ${first.day} – ${last.day}, ${last.year}`;
  }
  if (sameYear) {
    return `${monthName(first, "short")} ${first.day} – ${monthName(last, "short")} ${last.day}, ${last.year}`;
  }
  return `${monthName(first, "short")} ${first.day}, ${first.year} – ${monthName(last, "short")} ${last.day}, ${last.year}`;
}

function monthName(date: CivilDate, month: "long" | "short"): string {
  return new Intl.DateTimeFormat("en-US", { timeZone: "UTC", month }).format(
    civilNoon(date),
  );
}

export function formatDayTitle(day: string): string {
  const parsed = parseCivilDay(day);
  if (!parsed) return day;
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(civilNoon(parsed));
}

export function formatClock(iso: string, timeZone: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat(undefined, {
    timeZone,
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

function parseCivilDay(value: string): CivilDate | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (!year || month < 1 || month > 12 || day < 1 || day > 31) return null;
  return { year, month, day };
}

function civilNoon(date: CivilDate): Date {
  return new Date(Date.UTC(date.year, date.month - 1, date.day, 12));
}
