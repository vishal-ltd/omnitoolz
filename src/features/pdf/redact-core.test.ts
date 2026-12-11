import { describe, expect, it } from "vitest";
import { findMatches, mergeRects, type RedactMatch, type RedactTextItem } from "./redact-core";

/** A text run with 10 units of width per character, 10 units tall. */
function item(text: string, x: number, y = 0): RedactTextItem {
  return { text, x, y, width: text.length * 10, height: 10 };
}

function box(overrides: Partial<RedactMatch> = {}): RedactMatch {
  return { pageIndex: 0, x: 0, y: 0, width: 10, height: 10, term: "a", ...overrides };
}

describe("findMatches", () => {
  it("finds every term, including several on one line", () => {
    const matches = findMatches([item("secret plan", 0)], ["secret", "plan"], {
      caseSensitive: false,
    });
    expect(matches.map((match) => match.term)).toEqual(["secret", "plan"]);
    expect(matches[0]).toMatchObject({ pageIndex: 0, x: 0, width: 60 });
    expect(matches[1]).toMatchObject({ x: 70, width: 40 });
  });

  it("respects case sensitivity", () => {
    const items = [item("Secret secret", 0)];
    const loose = findMatches(items, ["secret"], { caseSensitive: false });
    const strict = findMatches(items, ["secret"], { caseSensitive: true });
    expect(loose).toHaveLength(2);
    expect(strict).toHaveLength(1);
    expect(strict[0].x).toBe(70);
  });

  it("matches words split across several text runs", () => {
    const matches = findMatches([item("The se", 0), item("cret plan", 60)], ["secret"], {
      caseSensitive: false,
    });
    expect(matches).toHaveLength(1);
    expect(matches[0]).toMatchObject({ x: 40, width: 60 });
  });

  it("inserts a word space when the runs are far apart", () => {
    const matches = findMatches([item("secret", 0), item("plan", 80)], ["plan"], {
      caseSensitive: false,
    });
    expect(matches).toHaveLength(1);
    expect(matches[0]).toMatchObject({ x: 80, width: 40 });
  });

  it("keeps separate lines apart", () => {
    const matches = findMatches([item("alpha", 0, 0), item("alpha", 0, 40)], ["alpha"], {
      caseSensitive: false,
    });
    expect(matches).toHaveLength(2);
    expect(matches.map((match) => match.y)).toEqual([0, 40]);
  });

  it("returns nothing when no term matches or no terms are given", () => {
    expect(findMatches([item("hello world", 0)], ["secret"], { caseSensitive: false })).toEqual([]);
    expect(findMatches([item("hello world", 0)], [], { caseSensitive: false })).toEqual([]);
    expect(findMatches([item("hello world", 0)], ["  ,  "], { caseSensitive: false })).toEqual([]);
  });

  it("echoes the page index it is given", () => {
    const matches = findMatches([item("target", 0)], ["target"], {
      caseSensitive: false,
      pageIndex: 3,
    });
    expect(matches[0].pageIndex).toBe(3);
  });
});

describe("mergeRects", () => {
  it("merges overlapping hits into one box", () => {
    const raw = findMatches([item("secret plan", 0)], ["secret", "secret plan"], {
      caseSensitive: false,
    });
    expect(raw).toHaveLength(2);
    const merged = mergeRects(raw);
    expect(merged).toHaveLength(1);
    expect(merged[0]).toMatchObject({ x: 0, width: 110, term: "secret" });
  });

  it("chains merges transitively", () => {
    const merged = mergeRects([
      box({ x: 0, width: 20 }),
      box({ x: 15, width: 20 }),
      box({ x: 30, width: 20 }),
    ]);
    expect(merged).toHaveLength(1);
    expect(merged[0]).toMatchObject({ x: 0, width: 50 });
  });

  it("keeps distant boxes and boxes on other pages separate", () => {
    const merged = mergeRects([
      box({ x: 0 }),
      box({ x: 100 }),
      box({ x: 0, pageIndex: 1 }),
    ]);
    expect(merged).toHaveLength(3);
  });

  it("returns an empty list for no input", () => {
    expect(mergeRects([])).toEqual([]);
  });
});
