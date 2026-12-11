/**
 * Date & time helpers (pure, unit-testable).
 *
 * Everything here works on calendar dates in UTC: a Date is reduced to its
 * UTC year/month/day, and "YYYY-MM-DD" strings are parsed into UTC midnight.
 * That keeps results stable regardless of the machine timezone and avoids
 * DST shifts of ±1 hour turning into ±1 day.
 */

const MS_PER_DAY = 86_400_000;

/** Builds midnight UTC for a calendar date (safe for years 0–99). */
function utcDate(year: number, month: number, day: number): Date {
  const date = new Date(0);
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCFullYear(year, month, day);
  return date;
}

/** Drops the time part, keeping the UTC calendar date. */
function dateOnly(date: Date): Date {
  return utcDate(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
}

/** Number of days in a 0-based month, leap years included. */
function daysInMonth(year: number, month: number): number {
  return utcDate(year, month + 1, 0).getUTCDate();
}

/** Whole calendar days from `from` to `to` (negative when `to` is earlier). */
function diffDays(from: Date, to: Date): number {
  return Math.round((dateOnly(to).getTime() - dateOnly(from).getTime()) / MS_PER_DAY);
}

/** Whole calendar months elapsed from `earlier` to `later` (later ≥ earlier). */
function wholeMonthsBetween(earlier: Date, later: Date): number {
  let months =
    (later.getUTCFullYear() - earlier.getUTCFullYear()) * 12 +
    (later.getUTCMonth() - earlier.getUTCMonth());
  // A month only counts once the day-of-month has been reached.
  if (later.getUTCDate() < earlier.getUTCDate()) months -= 1;
  return Math.max(0, months);
}

/** Adds calendar months, clamping the day to the target month's length. */
function addMonthsClamped(date: Date, months: number): Date {
  const total = date.getUTCFullYear() * 12 + date.getUTCMonth() + months;
  const year = Math.floor(total / 12);
  const month = ((total % 12) + 12) % 12;
  return utcDate(year, month, Math.min(date.getUTCDate(), daysInMonth(year, month)));
}

/**
 * Strict "YYYY-MM-DD" parser. Returns UTC midnight or null for anything else
 * (wrong shape, impossible day like 2024-02-30, month 13, ...).
 */
export function parseDateInput(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const date = utcDate(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  // Date silently rolls invalid days over (2024-02-30 → 2024-03-01); the
  // round-trip catches that.
  if (formatDateInput(date) !== value) return null;
  return date;
}

/** Formats a Date as "YYYY-MM-DD" using its UTC calendar date. */
export function formatDateInput(date: Date): string {
  const year = String(date.getUTCFullYear()).padStart(4, "0");
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Calendar age from `birth` to `today`, broken into years/months/days plus
 * total days. Null when `birth` is after `today`. Feb 29 birthdays borrow days
 * like any other date (on 2025-02-28 they are 0y 11m 30d, not 1y).
 */
export function ageBetween(
  birth: Date,
  today: Date,
): { years: number; months: number; days: number; totalDays: number } | null {
  const start = dateOnly(birth);
  const end = dateOnly(today);
  if (start.getTime() > end.getTime()) return null;
  const months = wholeMonthsBetween(start, end);
  const anchor = addMonthsClamped(start, months);
  return {
    years: Math.floor(months / 12),
    months: months % 12,
    days: diffDays(anchor, end),
    totalDays: diffDays(start, end),
  };
}

/**
 * Difference between two dates as absolute day/week/month counts plus a
 * direction sign (1 = `to` is later, -1 = earlier, 0 = same day).
 */
export function differenceBetween(
  from: Date,
  to: Date,
): { days: number; weeks: number; weeksRemainder: number; months: number; direction: -1 | 0 | 1 } {
  const start = dateOnly(from);
  const end = dateOnly(to);
  const direction: -1 | 0 | 1 =
    end.getTime() === start.getTime() ? 0 : end.getTime() > start.getTime() ? 1 : -1;
  const days = Math.abs(diffDays(start, end));
  const earlier = direction < 0 ? end : start;
  const later = direction < 0 ? start : end;
  return {
    days,
    weeks: Math.floor(days / 7),
    weeksRemainder: days % 7,
    months: wholeMonthsBetween(earlier, later),
    direction,
  };
}

/** Shifts a date by whole days (negative subtracts); fractional days truncate. */
export function addDays(date: Date, days: number): Date {
  return new Date(dateOnly(date).getTime() + Math.trunc(days) * MS_PER_DAY);
}

/**
 * Monday–Friday count from `from` (inclusive) to `to` (exclusive). Reversed
 * ranges return the negative count, so the result is antisymmetric.
 */
export function workingDaysBetween(from: Date, to: Date): number {
  const start = dateOnly(from);
  const end = dateOnly(to);
  const reversed = end.getTime() < start.getTime();
  const earlier = reversed ? end : start;
  const later = reversed ? start : end;
  let count = 0;
  for (let time = earlier.getTime(); time < later.getTime(); time += MS_PER_DAY) {
    const weekday = new Date(time).getUTCDay();
    if (weekday >= 1 && weekday <= 5) count += 1;
  }
  if (!reversed) return count;
  return count === 0 ? 0 : -count; // avoid returning -0
}

/** Gregorian leap year: divisible by 4, except centuries unless by 400. */
export function isLeapYear(year: number): boolean {
  return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
}
