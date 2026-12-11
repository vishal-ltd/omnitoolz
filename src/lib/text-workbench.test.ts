import { describe, expect, it } from "vitest";
import {
  analyzeTextDetailed,
  duplicateLines,
  duplicateWords,
  escapeRegExp,
  extractMatches,
  findReplace,
  slugify,
  type ExtractKind,
} from "./text-workbench";

const KINDS: ExtractKind[] = [
  "emails",
  "urls",
  "numbers",
  "phones",
  "hashtags",
  "mentions",
  "dates",
];

describe("extractMatches", () => {
  it("returns nothing for empty or blank text", () => {
    for (const kind of KINDS) {
      expect(extractMatches("", kind)).toEqual([]);
      expect(extractMatches("   \n\t", kind)).toEqual([]);
    }
  });

  it("extracts emails and ignores surrounding punctuation", () => {
    expect(
      extractMatches("Write to jane.doe@example.com, or (team+ops@sub.example.co.uk)!", "emails"),
    ).toEqual(["jane.doe@example.com", "team+ops@sub.example.co.uk"]);
  });

  it("extracts URLs with and without a scheme", () => {
    expect(
      extractMatches(
        "See https://example.com/page, docs.example.org/guide and www.test.io.",
        "urls",
      ),
    ).toEqual(["https://example.com/page", "docs.example.org/guide", "www.test.io"]);
  });

  it("does not treat an email address as a URL", () => {
    expect(extractMatches("Mail jane@example.com", "urls")).toEqual([]);
  });

  it("extracts numbers including decimals and thousands separators", () => {
    expect(extractMatches("2 apples, 10.5 pears and 1,000 plums", "numbers")).toEqual([
      "2",
      "10.5",
      "1,000",
    ]);
  });

  it("extracts phone numbers with +, spaces, dashes and parentheses", () => {
    expect(extractMatches("Call +1 (555) 123-4567 or 555.987.6543.", "phones")).toEqual([
      "+1 (555) 123-4567",
      "555.987.6543",
    ]);
  });

  it("does not mistake a date for a phone number", () => {
    expect(extractMatches("Due 2026-12-09", "phones")).toEqual([]);
  });

  it("extracts hashtags, including unicode letters", () => {
    expect(extractMatches("Go #launch and #café_life, not # alone", "hashtags")).toEqual([
      "#launch",
      "#café_life",
    ]);
  });

  it("extracts mentions but not the domain of an email", () => {
    expect(extractMatches("Hi @jane_doe, ping @bob. Mail jane@example.com", "mentions")).toEqual([
      "@jane_doe",
      "@bob",
    ]);
  });

  it("extracts ISO and day-first dates and drops impossible ones", () => {
    expect(
      extractMatches("From 2026-12-09 to 09/12/2026, not 99/99/2026 or 2026-13-40", "dates"),
    ).toEqual(["2026-12-09", "09/12/2026"]);
  });

  it("dedupes matches while preserving first-seen order", () => {
    expect(extractMatches("#b #a #b #a #c", "hashtags")).toEqual(["#b", "#a", "#c"]);
    expect(extractMatches("a@b.com x a@b.com", "emails")).toEqual(["a@b.com"]);
  });
});

describe("findReplace", () => {
  it("replaces literal text and counts every match", () => {
    expect(
      findReplace("one fish, two fish", "fish", "cat", { regex: false, caseSensitive: true }),
    ).toEqual({ result: "one cat, two cat", count: 2 });
  });

  it("treats regex characters literally outside regex mode", () => {
    expect(findReplace("1+1=2", "+", "-", { regex: false, caseSensitive: true })).toEqual({
      result: "1-1=2",
      count: 1,
    });
  });

  it("respects case sensitivity", () => {
    expect(
      findReplace("Hello hello HELLO", "hello", "hi", { regex: false, caseSensitive: true }),
    ).toEqual({ result: "Hello hi HELLO", count: 1 });
    expect(
      findReplace("Hello hello HELLO", "hello", "hi", { regex: false, caseSensitive: false }),
    ).toEqual({ result: "hi hi hi", count: 3 });
  });

  it("supports regular expressions with capture groups", () => {
    expect(
      findReplace("Jane Doe", "(\\w+) (\\w+)", "$2, $1", { regex: true, caseSensitive: true }),
    ).toEqual({ result: "Doe, Jane", count: 1 });
    expect(findReplace("a1 b2 c3", "\\d", "#", { regex: true, caseSensitive: true })).toEqual({
      result: "a# b# c#",
      count: 3,
    });
  });

  it("applies case-insensitive regex flags", () => {
    expect(findReplace("Foo foo FOO", "foo", "bar", { regex: true, caseSensitive: false })).toEqual(
      { result: "bar bar bar", count: 3 },
    );
  });

  it("keeps $ literal in the replacement outside regex mode", () => {
    expect(findReplace("price", "price", "$5", { regex: false, caseSensitive: true })).toEqual({
      result: "$5",
      count: 1,
    });
  });

  it("is a no-op when there is nothing to search for", () => {
    expect(findReplace("abc", "", "x", { regex: false, caseSensitive: true })).toEqual({
      result: "abc",
      count: 0,
    });
    expect(findReplace("", "a", "b", { regex: false, caseSensitive: true })).toEqual({
      result: "",
      count: 0,
    });
  });

  it("throws a friendly error for an invalid regex", () => {
    expect(() =>
      findReplace("abc", "(", "x", { regex: true, caseSensitive: true }),
    ).toThrow("That regular expression isn't valid. Check the pattern and try again.");
  });
});

describe("duplicateLines", () => {
  it("returns repeated lines most frequent first", () => {
    expect(duplicateLines("apple\nbanana\napple\ncherry\nbanana\napple")).toEqual([
      { line: "apple", count: 3 },
      { line: "banana", count: 2 },
    ]);
  });

  it("handles CRLF input and ignores blank lines", () => {
    expect(duplicateLines("a\r\na\r\n\r\nb")).toEqual([{ line: "a", count: 2 }]);
  });

  it("breaks frequency ties alphabetically", () => {
    expect(duplicateLines("b\na\nb\na")).toEqual([
      { line: "a", count: 2 },
      { line: "b", count: 2 },
    ]);
  });

  it("returns nothing for unique or empty text", () => {
    expect(duplicateLines("a\nb\nc")).toEqual([]);
    expect(duplicateLines("")).toEqual([]);
  });
});

describe("duplicateWords", () => {
  it("counts case-insensitively and sorts by frequency", () => {
    expect(duplicateWords("The quick the QUICK fox the")).toEqual([
      { word: "the", count: 3 },
      { word: "quick", count: 2 },
    ]);
  });

  it("ignores punctuation around words", () => {
    expect(duplicateWords("hello, hello! hello.")).toEqual([{ word: "hello", count: 3 }]);
  });

  it("keeps apostrophes and hyphens inside words", () => {
    expect(duplicateWords("don't don't well-known well-known")).toEqual([
      { word: "don't", count: 2 },
      { word: "well-known", count: 2 },
    ]);
  });

  it("returns nothing for unique or empty text", () => {
    expect(duplicateWords("one two three")).toEqual([]);
    expect(duplicateWords("")).toEqual([]);
  });
});

describe("analyzeTextDetailed", () => {
  it("returns zeroed stats for empty text", () => {
    expect(analyzeTextDetailed("")).toEqual({
      characters: 0,
      words: 0,
      sentences: 0,
      paragraphs: 0,
      lines: 0,
      uniqueWords: 0,
      longestWord: "",
      readingMinutes: 0,
      speakingMinutes: 0,
    });
  });

  it("counts words, sentences, paragraphs, lines and unique words", () => {
    const stats = analyzeTextDetailed("Hello world. Hello again!\n\nSecond paragraph here.");
    expect(stats.words).toBe(7);
    expect(stats.sentences).toBe(3);
    expect(stats.paragraphs).toBe(2);
    expect(stats.lines).toBe(3);
    expect(stats.uniqueWords).toBe(6);
    expect(stats.longestWord).toBe("paragraph");
  });

  it("counts characters as code points", () => {
    expect(analyzeTextDetailed("a😀").characters).toBe(2);
  });

  it("derives reading and speaking time from the word count", () => {
    const stats = analyzeTextDetailed("one two three four five");
    expect(stats.readingMinutes).toBeCloseTo(5 / 200);
    expect(stats.speakingMinutes).toBeCloseTo(5 / 130);
  });

  it("handles unicode words", () => {
    const stats = analyzeTextDetailed("naïve résumé naïve");
    expect(stats.words).toBe(3);
    expect(stats.uniqueWords).toBe(2);
    expect(stats.longestWord).toBe("résumé");
  });
});

describe("slugify", () => {
  it("strips accents and lowercases", () => {
    expect(slugify("Café déjà vu")).toBe("cafe-deja-vu");
    expect(slugify("Über Straße")).toBe("uber-strasse");
    expect(slugify("Æther œuvre smørrebrød")).toBe("aether-oeuvre-smorrebrod");
    expect(slugify("Łódź")).toBe("lodz");
  });

  it("collapses punctuation, whitespace and emoji into single separators", () => {
    expect(slugify("  Hello,   World!!  ")).toBe("hello-world");
    expect(slugify("rock 🎸 & roll")).toBe("rock-roll");
    expect(slugify("a---b___c")).toBe("a-b-c");
  });

  it("supports a custom separator", () => {
    expect(slugify("Hello World", "_")).toBe("hello_world");
    expect(slugify("Hello World", "")).toBe("helloworld");
    expect(slugify("Hello World", ".")).toBe("hello.world");
  });

  it("keeps unicode letters that have no ASCII form", () => {
    expect(slugify("日本語 テスト")).toBe("日本語-テスト");
  });

  it("returns an empty string when nothing is left", () => {
    expect(slugify("")).toBe("");
    expect(slugify("!!! 🎉")).toBe("");
  });
});

describe("escapeRegExp", () => {
  it("escapes every regex metacharacter", () => {
    expect(escapeRegExp("a.b*c+d?e^f$g{h}i(j)k|l[m]n\\o")).toBe(
      "a\\.b\\*c\\+d\\?e\\^f\\$g\\{h\\}i\\(j\\)k\\|l\\[m\\]n\\\\o",
    );
  });

  it("produces a pattern that matches the original text literally", () => {
    const text = "price: $9.99 (incl. tax) [sic]";
    expect(new RegExp(escapeRegExp(text)).test(text)).toBe(true);
    expect(new RegExp(escapeRegExp(text)).test("price: 999")).toBe(false);
  });

  it("leaves plain text untouched", () => {
    expect(escapeRegExp("hello world")).toBe("hello world");
    expect(escapeRegExp("")).toBe("");
  });
});
