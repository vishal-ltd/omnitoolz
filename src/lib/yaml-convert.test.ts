import { describe, expect, it } from "vitest";
import { formatYaml, jsonToYaml, parseYamlToJson } from "./yaml-convert";

describe("parseYamlToJson", () => {
  it("parses nested mappings and sequences", () => {
    const result = parseYamlToJson("name: Ada\nroles:\n  - admin\n  - editor\nactive: true\n");
    expect(result.error).toBeNull();
    expect(result.value).toEqual({ name: "Ada", roles: ["admin", "editor"], active: true });
  });

  it("resolves anchors and aliases", () => {
    const result = parseYamlToJson("base: &base\n  x: 1\ncopy: *base\n");
    expect(result.error).toBeNull();
    expect(result.value).toEqual({ base: { x: 1 }, copy: { x: 1 } });
  });

  it("keeps multiline block scalars as strings", () => {
    const result = parseYamlToJson("message: |\n  line one\n  line two\n");
    expect(result.error).toBeNull();
    expect(result.value).toEqual({ message: "line one\nline two\n" });
  });

  it("returns null for empty input", () => {
    expect(parseYamlToJson("")).toEqual({ value: null, error: null });
    expect(parseYamlToJson("   \n")).toEqual({ value: null, error: null });
  });

  it("reports invalid YAML with a friendly line number", () => {
    const result = parseYamlToJson("a: 1\nb: [1, 2");
    expect(result.value).toBeNull();
    expect(result.error).toMatch(/^Line 2: /);
    expect(result.error).toContain("end with a ]");
    // The engine's code frame is not part of the friendly message.
    expect(result.error).not.toContain("\n");
  });

  it("rejects duplicate keys instead of silently overwriting", () => {
    const result = parseYamlToJson("a: 1\na: 2\n");
    expect(result.value).toBeNull();
    expect(result.error).toMatch(/^Line 2: /);
  });

  it("rejects multiple documents", () => {
    const result = parseYamlToJson("a: 1\n---\nb: 2\n");
    expect(result.value).toBeNull();
    expect(result.error).toContain("multiple documents");
  });
});

describe("jsonToYaml", () => {
  it("converts JSON to YAML with 2-space indentation and key order", () => {
    const result = jsonToYaml('{"b":1,"a":{"c":2}}');
    expect(result.error).toBeNull();
    expect(result.value).toBe("b: 1\na:\n  c: 2\n");
  });

  it("renders multiline JSON strings as block scalars", () => {
    const result = jsonToYaml('{"message":"line one\\nline two"}');
    expect(result.error).toBeNull();
    expect(result.value).toContain("message: |-");
    expect(result.value).toContain("  line one");
    expect(result.value).toContain("  line two");
  });

  it("keeps long strings on one line", () => {
    const long = "x".repeat(120);
    const result = jsonToYaml(JSON.stringify({ long }));
    expect(result.error).toBeNull();
    expect(result.value?.trimEnd()).toBe(`long: ${long}`);
  });

  it("converts arrays and top-level scalars", () => {
    expect(jsonToYaml("[1, 2]").value).toBe("- 1\n- 2\n");
    expect(jsonToYaml('"hello"').value).toBe("hello\n");
    expect(jsonToYaml("null").value).toBe("null\n");
  });

  it("reports invalid JSON input", () => {
    const result = jsonToYaml('{"a": }');
    expect(result.value).toBe("");
    expect(result.error).toMatch(/^That isn't valid JSON: /);
  });

  it("reports empty input as invalid JSON", () => {
    expect(jsonToYaml("").error).toMatch(/valid JSON/);
  });
});

describe("formatYaml", () => {
  it("reindents nested mappings and sequences with 2 spaces", () => {
    const result = formatYaml("a:\n    b: 1\n    c:\n        - 1\n");
    expect(result.error).toBeNull();
    expect(result.value).toBe("a:\n  b: 1\n  c:\n    - 1\n");
  });

  it("preserves key order, including integer-like keys", () => {
    const result = formatYaml("2: x\n1: y\nb: 1\na: 2\n");
    expect(result.error).toBeNull();
    expect(result.value).toBe("2: x\n1: y\nb: 1\na: 2\n");
  });

  it("preserves comments and block scalars", () => {
    const result = formatYaml("# top comment\nmessage: |\n  line one\n  line two\n");
    expect(result.error).toBeNull();
    expect(result.value).toContain("# top comment");
    expect(result.value).toContain("message: |");
    expect(result.value).toContain("  line one\n  line two");
  });

  it("returns empty output for empty input", () => {
    expect(formatYaml("")).toEqual({ value: "", error: null });
    expect(formatYaml("   \n")).toEqual({ value: "", error: null });
  });

  it("keeps comment-only documents", () => {
    expect(formatYaml("# just a comment\n")).toEqual({ value: "# just a comment", error: null });
  });

  it("reports invalid YAML with a line number", () => {
    const result = formatYaml("a: 1\nb: [1, 2");
    expect(result.value).toBe("");
    expect(result.error).toMatch(/^Line 2: /);
  });

  it("rejects multiple documents", () => {
    const result = formatYaml("a: 1\n---\nb: 2\n");
    expect(result.value).toBe("");
    expect(result.error).toContain("multiple documents");
  });
});
