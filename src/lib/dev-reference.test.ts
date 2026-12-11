import { describe, expect, it } from "vitest";
import {
  chmodToSymbolic,
  cronDescribe,
  HTTP_STATUSES,
  lookupHttpStatus,
  lookupMime,
  MIME_TYPES,
  semverParse,
  symbolicToChmod,
} from "./dev-reference";

describe("HTTP statuses", () => {
  it("covers the common codes", () => {
    const required = [
      100, 101, 200, 201, 202, 204, 206, 301, 302, 303, 304, 307, 308, 400, 401, 403, 404, 405,
      406, 408, 409, 410, 411, 412, 413, 414, 415, 418, 422, 425, 426, 428, 429, 431, 451, 500,
      501, 502, 503, 504, 505, 507, 511,
    ];
    for (const code of required) {
      expect(HTTP_STATUSES.some((status) => status.code === code), `missing ${code}`).toBe(true);
    }
    expect(HTTP_STATUSES.find((status) => status.code === 404)?.category).toBe("4xx");
    expect(HTTP_STATUSES.every((status) => status.category === `${Math.floor(status.code / 100)}xx`)).toBe(true);
  });

  it("looks up by code prefix, name and description", () => {
    expect(lookupHttpStatus("404").map((status) => status.code)).toEqual([404]);
    expect(lookupHttpStatus("teapot").map((status) => status.code)).toEqual([418]);
    expect(lookupHttpStatus("redirect").map((status) => status.code)).toEqual([307, 308]);
    expect(lookupHttpStatus("5").every((status) => String(status.code).startsWith("5"))).toBe(true);
  });

  it("is case-insensitive and returns everything for an empty query", () => {
    expect(lookupHttpStatus("NOT FOUND").map((status) => status.code)).toEqual([404]);
    expect(lookupHttpStatus("")).toHaveLength(HTTP_STATUSES.length);
    expect(lookupHttpStatus("no-such-status")).toEqual([]);
  });
});

describe("MIME types", () => {
  it("lists at least 40 common types", () => {
    expect(MIME_TYPES.length).toBeGreaterThanOrEqual(40);
  });

  it("looks up by extension or MIME text", () => {
    expect(lookupMime("png").map((entry) => entry.mime)).toContain("image/png");
    expect(lookupMime(".json")).toEqual([{ extension: "json", mime: "application/json" }]);
    expect(lookupMime("image/").every((entry) => entry.mime.startsWith("image/"))).toBe(true);
    expect(lookupMime("font/woff2")).toEqual([{ extension: "woff2", mime: "font/woff2" }]);
  });

  it("returns everything for an empty query and nothing for a miss", () => {
    expect(lookupMime("")).toHaveLength(MIME_TYPES.length);
    expect(lookupMime("nope/nope")).toEqual([]);
  });
});

describe("chmod", () => {
  it("converts octal modes to symbolic", () => {
    expect(chmodToSymbolic("755")).toBe("-rwxr-xr-x");
    expect(chmodToSymbolic("0755")).toBe("-rwxr-xr-x");
    expect(chmodToSymbolic("644")).toBe("-rw-r--r--");
    expect(chmodToSymbolic("600")).toBe("-rw-------");
    expect(chmodToSymbolic("000")).toBe("----------");
  });

  it("converts symbolic modes back to octal", () => {
    expect(symbolicToChmod("-rwxr-xr-x")).toBe("755");
    expect(symbolicToChmod("drwxr-xr-x")).toBe("755");
    expect(symbolicToChmod("rw-r--r--")).toBe("644");
    expect(symbolicToChmod("-rw-------")).toBe("600");
  });

  it("round-trips every triple", () => {
    for (const mode of ["000", "644", "755", "777", "750", "604"]) {
      expect(symbolicToChmod(chmodToSymbolic(mode))).toBe(mode);
    }
  });

  it("rejects invalid modes", () => {
    expect(() => chmodToSymbolic("888")).toThrow();
    expect(() => chmodToSymbolic("75")).toThrow();
    expect(() => chmodToSymbolic("")).toThrow();
    expect(() => chmodToSymbolic("4755")).toThrow(/special/i);
    expect(() => symbolicToChmod("rwx")).toThrow();
    expect(() => symbolicToChmod("-rwxr-xr-?")).toThrow();
    expect(() => symbolicToChmod("-rwxr-xr-x-")).toThrow();
  });
});

describe("semverParse", () => {
  it("parses plain versions", () => {
    expect(semverParse("1.2.3")).toEqual({ major: 1, minor: 2, patch: 3, prerelease: "", build: "" });
    expect(semverParse("0.0.1")).toEqual({ major: 0, minor: 0, patch: 1, prerelease: "", build: "" });
  });

  it("parses prerelease and build metadata", () => {
    expect(semverParse("2.0.0-beta.1+exp.sha.5114f85")).toEqual({
      major: 2,
      minor: 0,
      patch: 0,
      prerelease: "beta.1",
      build: "exp.sha.5114f85",
    });
    expect(semverParse("1.0.0-rc.1")?.prerelease).toBe("rc.1");
    expect(semverParse("1.0.0+20240101")?.build).toBe("20240101");
  });

  it("rejects malformed versions", () => {
    expect(semverParse("1.2")).toBeNull();
    expect(semverParse("1.2.3.4")).toBeNull();
    expect(semverParse("01.2.3")).toBeNull();
    expect(semverParse("1.2.3-")).toBeNull();
    expect(semverParse("1.2.3+")).toBeNull();
    expect(semverParse("v1.2.3")).toBeNull();
    expect(semverParse("")).toBeNull();
  });
});

describe("cronDescribe", () => {
  it("describes every-minute schedules", () => {
    expect(cronDescribe("* * * * *")).toBe("Every minute.");
  });

  it("describes a fixed time on a weekday", () => {
    expect(cronDescribe("0 9 * * 1")).toBe("At 09:00, on Monday.");
  });

  it("describes steps", () => {
    expect(cronDescribe("*/15 * * * *")).toBe("Every 15 minutes.");
    expect(cronDescribe("0 */2 * * *")).toBe("Every 2 hours at minute 0.");
  });

  it("describes day and month fields", () => {
    expect(cronDescribe("0 0 1 1 *")).toBe("At 00:00, on the 1st of January.");
    expect(cronDescribe("30 8 * * 1-5")).toBe("At 08:30, on Monday, Tuesday, Wednesday, Thursday and Friday.");
  });

  it("rejects malformed expressions", () => {
    expect(cronDescribe("")).toBeNull();
    expect(cronDescribe("* * * *")).toBeNull();
    expect(cronDescribe("60 * * * *")).toBeNull();
    expect(cronDescribe("*/0 * * * *")).toBeNull();
    expect(cronDescribe("5-1 * * * *")).toBeNull();
    expect(cronDescribe("* * * 13 *")).toBeNull();
    expect(cronDescribe("a b c d e")).toBeNull();
  });
});
