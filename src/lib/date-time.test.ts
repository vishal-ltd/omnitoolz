import { describe, expect, it } from "vitest";
import {
  addDays,
  ageBetween,
  differenceBetween,
  formatDateInput,
  isLeapYear,
  parseDateInput,
  workingDaysBetween,
} from "./date-time";

const MS_PER_DAY = 86_400_000;

/** Test helper: parse a strict date or fail loudly. */
function utc(value: string): Date {
  const date = parseDateInput(value);
  if (!date) throw new Error(`bad test date: ${value}`);
  return date;
}

describe("parseDateInput", () => {
  it("parses strict YYYY-MM-DD into UTC midnight", () => {
    const date = parseDateInput("2024-02-29")!;
    expect(date.getUTCFullYear()).toBe(2024);
    expect(date.getUTCMonth()).toBe(1);
    expect(date.getUTCDate()).toBe(29);
    expect(date.getUTCHours()).toBe(0);
    expect(date.getUTCMinutes()).toBe(0);
  });

  it("rejects other shapes and impossible dates", () => {
    expect(parseDateInput("")).toBeNull();
    expect(parseDateInput("2024-2-9")).toBeNull();
    expect(parseDateInput("09/02/2024")).toBeNull();
    expect(parseDateInput("2024-02-29 ")).toBeNull();
    expect(parseDateInput("2023-02-29")).toBeNull(); // not a leap year
    expect(parseDateInput("2024-13-01")).toBeNull();
    expect(parseDateInput("2024-04-31")).toBeNull();
    expect(parseDateInput("2024-00-10")).toBeNull();
  });

  it("round-trips with formatDateInput", () => {
    for (const value of ["1990-05-15", "2024-02-29", "2000-01-01", "2026-12-09"]) {
      expect(formatDateInput(utc(value))).toBe(value);
    }
  });
});

describe("formatDateInput", () => {
  it("zero-pads month and day", () => {
    expect(formatDateInput(new Date(Date.UTC(2024, 0, 5)))).toBe("2024-01-05");
    expect(formatDateInput(new Date(Date.UTC(2024, 11, 31)))).toBe("2024-12-31");
  });
});

describe("ageBetween", () => {
  it("computes a known age", () => {
    const age = ageBetween(utc("1990-05-15"), utc("2026-12-09"))!;
    expect(age.years).toBe(36);
    expect(age.months).toBe(6);
    expect(age.days).toBe(24);
    // totalDays agrees with plain Date math.
    expect(age.totalDays).toBe(
      Math.round((Date.UTC(2026, 11, 9) - Date.UTC(1990, 4, 15)) / MS_PER_DAY),
    );
  });

  it("is all zeros on the same day", () => {
    expect(ageBetween(utc("2024-02-29"), utc("2024-02-29"))).toEqual({
      years: 0,
      months: 0,
      days: 0,
      totalDays: 0,
    });
  });

  it("returns null when the birth date is in the future", () => {
    expect(ageBetween(utc("2026-12-10"), utc("2026-12-09"))).toBeNull();
  });

  it("handles leap-day birthdays across a year boundary", () => {
    const age = ageBetween(utc("2024-02-29"), utc("2025-02-28"))!;
    expect(age.years).toBe(0);
    expect(age.months).toBe(11);
    expect(age.days).toBe(30);
    expect(age.totalDays).toBe(365);
  });

  it("rolls over month and year boundaries", () => {
    expect(ageBetween(utc("2023-12-31"), utc("2024-01-01"))).toEqual({
      years: 0,
      months: 0,
      days: 1,
      totalDays: 1,
    });
    expect(ageBetween(utc("2000-01-31"), utc("2000-03-01"))).toEqual({
      years: 0,
      months: 1,
      days: 1,
      totalDays: 30, // 2000 is a leap year: Feb 29 exists
    });
  });
});

describe("differenceBetween", () => {
  it("measures a forward range across a leap month", () => {
    expect(differenceBetween(utc("2024-01-31"), utc("2024-03-01"))).toEqual({
      days: 30,
      weeks: 4,
      weeksRemainder: 2,
      months: 1,
      direction: 1,
    });
  });

  it("is symmetric except for direction", () => {
    const forward = differenceBetween(utc("2023-01-01"), utc("2025-06-15"));
    const backward = differenceBetween(utc("2025-06-15"), utc("2023-01-01"));
    expect(backward.days).toBe(forward.days);
    expect(backward.weeks).toBe(forward.weeks);
    expect(backward.weeksRemainder).toBe(forward.weeksRemainder);
    expect(backward.months).toBe(forward.months);
    expect(forward.direction).toBe(1);
    expect(backward.direction).toBe(-1);
  });

  it("returns zeros for the same day", () => {
    expect(differenceBetween(utc("2024-02-29"), utc("2024-02-29"))).toEqual({
      days: 0,
      weeks: 0,
      weeksRemainder: 0,
      months: 0,
      direction: 0,
    });
  });

  it("counts whole calendar months, not 30-day blocks", () => {
    expect(differenceBetween(utc("2024-01-15"), utc("2024-02-14")).months).toBe(0);
    expect(differenceBetween(utc("2024-01-15"), utc("2024-02-15")).months).toBe(1);
    expect(differenceBetween(utc("2023-11-30"), utc("2024-02-29")).months).toBe(2);
  });
});

describe("addDays", () => {
  it("crosses leap days, months and years in both directions", () => {
    expect(formatDateInput(addDays(utc("2024-02-28"), 1))).toBe("2024-02-29");
    expect(formatDateInput(addDays(utc("2024-02-29"), 1))).toBe("2024-03-01");
    expect(formatDateInput(addDays(utc("2023-12-31"), 1))).toBe("2024-01-01");
    expect(formatDateInput(addDays(utc("2024-03-01"), -1))).toBe("2024-02-29");
    expect(formatDateInput(addDays(utc("2024-01-10"), 0))).toBe("2024-01-10");
    expect(formatDateInput(addDays(utc("2024-01-10"), -365))).toBe("2023-01-10");
  });
});

describe("workingDaysBetween", () => {
  it("counts Monday–Friday, inclusive of start and exclusive of end", () => {
    // 2024-01-01 is a Monday.
    expect(workingDaysBetween(utc("2024-01-01"), utc("2024-01-02"))).toBe(1);
    expect(workingDaysBetween(utc("2024-01-01"), utc("2024-01-08"))).toBe(5);
    expect(workingDaysBetween(utc("2024-01-05"), utc("2024-01-08"))).toBe(1); // Friday only
  });

  it("skips weekends", () => {
    expect(workingDaysBetween(utc("2024-01-06"), utc("2024-01-07"))).toBe(0); // Sat → Sun
    expect(workingDaysBetween(utc("2024-01-07"), utc("2024-01-09"))).toBe(1); // Sunday, Monday
  });

  it("returns zero for the same day", () => {
    expect(workingDaysBetween(utc("2024-01-05"), utc("2024-01-05"))).toBe(0);
  });

  it("handles reversed ranges with a negative count", () => {
    expect(workingDaysBetween(utc("2024-01-08"), utc("2024-01-01"))).toBe(-5);
    expect(workingDaysBetween(utc("2024-01-07"), utc("2024-01-06"))).toBe(0);
    expect(workingDaysBetween(utc("2024-01-09"), utc("2024-01-06"))).toBe(-1); // Monday only
  });

  it("counts a full year of weekdays", () => {
    // 2024-01-01 (Mon) to 2025-01-01 (Wed): 366 days → 52 full weeks + 2 days.
    expect(workingDaysBetween(utc("2024-01-01"), utc("2025-01-01"))).toBe(262);
  });
});

describe("isLeapYear", () => {
  it("follows the Gregorian rules", () => {
    expect(isLeapYear(2024)).toBe(true);
    expect(isLeapYear(2023)).toBe(false);
    expect(isLeapYear(1900)).toBe(false);
    expect(isLeapYear(2000)).toBe(true);
    expect(isLeapYear(2100)).toBe(false);
  });
});
