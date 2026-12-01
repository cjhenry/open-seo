import { dayKey } from "@/shared/postiz";

export type CalendarViewMode = "day" | "week" | "month";

type CivilDate = { year: number; month: number; day: number };

function parseCalendarDay(value: string): CivilDate | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1) return null;
  const probe = new Date(Date.UTC(year, month - 1, day));
  if (
    probe.getUTCFullYear() !== year ||
    probe.getUTCMonth() !== month - 1 ||
    probe.getUTCDate() !== day
  ) {
    return null;
  }
  return { year, month, day };
}

function formatDay(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function isMonthKey(value: string): boolean {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
}

/** Move a `YYYY-MM` key by whole months. An invalid key is returned unchanged. */
export function shiftMonth(month: string, amount: number): string {
  const match = /^(\d{4})-(\d{2})$/.exec(month);
  if (!match) return month;
  const shifted = new Date(
    Date.UTC(Number(match[1]), Number(match[2]) - 1 + amount, 1),
  );
  return `${shifted.getUTCFullYear()}-${String(shifted.getUTCMonth() + 1).padStart(2, "0")}`;
}

/** Move a calendar day by `amount` days. Null when `day` is not a real date. */
export function shiftCalendarDay(day: string, amount: number): string | null {
  const parsed = parseCalendarDay(day);
  if (!parsed || !Number.isInteger(amount)) return null;
  const shifted = new Date(
    Date.UTC(parsed.year, parsed.month - 1, parsed.day + amount),
  );
  return formatDay(
    shifted.getUTCFullYear(),
    shifted.getUTCMonth() + 1,
    shifted.getUTCDate(),
  );
}

function weekdayIndex(day: string): number | null {
  const parsed = parseCalendarDay(day);
  if (!parsed) return null;
  // Sunday is 0. Noon UTC stays on this civil date.
  return new Date(
    Date.UTC(parsed.year, parsed.month - 1, parsed.day, 12),
  ).getUTCDay();
}

/** Monday–Sunday civil dates containing `day`. Weeks start on Monday. */
export function weekDays(day: string): string[] | null {
  const index = weekdayIndex(day);
  if (index == null) return null;
  const mondayOffset = index === 0 ? -6 : 1 - index;
  const start = shiftCalendarDay(day, mondayOffset);
  if (!start) return null;
  const days: string[] = [];
  for (let offset = 0; offset < 7; offset += 1) {
    const next = shiftCalendarDay(start, offset);
    if (!next) return null;
    days.push(next);
  }
  return days;
}

function monthsCoveringDays(days: readonly string[]): string[] {
  const months: string[] = [];
  for (const day of days) {
    const parsed = parseCalendarDay(day);
    if (!parsed) continue;
    const key = formatDay(parsed.year, parsed.month, 1).slice(0, 7);
    if (!months.includes(key)) months.push(key);
  }
  return months;
}

/**
 * Month keys the calendar must fetch for the visible range. A week that
 * crosses a month (or year) boundary lists both months, earliest first.
 * Day and month views list one key. The month view's own query already
 * covers the grid's padding days.
 */
export function monthsForCalendarView(
  view: CalendarViewMode,
  month: string,
  focusDay: string,
): string[] {
  if (view === "month") return isMonthKey(month) ? [month] : [];
  if (view === "day") {
    const parsed = parseCalendarDay(focusDay);
    return parsed ? [formatDay(parsed.year, parsed.month, 1).slice(0, 7)] : [];
  }
  return monthsCoveringDays(weekDays(focusDay) ?? []);
}

/**
 * Rows whose local day is in `days`, one row per id. Month fetches overlap
 * on the boundary, and sample data reuses an id with a different date in
 * each month, so a row that falls outside `days` is not the one to keep.
 */
export function postsOnDays<T extends { id: string; publishDate: string }>(
  groups: readonly (readonly T[])[],
  days: readonly string[],
  timeZone: string,
): T[] {
  const visible = new Set(days);
  const kept = new Map<string, T>();
  for (const group of groups) {
    for (const post of group) {
      const key = dayKey(post.publishDate, timeZone);
      if (!key || !visible.has(key) || kept.has(post.id)) continue;
      kept.set(post.id, post);
    }
  }
  return [...kept.values()];
}
