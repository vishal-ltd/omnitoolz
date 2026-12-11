import { describe, expect, it } from "vitest";
import {
  countdownRemaining,
  formatCountdown,
  formatLap,
  formatStopwatch,
  formatZoneTime,
  isValidTimeZone,
  pomodoroPhase,
  WORLD_CLOCK_ZONES,
  zoneLabel,
  type PomodoroConfig,
} from "./time-tools";

const MINUTE = 60_000;

const POMODORO: PomodoroConfig = {
  workMs: 25 * MINUTE,
  breakMs: 5 * MINUTE,
  longBreakMs: 15 * MINUTE,
  cyclesBeforeLongBreak: 4,
};

describe("formatStopwatch", () => {
  it("formats minutes, seconds and centiseconds", () => {
    expect(formatStopwatch(0)).toBe("00:00.00");
    expect(formatStopwatch(1_234)).toBe("00:01.23");
    expect(formatStopwatch(59_999)).toBe("00:59.99");
    expect(formatStopwatch(600_000)).toBe("10:00.00");
    expect(formatStopwatch(61_005)).toBe("01:01.00");
  });

  it("switches to hours at exactly one hour", () => {
    expect(formatStopwatch(3_599_999)).toBe("59:59.99");
    expect(formatStopwatch(3_600_000)).toBe("1:00:00");
    expect(formatStopwatch(3_661_000)).toBe("1:01:01");
    expect(formatStopwatch(36_000_000)).toBe("10:00:00");
  });

  it("clamps negative and non-finite input", () => {
    expect(formatStopwatch(-5_000)).toBe("00:00.00");
    expect(formatStopwatch(Number.NaN)).toBe("00:00.00");
    expect(formatStopwatch(Number.POSITIVE_INFINITY)).toBe("00:00.00");
  });
});

describe("formatCountdown", () => {
  it("formats hours, minutes and seconds", () => {
    expect(formatCountdown(0)).toBe("00:00:00");
    expect(formatCountdown(1_000)).toBe("00:00:01");
    expect(formatCountdown(61_000)).toBe("00:01:01");
    expect(formatCountdown(3_600_000)).toBe("01:00:00");
    expect(formatCountdown(3_661_000)).toBe("01:01:01");
    expect(formatCountdown(36_000_000)).toBe("10:00:00");
  });

  it("rounds partial seconds up so zero only shows at zero", () => {
    expect(formatCountdown(1)).toBe("00:00:01");
    expect(formatCountdown(999)).toBe("00:00:01");
    expect(formatCountdown(1_001)).toBe("00:00:02");
    expect(formatCountdown(90_500)).toBe("00:01:31");
  });

  it("clamps at zero", () => {
    expect(formatCountdown(-1)).toBe("00:00:00");
    expect(formatCountdown(-90_000)).toBe("00:00:00");
  });
});

describe("countdownRemaining", () => {
  it("returns the time until the deadline", () => {
    expect(countdownRemaining(10_000, 4_000)).toBe(6_000);
    expect(countdownRemaining(10_000, 10_000)).toBe(0);
  });

  it("never goes negative", () => {
    expect(countdownRemaining(10_000, 12_500)).toBe(0);
    expect(countdownRemaining(0, 1)).toBe(0);
    expect(countdownRemaining(Number.NaN, 1)).toBe(0);
  });
});

describe("formatLap", () => {
  it("keeps centiseconds past an hour", () => {
    expect(formatLap(0)).toBe("00:00.00");
    expect(formatLap(65_432)).toBe("01:05.43");
    expect(formatLap(3_600_000)).toBe("1:00:00.00");
    expect(formatLap(3_665_432)).toBe("1:01:05.43");
  });

  it("clamps negative input", () => {
    expect(formatLap(-1)).toBe("00:00.00");
  });
});

describe("world clock", () => {
  // A fixed winter instant: 12:00 UTC on 15 Jan 2026.
  const WINTER = new Date("2026-01-15T12:00:00Z");

  it("formats the same instant across zones", () => {
    expect(formatZoneTime(WINTER, "UTC")).toEqual({
      time: "12:00:00",
      date: "2026-01-15",
      weekday: "Thu",
    });
    expect(formatZoneTime(WINTER, "America/New_York").time).toBe("07:00:00");
    expect(formatZoneTime(WINTER, "America/Los_Angeles").time).toBe("04:00:00");
    expect(formatZoneTime(WINTER, "Europe/London").time).toBe("12:00:00");
    expect(formatZoneTime(WINTER, "Europe/Berlin").time).toBe("13:00:00");
    expect(formatZoneTime(WINTER, "Asia/Tokyo").time).toBe("21:00:00");
    expect(formatZoneTime(WINTER, "Asia/Kolkata").time).toBe("17:30:00");
    expect(formatZoneTime(WINTER, "Australia/Sydney").time).toBe("23:00:00");
  });

  it("follows daylight saving time", () => {
    const summer = new Date("2026-07-01T12:00:00Z");
    expect(formatZoneTime(summer, "America/New_York").time).toBe("08:00:00");
    expect(formatZoneTime(summer, "Europe/London").time).toBe("13:00:00");
    expect(formatZoneTime(summer, "Europe/Berlin").time).toBe("14:00:00");
    expect(formatZoneTime(summer, "Australia/Sydney").time).toBe("22:00:00");
  });

  it("shifts the calendar date with the zone", () => {
    const lateUtc = new Date("2026-01-15T23:30:00Z");
    expect(formatZoneTime(lateUtc, "Asia/Tokyo")).toEqual({
      time: "08:30:00",
      date: "2026-01-16",
      weekday: "Fri",
    });
    expect(formatZoneTime(lateUtc, "America/Los_Angeles")).toEqual({
      time: "15:30:00",
      date: "2026-01-15",
      weekday: "Thu",
    });
  });

  it("accepts milliseconds and rejects bad input", () => {
    expect(formatZoneTime(WINTER.getTime(), "UTC").time).toBe("12:00:00");
    expect(formatZoneTime(new Date(Number.NaN), "UTC")).toEqual({
      time: "—",
      date: "—",
      weekday: "—",
    });
    expect(formatZoneTime(WINTER, "Not/AZone")).toEqual({ time: "—", date: "—", weekday: "—" });
  });

  it("labels zones and validates IANA names", () => {
    expect(zoneLabel("America/New_York")).toBe("New York");
    expect(zoneLabel("UTC")).toBe("UTC");
    expect(isValidTimeZone("Europe/Berlin")).toBe(true);
    expect(isValidTimeZone("Mars/Olympus_Mons")).toBe(false);
    expect(WORLD_CLOCK_ZONES).toContain("Asia/Kolkata");
    expect(WORLD_CLOCK_ZONES).toHaveLength(8);
  });
});

describe("pomodoroPhase", () => {
  it("starts in work with progress 0", () => {
    const start = pomodoroPhase(0, POMODORO);
    expect(start.phase).toBe("work");
    expect(start.cycle).toBe(1);
    expect(start.remainingMs).toBe(POMODORO.workMs);
    expect(start.phaseProgress).toBe(0);

    const halfway = pomodoroPhase(POMODORO.workMs / 2, POMODORO);
    expect(halfway.phase).toBe("work");
    expect(halfway.remainingMs).toBe(POMODORO.workMs / 2);
    expect(halfway.phaseProgress).toBeCloseTo(0.5);
  });

  it("moves from work to a short break", () => {
    const breakStart = pomodoroPhase(POMODORO.workMs, POMODORO);
    expect(breakStart.phase).toBe("shortBreak");
    expect(breakStart.cycle).toBe(1);
    expect(breakStart.remainingMs).toBe(POMODORO.breakMs);
    expect(breakStart.phaseProgress).toBe(0);

    const breakHalf = pomodoroPhase(POMODORO.workMs + POMODORO.breakMs / 2, POMODORO);
    expect(breakHalf.phase).toBe("shortBreak");
    expect(breakHalf.phaseProgress).toBeCloseTo(0.5);
  });

  it("starts the next work cycle after a short break", () => {
    const next = pomodoroPhase(POMODORO.workMs + POMODORO.breakMs, POMODORO);
    expect(next.phase).toBe("work");
    expect(next.cycle).toBe(2);
    expect(next.remainingMs).toBe(POMODORO.workMs);
    expect(next.phaseProgress).toBe(0);
  });

  it("takes a long break after the configured number of cycles", () => {
    const longBreakStart = 4 * POMODORO.workMs + 3 * POMODORO.breakMs;
    const longStart = pomodoroPhase(longBreakStart, POMODORO);
    expect(longStart.phase).toBe("longBreak");
    expect(longStart.cycle).toBe(4);
    expect(longStart.remainingMs).toBe(POMODORO.longBreakMs);
    expect(longStart.phaseProgress).toBe(0);

    const nextGroup = pomodoroPhase(
      longBreakStart + POMODORO.longBreakMs,
      POMODORO,
    );
    expect(nextGroup.phase).toBe("work");
    expect(nextGroup.cycle).toBe(1);
    expect(nextGroup.remainingMs).toBe(POMODORO.workMs);
  });

  it("keeps progress within 0..1 at every sampled moment", () => {
    for (let elapsed = 0; elapsed <= 2 * 130 * MINUTE; elapsed += 7_777) {
      const result = pomodoroPhase(elapsed, POMODORO);
      expect(result.phaseProgress).toBeGreaterThanOrEqual(0);
      expect(result.phaseProgress).toBeLessThanOrEqual(1);
      expect(result.remainingMs).toBeGreaterThan(0);
    }
  });

  it("treats negative elapsed as the start", () => {
    expect(pomodoroPhase(-5_000, POMODORO)).toEqual(pomodoroPhase(0, POMODORO));
  });

  it("supports a single-cycle configuration", () => {
    const config: PomodoroConfig = {
      workMs: MINUTE,
      breakMs: MINUTE,
      longBreakMs: 2 * MINUTE,
      cyclesBeforeLongBreak: 1,
    };
    const longBreak = pomodoroPhase(MINUTE, config);
    expect(longBreak.phase).toBe("longBreak");
    expect(longBreak.cycle).toBe(1);
    expect(longBreak.remainingMs).toBe(2 * MINUTE);
    expect(pomodoroPhase(3 * MINUTE, config).phase).toBe("work");
  });

  it("treats zero cycles as one", () => {
    const config = { ...POMODORO, cyclesBeforeLongBreak: 0 };
    expect(pomodoroPhase(0, config).cycle).toBe(1);
    expect(pomodoroPhase(POMODORO.workMs, config).phase).toBe("longBreak");
  });

  it("stays finite for zero-length phases", () => {
    const config = { workMs: 0, breakMs: 0, longBreakMs: 0, cyclesBeforeLongBreak: 4 };
    const result = pomodoroPhase(1_000, config);
    expect(result.remainingMs).toBe(0);
    expect(result.phaseProgress).toBe(1);
    expect(result.cycle).toBe(1);
  });
});
