import { describe, expect, it } from "vitest";
import { csvToJson, escapeCsvCell, jsonToCsv, parseCsv } from "./csv";

describe("parseCsv", () => {
  it("splits plain rows", () => {
    expect(parseCsv("a,b\n1,2")).toEqual([
      ["a", "b"],
      ["1", "2"],
    ]);
  });

  it("keeps quoted delimiters and escaped quotes", () => {
    expect(parseCsv('name,note\n"Doe, Jane","She said ""hi"""')).toEqual([
      ["name", "note"],
      ["Doe, Jane", 'She said "hi"'],
    ]);
  });

  it("keeps line breaks inside quoted fields", () => {
    expect(parseCsv('id,text\n1,"line one\nline two"')).toEqual([
      ["id", "text"],
      ["1", "line one\nline two"],
    ]);
  });

  it("handles CRLF, a BOM and a trailing newline", () => {
    expect(parseCsv("\uFEFFa;b\r\n1;2\r\n", ";")).toEqual([
      ["a", "b"],
      ["1", "2"],
    ]);
  });

  it("returns no rows for empty input", () => {
    expect(parseCsv("")).toEqual([]);
  });
});

describe("csvToJson", () => {
  it("maps a header row to object keys", () => {
    const json = JSON.parse(csvToJson("name,age\nAda,36\nLinus,55"));
    expect(json).toEqual([
      { name: "Ada", age: "36" },
      { name: "Linus", age: "55" },
    ]);
  });

  it("returns arrays when headers are off", () => {
    expect(JSON.parse(csvToJson("1,2\n3,4", { header: false }))).toEqual([
      ["1", "2"],
      ["3", "4"],
    ]);
  });

  it("uniquifies duplicate and empty headers", () => {
    const json = JSON.parse(csvToJson("a,a,\n1,2,3"));
    expect(Object.keys(json[0])).toEqual(["a", "a_2", "column_3"]);
  });

  it("pads short rows with empty strings", () => {
    expect(JSON.parse(csvToJson("a,b\n1"))).toEqual([{ a: "1", b: "" }]);
  });
});

describe("jsonToCsv", () => {
  it("uses the union of object keys", () => {
    const { csv, rows, columns } = jsonToCsv('[{"a":1},{"b":2}]');
    expect(csv).toBe("a,b\n1,\n,2");
    expect(rows).toBe(2);
    expect(columns).toBe(2);
  });

  it("escapes delimiters, quotes and newlines", () => {
    expect(escapeCsvCell('a,"b"', ",")).toBe('"a,""b"""');
    expect(escapeCsvCell("plain", ",")).toBe("plain");
  });

  it("keeps arrays of arrays rectangular", () => {
    expect(jsonToCsv("[[1,2],[3,4]]").csv).toBe("1,2\n3,4");
  });

  it("wraps primitives in a single column", () => {
    expect(jsonToCsv('["a","b"]').csv).toBe("value\na\nb");
  });

  it("returns an empty result for an empty array", () => {
    expect(jsonToCsv("[]")).toEqual({ csv: "", rows: 0, columns: 0 });
  });

  it("rejects invalid JSON", () => {
    expect(() => jsonToCsv("{oops")).toThrow(SyntaxError);
  });
});
