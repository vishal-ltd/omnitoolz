import { describe, expect, it } from "vitest";
import {
  diffJson,
  escapeJson,
  evaluateJsonPath,
  extractJsonPath,
  flattenJson,
  generateMockData,
  generateMockRows,
  jsonToTypescript,
  mockRowsToCsv,
  seededRandom,
  sortKeys,
  unescapeJson,
  unflattenJson,
} from "./json-toolkit";

describe("sortKeys", () => {
  it("sorts every object level and keeps arrays in order", () => {
    const input = { b: 1, a: { d: 2, c: [{ z: 1, y: 2 }] } };
    expect(sortKeys(input)).toEqual({ a: { c: [{ y: 2, z: 1 }], d: 2 }, b: 1 });
  });

  it("leaves primitives alone", () => {
    expect(sortKeys(42)).toBe(42);
    expect(sortKeys("x")).toBe("x");
    expect(sortKeys(null)).toBeNull();
  });
});

describe("flatten / unflatten", () => {
  const sample = { user: { name: "Ada", roles: ["admin", "dev"] }, active: true };

  it("flattens nested objects and arrays to dot paths", () => {
    expect(flattenJson(sample)).toEqual({
      "user.name": "Ada",
      "user.roles.0": "admin",
      "user.roles.1": "dev",
      active: true,
    });
  });

  it("round-trips back to the original tree (arrays included)", () => {
    expect(unflattenJson(flattenJson(sample))).toEqual(sample);
  });

  it("keeps empty containers", () => {
    expect(flattenJson({ list: [] })).toEqual({ "list": [] });
    expect(unflattenJson({ a: {} })).toEqual({ a: {} });
  });
});

describe("escape / unescape", () => {
  it("round-trips quotes, slashes and newlines", () => {
    const text = 'He said "hi"\nand left \\ quietly';
    expect(unescapeJson(escapeJson(text))).toBe(text);
  });

  it("escapes without the surrounding quotes", () => {
    expect(escapeJson('a"b')).toBe('a\\"b');
    expect(escapeJson("a\nb")).toBe("a\\nb");
  });

  it("rejects invalid escapes", () => {
    expect(() => unescapeJson("bad \\x escape")).toThrow(SyntaxError);
  });
});

describe("jsonToTypescript", () => {
  it("generates interfaces for nested objects", () => {
    const output = jsonToTypescript(
      { name: "Ada", age: 36, tags: ["math"], address: { city: "London" } },
      "Person",
    );
    expect(output).toContain("export interface Person {");
    expect(output).toContain("name: string;");
    expect(output).toContain("age: number;");
    expect(output).toContain("tags: string[];");
    expect(output).toContain("address: Address;");
    expect(output).toContain("export interface Address {");
  });

  it("handles arrays of objects and empty arrays", () => {
    const output = jsonToTypescript({ items: [{ id: 1 }], empty: [] }, "Root");
    expect(output).toContain("items: ItemsItem[];");
    expect(output).toContain("empty: unknown[];");
  });

  it("handles a top-level primitive", () => {
    expect(jsonToTypescript("hello", "Value")).toBe("export type Value = string;");
  });
});

describe("extractJsonPath", () => {
  const data = { a: { b: [{ c: 7 }, { c: 8 }] } };

  it("reads dot and bracket paths", () => {
    expect(extractJsonPath(data, "a.b[1].c")).toBe(8);
    expect(extractJsonPath(data, "a.b.0.c")).toBe(7);
    expect(extractJsonPath(data, "a")).toEqual(data.a);
  });

  it("returns undefined for missing paths", () => {
    expect(extractJsonPath(data, "a.nope.c")).toBeUndefined();
    expect(extractJsonPath(data, "a.b[5].c")).toBeUndefined();
  });
});

describe("evaluateJsonPath", () => {
  const data = {
    store: {
      name: "Corner Shop",
      items: [
        { name: "Apple", price: 1.2, tags: ["fruit", "red"] },
        { name: "Bread", price: 3.5, tags: ["bakery"] },
      ],
    },
  };

  it("resolves the root", () => {
    expect(evaluateJsonPath(data, "$")).toEqual([data]);
  });

  it("reads dot notation and bracket keys", () => {
    expect(evaluateJsonPath(data, "$.store.name")).toEqual(["Corner Shop"]);
    expect(evaluateJsonPath(data, '$["store"]["name"]')).toEqual(["Corner Shop"]);
    expect(evaluateJsonPath(data, "$['store'].name")).toEqual(["Corner Shop"]);
  });

  it("reads array indexes, including numeric dot keys", () => {
    expect(evaluateJsonPath(data, "$.store.items[1].name")).toEqual(["Bread"]);
    expect(evaluateJsonPath(data, "$.store.items.0.tags[0]")).toEqual(["fruit"]);
  });

  it("expands wildcards over arrays and objects", () => {
    expect(evaluateJsonPath(data, "$.store.items[*].name")).toEqual(["Apple", "Bread"]);
    expect(evaluateJsonPath(data, "$.store.items[*].tags[*]")).toEqual([
      "fruit",
      "red",
      "bakery",
    ]);
    expect(evaluateJsonPath({ a: 1, b: 2 }, "$[*]")).toEqual([1, 2]);
  });

  it("returns an empty list when nothing matches", () => {
    expect(evaluateJsonPath(data, "$.store.items[5]")).toEqual([]);
    expect(evaluateJsonPath(data, "$.store.items[*].missing")).toEqual([]);
    expect(evaluateJsonPath(data, "$.nope.deep")).toEqual([]);
  });

  it("rejects malformed paths with a friendly error", () => {
    expect(() => evaluateJsonPath(data, "store.name")).toThrow(/\$/);
    expect(() => evaluateJsonPath(data, "$.store[")).toThrow(/\]/);
    expect(() => evaluateJsonPath(data, "$.store[abc]")).toThrow(/Unsupported/);
    expect(() => evaluateJsonPath(data, "$.store..name")).toThrow(/Empty key/);
  });
});

describe("diffJson", () => {
  it("reports nothing for identical documents (key order ignored)", () => {
    expect(diffJson({ a: 1, b: [1, 2] }, { b: [1, 2], a: 1 })).toEqual([]);
  });

  it("reports changed, added and removed object paths", () => {
    expect(diffJson({ a: 1, b: { c: 2 }, gone: true }, { a: 1, b: { c: 3 }, d: "new" })).toEqual([
      { kind: "changed", path: "$.b.c", before: 2, after: 3 },
      { kind: "removed", path: "$.gone", before: true },
      { kind: "added", path: "$.d", after: "new" },
    ]);
  });

  it("diffs arrays by index, reporting extra items", () => {
    expect(diffJson([1, 2, 3], [1, 4])).toEqual([
      { kind: "changed", path: "$[1]", before: 2, after: 4 },
      { kind: "removed", path: "$[2]", before: 3 },
    ]);
    expect(diffJson([1], [1, 2])).toEqual([{ kind: "added", path: "$[1]", after: 2 }]);
  });

  it("reports a changed path when the type changes", () => {
    expect(diffJson({ a: 1 }, { a: "1" })).toEqual([
      { kind: "changed", path: "$.a", before: 1, after: "1" },
    ]);
    expect(diffJson([1], { 0: 1 })).toEqual([
      { kind: "changed", path: "$", before: [1], after: { 0: 1 } },
    ]);
    expect(diffJson(null, {})).toEqual([
      { kind: "changed", path: "$", before: null, after: {} },
    ]);
  });

  it("quotes keys that are not identifiers", () => {
    expect(diffJson({ "first name": "Ada" }, { "first name": "Grace" })).toEqual([
      { kind: "changed", path: '$["first name"]', before: "Ada", after: "Grace" },
    ]);
  });
});

describe("mock data", () => {
  const sample = {
    id: "abc",
    name: "Ada Lovelace",
    email: "ada@example.com",
    age: 36,
    active: true,
    joined: "2020-01-01",
    tags: ["math"],
  };

  it("replays the same rows for the same seed and differs across seeds", () => {
    const first = generateMockRows(sample, { rows: 4, seed: 42 });
    expect(first).toHaveLength(4);
    expect(generateMockRows(sample, { rows: 4, seed: 42 })).toEqual(first);
    expect(generateMockRows(sample, { rows: 4, seed: 43 })).not.toEqual(first);
  });

  it("infers field types from keys and sample values", () => {
    const [row] = generateMockRows(sample, { rows: 1, seed: 7 }) as Array<Record<string, unknown>>;
    expect(typeof row.id).toBe("string");
    expect(String(row.id)).toMatch(/^[0-9a-f-]{36}$/);
    expect(typeof row.name).toBe("string");
    expect(String(row.email)).toMatch(/^[^@\s]+@[^@\s]+\.[^@\s]+$/);
    expect(typeof row.age).toBe("number");
    expect(row.age).toBeGreaterThanOrEqual(18);
    expect(row.age).toBeLessThanOrEqual(80);
    expect(typeof row.active).toBe("boolean");
    expect(String(row.joined)).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(Array.isArray(row.tags)).toBe(true);
    expect((row.tags as unknown[]).length).toBeGreaterThan(0);
  });

  it("generates nested objects and unique numeric ids per row", () => {
    const rows = generateMockRows(
      { id: 0, user: { name: "Ada", address: { city: "London" } } },
      { rows: 3, seed: 2 },
    ) as Array<Record<string, unknown>>;
    expect(rows.map((row) => row.id)).toEqual([1, 2, 3]);
    for (const row of rows) {
      const user = row.user as Record<string, unknown>;
      expect(typeof user.name).toBe("string");
      expect(typeof (user.address as Record<string, unknown>).city).toBe("string");
    }
  });

  it("uses the first array item as the row shape", () => {
    const rows = generateMockRows([{ title: "Hello", count: 2 }], { rows: 2, seed: 5 });
    expect(rows).toHaveLength(2);
    for (const row of rows) expect(Object.keys(row as object)).toEqual(["title", "count"]);
  });

  it("renders JSON and CSV output", () => {
    const json = generateMockData(sample, { rows: 2, seed: 1 });
    expect(JSON.parse(json)).toHaveLength(2);

    const csv = generateMockData(sample, { rows: 2, seed: 1, format: "csv" });
    const [header, ...lines] = csv.split("\n");
    expect(header).toBe("id,name,email,age,active,joined,tags");
    expect(lines).toHaveLength(2);
  });

  it("quotes CSV cells that contain commas, quotes or newlines", () => {
    expect(mockRowsToCsv([{ a: "x,y", b: 'q"z', c: "line\nbreak" }])).toBe(
      'a,b,c\n"x,y","q""z","line\nbreak"',
    );
    expect(mockRowsToCsv([1, 2])).toBe("value\n1\n2");
  });

  it("produces a deterministic seeded source", () => {
    const draw = () => {
      const source = seededRandom(99);
      return Array.from({ length: 5 }, () => source());
    };
    expect(draw()).toEqual(draw());
    expect(draw()).not.toEqual(
      (() => {
        const source = seededRandom(100);
        return Array.from({ length: 5 }, () => source());
      })(),
    );
  });
});
