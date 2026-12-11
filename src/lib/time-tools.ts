/**
 * Clock & timer helpers (pure, unit-testable).
 *
 * Durations are milliseconds. Formatters clamp bad input (negative, NaN,
 * Infinity) instead of leaking it into the UI, and progress fractions always
 * stay inside 0..1.
 */

const MS_PER_HOUR = 3_600_000;
const MS_PER_MINUTE = 60_000;
const MS_PER_SECOND = 1000;

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

/** Whole, non-negative milliseconds; invalid numbers collapse to zero. */
function clampMs(ms: number): number {
  return Number.isFinite(ms) ? Math.max(0, Math.floor(ms)) : 0;
}

/** Non-negative duration; invalid numbers collapse to zero. */
function clampDuration(ms: number): number {
  return Number.isFinite(ms) ? Math.max(0, ms) : 0;
}

/** Keeps a fraction inside 0..1 (NaN becomes 0). */
function clampUnit(value: number): number {
  return Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0;
}

/**
 * Stopwatch clock: "MM:SS.cc" with centiseconds, switching to "H:MM:SS"
 * once an hour has elapsed.
 */
export function formatStopwatch(ms: number): string {
  const total = clampMs(ms);
  const hours = Math.floor(total / MS_PER_HOUR);
  const minutes = Math.floor((total % MS_PER_HOUR) / MS_PER_MINUTE);
  const seconds = Math.floor((total % MS_PER_MINUTE) / MS_PER_SECOND);
  if (hours > 0) return `${hours}:${pad(minutes)}:${pad(seconds)}`;
  const centiseconds = Math.floor((total % MS_PER_SECOND) / 10);
  return `${pad(minutes)}:${pad(seconds)}.${pad(centiseconds)}`;
}

/**
 * Countdown clock: "HH:MM:SS", clamped at zero. Partial seconds round up so
 * the display only reads 00:00:00 when nothing is left.
 */
export function formatCountdown(ms: number): string {
  const totalSeconds = Math.ceil(clampMs(ms) / MS_PER_SECOND);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
}

/** Milliseconds left until `endTimestamp`, never negative. */
export function countdownRemaining(endTimestamp: number, now: number): number {
  const remaining = endTimestamp - now;
  return Number.isFinite(remaining) ? Math.max(0, remaining) : 0;
}

/**
 * Lap row clock: like the stopwatch but keeps centiseconds past an hour
 * ("MM:SS.cc" below one hour, "H:MM:SS.cc" above).
 */
export function formatLap(ms: number): string {
  const total = clampMs(ms);
  const hours = Math.floor(total / MS_PER_HOUR);
  const minutes = Math.floor((total % MS_PER_HOUR) / MS_PER_MINUTE);
  const seconds = Math.floor((total % MS_PER_MINUTE) / MS_PER_SECOND);
  const centiseconds = Math.floor((total % MS_PER_SECOND) / 10);
  const clock = `${pad(minutes)}:${pad(seconds)}.${pad(centiseconds)}`;
  return hours > 0 ? `${hours}:${clock}` : clock;
}

/** Default board for the world clock, in the order shown. */
export const WORLD_CLOCK_ZONES = [
  "UTC",
  "America/New_York",
  "America/Los_Angeles",
  "Europe/London",
  "Europe/Berlin",
  "Asia/Tokyo",
  "Asia/Kolkata",
  "Australia/Sydney",
] as const;

export interface ZoneTime {
  /** 24-hour "HH:MM:SS" in that zone. */
  time: string;
  /** Calendar date in that zone, "YYYY-MM-DD". */
  date: string;
  /** Short weekday in that zone, e.g. "Thu". */
  weekday: string;
}

/** City-ish label for a zone id ("America/New_York" → "New York"). */
export function zoneLabel(timeZone: string): string {
  const city = timeZone.split("/").pop() ?? timeZone;
  return city.replaceAll("_", " ");
}

/** True when the runtime's Intl knows this IANA zone. */
export function isValidTimeZone(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone });
    return true;
  } catch {
    return false;
  }
}

/**
 * Formats one instant in an IANA time zone: 24-hour clock, calendar date and
 * weekday. Assembled from formatToParts so the output doesn't depend on the
 * runtime locale's field ordering; invalid dates or zones become em dashes.
 */
export function formatZoneTime(instant: Date | number, timeZone: string): ZoneTime {
  const date = typeof instant === "number" ? new Date(instant) : instant;
  if (Number.isNaN(date.getTime()) || !isValidTimeZone(timeZone)) {
    return { time: "—", date: "—", weekday: "—" };
  }
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    weekday: "short",
  }).formatToParts(date);
  const part = (type: string) => parts.find((entry) => entry.type === type)?.value ?? "";
  return {
    time: `${part("hour")}:${part("minute")}:${part("second")}`,
    date: `${part("year")}-${part("month")}-${part("day")}`,
    weekday: part("weekday"),
  };
}

export interface PomodoroConfig {
  workMs: number;
  breakMs: number;
  longBreakMs: number;
  cyclesBeforeLongBreak: number;
}

export interface PomodoroPhase {
  phase: "work" | "shortBreak" | "longBreak";
  remainingMs: number;
  /** 1-based work cycle this phase belongs to (the long break keeps the last cycle). */
  cycle: number;
  /** Fraction of the current phase elapsed, 0..1. */
  phaseProgress: number;
}

/**
 * Maps elapsed time onto an endless work / short break / long break loop.
 * `cycle` is the 1-based work cycle the phase belongs to; after
 * `cyclesBeforeLongBreak` work phases the next break is the long one, then
 * the loop starts over.
 */
export function pomodoroPhase(elapsedMs: number, config: PomodoroConfig): PomodoroPhase {
  const work = clampDuration(config.workMs);
  const shortBreak = clampDuration(config.breakMs);
  const longBreak = clampDuration(config.longBreakMs);
  const cycles = Math.max(1, Math.floor(clampDuration(config.cyclesBeforeLongBreak)));
  const groupMs = cycles * work + (cycles - 1) * shortBreak + longBreak;

  if (groupMs <= 0) {
    return { phase: "work", remainingMs: 0, cycle: 1, phaseProgress: 1 };
  }

  const elapsed = clampDuration(elapsedMs);
  let position = elapsed % groupMs;

  for (let cycle = 1; cycle <= cycles; cycle += 1) {
    if (position < work) {
      return {
        phase: "work",
        remainingMs: work - position,
        cycle,
        phaseProgress: work > 0 ? clampUnit(position / work) : 1,
      };
    }
    position -= work;

    const isLongBreak = cycle === cycles;
    const breakMs = isLongBreak ? longBreak : shortBreak;
    if (position < breakMs) {
      return {
        phase: isLongBreak ? "longBreak" : "shortBreak",
        remainingMs: breakMs - position,
        cycle,
        phaseProgress: breakMs > 0 ? clampUnit(position / breakMs) : 1,
      };
    }
    position -= breakMs;
  }

  // Only reachable with floating-point dust at a group boundary.
  return { phase: "work", remainingMs: work, cycle: 1, phaseProgress: 0 };
}
