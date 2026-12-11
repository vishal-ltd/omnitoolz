import { describe, expect, it } from "vitest";
import {
  BODY_SIZE,
  PAGE_MARGIN,
  PAGE_SIZES,
  headingSize,
  layoutDocument,
  parseMarkdownBlocks,
  wrapCodeLine,
  wrapWords,
  type TextBlock,
} from "./text-layout-core";

/** Monospace stand-in for a real font: every character is 6pt wide. */
const measure = (text: string) => text.length * 6;
const fontMeasure = (text: string) => text.length * 6;

describe("wrapWords", () => {
  it("wraps at word boundaries", () => {
    expect(wrapWords("the quick brown fox", 60, measure)).toEqual(["the quick", "brown fox"]);
  });

  it("keeps every line within the width and preserves the words", () => {
    const text = "a moderately long sentence that has to flow across several lines of a page";
    const lines = wrapWords(text, 90, measure);
    expect(lines.length).toBeGreaterThan(1);
    for (const line of lines) expect(measure(line)).toBeLessThanOrEqual(90);
    expect(lines.join(" ")).toBe(text);
  });

  it("hard-breaks words that are longer than a line", () => {
    const word = "abcdefghijkl";
    const lines = wrapWords(word, 30, measure);
    expect(lines.length).toBeGreaterThan(1);
    for (const line of lines) expect(measure(line)).toBeLessThanOrEqual(30);
    expect(lines.join("")).toBe(word);
  });

  it("keeps a single blank line for blank input", () => {
    expect(wrapWords("", 100, measure)).toEqual([""]);
    expect(wrapWords("   \t ", 100, measure)).toEqual([""]);
  });

  it("puts a word on its own line when the pair would overflow", () => {
    expect(wrapWords("abcde fghij", 30, measure)).toEqual(["abcde", "fghij"]);
  });

  it("keeps an exactly-fitting line together", () => {
    expect(wrapWords("abcde", 30, measure)).toEqual(["abcde"]);
  });
});

describe("wrapCodeLine", () => {
  it("repeats the leading indentation on continuation lines", () => {
    const lines = wrapCodeLine("    const value = something long;", 120, measure);
    expect(lines.length).toBeGreaterThan(1);
    for (const line of lines) expect(line.startsWith("    ")).toBe(true);
  });

  it("keeps blank code lines blank", () => {
    expect(wrapCodeLine("", 120, measure)).toEqual([""]);
    expect(wrapCodeLine("   ", 120, measure)).toEqual([""]);
  });
});

describe("headingSize", () => {
  it("shrinks with every heading level", () => {
    for (let level = 1; level < 6; level++) {
      expect(headingSize(level)).toBeGreaterThan(headingSize(level + 1));
    }
  });

  it("stays at or above body size and clamps out-of-range levels", () => {
    for (let level = 1; level <= 6; level++) {
      expect(headingSize(level)).toBeGreaterThanOrEqual(BODY_SIZE);
    }
    expect(headingSize(0)).toBe(headingSize(1));
    expect(headingSize(99)).toBe(headingSize(6));
  });
});

describe("layoutDocument", () => {
  const page = PAGE_SIZES.letter;

  it("returns one empty page for an empty document", () => {
    expect(layoutDocument([], { pageSize: "a4" }, fontMeasure)).toEqual({
      lines: [],
      pageCount: 1,
    });
  });

  it("breaks pages automatically and keeps every line inside the margins", () => {
    const blocks: TextBlock[] = Array.from({ length: 60 }, () => ({
      kind: "paragraph",
      text: "lorem ipsum dolor sit amet",
    }));
    const result = layoutDocument(blocks, { pageSize: "letter" }, fontMeasure);

    expect(result.pageCount).toBeGreaterThan(1);
    expect(result.lines).toHaveLength(60);
    for (const line of result.lines) {
      expect(line.y).toBeGreaterThanOrEqual(PAGE_MARGIN - 1e-9);
      expect(line.y).toBeLessThanOrEqual(page.height - PAGE_MARGIN);
      expect(line.x).toBeGreaterThanOrEqual(PAGE_MARGIN - 1e-9);
    }

    const pagesSeen = [...new Set(result.lines.map((line) => line.page))];
    expect(pagesSeen[0]).toBe(0);
    expect(pagesSeen.at(-1)).toBe(result.pageCount - 1);
    for (let index = 1; index < pagesSeen.length; index++) {
      expect(pagesSeen[index]).toBe(pagesSeen[index - 1] + 1);
    }
  });

  it("flows downward within a page", () => {
    const result = layoutDocument(
      [
        { kind: "paragraph", text: "first" },
        { kind: "paragraph", text: "second" },
        { kind: "paragraph", text: "third" },
      ],
      { pageSize: "a4" },
      fontMeasure,
    );
    expect(result.lines.map((line) => line.page)).toEqual([0, 0, 0]);
    expect(result.lines[0].y).toBeGreaterThan(result.lines[1].y);
    expect(result.lines[1].y).toBeGreaterThan(result.lines[2].y);
  });

  it("uses bold, larger type for headings than for body text", () => {
    const result = layoutDocument(
      [
        { kind: "heading", level: 1, text: "Title" },
        { kind: "paragraph", text: "Body" },
      ],
      { pageSize: "a4" },
      fontMeasure,
    );
    expect(result.lines[0].font).toBe("bold");
    expect(result.lines[0].size).toBe(headingSize(1));
    expect(result.lines[1].font).toBe("regular");
    expect(result.lines[1].size).toBe(BODY_SIZE);
    expect(result.lines[0].size).toBeGreaterThan(result.lines[1].size);
  });

  it("keeps blank code lines as advancing empty lines", () => {
    const result = layoutDocument(
      [{ kind: "code", text: "first\n\nsecond" }],
      { pageSize: "a4" },
      fontMeasure,
    );
    expect(result.lines.map((line) => line.text)).toEqual(["first", "", "second"]);
    expect(result.lines[1].y).toBeLessThan(result.lines[0].y);
    expect(result.lines[2].y).toBeLessThan(result.lines[1].y);
  });

  it("prefixes list markers and indents list items", () => {
    const result = layoutDocument(
      [{ kind: "list-item", text: "one", marker: "•" }],
      { pageSize: "a4" },
      fontMeasure,
    );
    expect(result.lines[0].text).toBe("• one");
    expect(result.lines[0].x).toBeGreaterThan(PAGE_MARGIN);
  });

  it("emits a horizontal rule as a non-text line", () => {
    const result = layoutDocument(
      [{ kind: "paragraph", text: "above" }, { kind: "rule", text: "" }, { kind: "paragraph", text: "below" }],
      { pageSize: "a4" },
      fontMeasure,
    );
    const rule = result.lines.find((line) => line.ruleWidth !== undefined);
    expect(rule).toBeDefined();
    expect(rule?.text).toBe("");
    expect(rule?.ruleWidth).toBeGreaterThan(0);
  });
});

describe("parseMarkdownBlocks", () => {
  it("parses headings, paragraphs, lists, quotes and code", () => {
    const blocks = parseMarkdownBlocks(
      "# Title\n\nHello **world**.\n\n- one\n- two\n\n> quoted\n\n```js\nconst x = 1;\n```",
    );
    expect(blocks.map((block) => block.kind)).toEqual([
      "heading",
      "paragraph",
      "list-item",
      "list-item",
      "quote",
      "code",
    ]);
    expect(blocks[0]).toMatchObject({ level: 1, text: "Title" });
    expect(blocks[1].text).toBe("Hello world.");
    expect(blocks[2].marker).toBe("•");
    expect(blocks[5]).toMatchObject({ language: "js", text: "const x = 1;" });
  });

  it("numbers ordered list items", () => {
    const blocks = parseMarkdownBlocks("1. first\n2. second");
    expect(blocks.map((block) => block.marker)).toEqual(["1.", "2."]);
  });

  it("treats plain text as a paragraph", () => {
    expect(parseMarkdownBlocks("Just some text")).toEqual([
      { kind: "paragraph", text: "Just some text" },
    ]);
  });

  it("returns nothing for blank markdown", () => {
    expect(parseMarkdownBlocks("")).toEqual([]);
    expect(parseMarkdownBlocks("   \n\n  ")).toEqual([]);
  });
});
