import { describe, expect, it } from "vitest";
import {
  buildAxiosSnippet,
  buildCurl,
  buildFetchSnippet,
  formatDuration,
  parseHeaderLines,
  prettyResponseBody,
  statusTone,
  type HttpRequestSpec,
} from "./http-client";

function spec(overrides: Partial<HttpRequestSpec> = {}): HttpRequestSpec {
  return { method: "GET", url: "https://api.example.com/users", headers: [], ...overrides };
}

describe("parseHeaderLines", () => {
  it("parses one header per line and ignores blanks and comments", () => {
    const { headers, errors } = parseHeaderLines(
      [
        "# a comment",
        "Content-Type: application/json",
        "",
        "  Accept : text/plain  ",
        "X-Trace: abc:def",
      ].join("\n"),
    );
    expect(errors).toEqual([]);
    expect(headers).toEqual([
      { name: "Content-Type", value: "application/json" },
      { name: "Accept", value: "text/plain" },
      { name: "X-Trace", value: "abc:def" },
    ]);
  });

  it("handles CRLF line endings", () => {
    expect(parseHeaderLines("A: 1\r\nB: 2\r\n").headers).toEqual([
      { name: "A", value: "1" },
      { name: "B", value: "2" },
    ]);
  });

  it("keeps headers with empty values", () => {
    expect(parseHeaderLines("X-Empty:").headers).toEqual([{ name: "X-Empty", value: "" }]);
  });

  it("reports malformed lines with their line numbers", () => {
    const { headers, errors } = parseHeaderLines("Good: yes\nnot a header\n: no name");
    expect(headers).toEqual([{ name: "Good", value: "yes" }]);
    expect(errors).toHaveLength(2);
    expect(errors[0]).toContain("Line 2");
    expect(errors[0]).toContain("not a header");
    expect(errors[1]).toContain("Line 3");
    expect(errors[1]).toContain("empty");
  });

  it("returns empty results for empty text", () => {
    expect(parseHeaderLines("")).toEqual({ headers: [], errors: [] });
    expect(parseHeaderLines("  \n# only comments\n").errors).toEqual([]);
  });
});

describe("buildCurl", () => {
  it("omits -X for GET", () => {
    expect(buildCurl(spec())).toBe("curl \\\n  'https://api.example.com/users'");
  });

  it("includes the method, headers and a raw body", () => {
    const curl = buildCurl({
      method: "post",
      url: "https://api.example.com/users",
      headers: [
        { name: "Content-Type", value: "application/json" },
        { name: "Accept", value: "application/json" },
      ],
      body: '{"name":"Ada"}',
    });
    expect(curl).toBe(
      [
        "curl \\",
        "  -X POST \\",
        "  -H 'Content-Type: application/json' \\",
        "  -H 'Accept: application/json' \\",
        `  --data-raw '{"name":"Ada"}' \\`,
        "  'https://api.example.com/users'",
      ].join("\n"),
    );
  });

  it("escapes embedded single quotes shell-style", () => {
    const curl = buildCurl(
      spec({ headers: [{ name: "X-Note", value: "it's fine" }], body: `{"quote":"it's"}` }),
    );
    expect(curl).toContain("-H 'X-Note: it'\\''s fine'");
    expect(curl).toContain("--data-raw '{\"quote\":\"it'\\''s\"}'");
  });

  it("omits the body line for missing or blank bodies", () => {
    expect(buildCurl(spec({ method: "POST" }))).not.toContain("--data-raw");
    expect(buildCurl(spec({ method: "POST", body: "" }))).not.toContain("--data-raw");
    expect(buildCurl(spec({ method: "POST", body: "   " }))).not.toContain("--data-raw");
  });
});

describe("buildFetchSnippet", () => {
  it("builds a fetch call with method, headers and a JSON body", () => {
    const snippet = buildFetchSnippet({
      method: "POST",
      url: "https://api.example.com/users",
      headers: [{ name: "Content-Type", value: "application/json" }],
      body: '{"name":"Ada"}',
    });
    expect(snippet).toBe(
      [
        'fetch("https://api.example.com/users", {',
        '  method: "POST",',
        "  headers: {",
        '    "Content-Type": "application/json"',
        "  },",
        '  body: JSON.stringify({"name":"Ada"})',
        "});",
      ].join("\n"),
    );
  });

  it("uses an empty headers object and keeps GET explicit", () => {
    const snippet = buildFetchSnippet(spec());
    expect(snippet).toContain('fetch("https://api.example.com/users"');
    expect(snippet).toContain('method: "GET"');
    expect(snippet).toContain("headers: {}");
    expect(snippet).not.toContain("body:");
  });

  it("quotes header names and values safely", () => {
    const snippet = buildFetchSnippet(
      spec({ headers: [{ name: 'X-"Quote"', value: "back\\slash" }] }),
    );
    expect(snippet).toContain('"X-\\"Quote\\"": "back\\\\slash"');
  });

  it("falls back to a quoted string for a non-JSON body", () => {
    expect(buildFetchSnippet(spec({ method: "POST", body: "hello world" }))).toContain(
      'body: JSON.stringify("hello world")',
    );
  });
});

describe("buildAxiosSnippet", () => {
  it("builds an axios config object", () => {
    const snippet = buildAxiosSnippet({
      method: "PUT",
      url: "https://api.example.com/users/1",
      headers: [{ name: "Content-Type", value: "application/json" }],
      body: '{"name":"Ada"}',
    });
    expect(snippet).toBe(
      [
        "axios({",
        '  method: "put",',
        '  url: "https://api.example.com/users/1",',
        "  headers: {",
        '    "Content-Type": "application/json"',
        "  },",
        '  data: {"name":"Ada"}',
        "});",
      ].join("\n"),
    );
  });

  it("omits data without a body and uses an empty headers object", () => {
    const snippet = buildAxiosSnippet(spec());
    expect(snippet).toContain('method: "get"');
    expect(snippet).toContain("headers: {}");
    expect(snippet).not.toContain("data:");
  });

  it("keeps a non-JSON body as a quoted string", () => {
    expect(buildAxiosSnippet(spec({ body: "plain text" }))).toContain('data: "plain text"');
  });
});

describe("prettyResponseBody", () => {
  it("pretty-prints JSON with two spaces", () => {
    expect(prettyResponseBody('{"a":1,"b":[2,3]}')).toEqual({
      text: '{\n  "a": 1,\n  "b": [\n    2,\n    3\n  ]\n}',
      json: true,
    });
  });

  it("returns non-JSON text unchanged", () => {
    expect(prettyResponseBody("<html>hi</html>", "text/html")).toEqual({
      text: "<html>hi</html>",
      json: false,
    });
    expect(prettyResponseBody("{not json")).toEqual({ text: "{not json", json: false });
    expect(prettyResponseBody("")).toEqual({ text: "", json: false });
  });

  it("does not treat binary payloads as JSON", () => {
    expect(prettyResponseBody('{"a":1}', "image/png")).toEqual({ text: '{"a":1}', json: false });
    expect(prettyResponseBody('{"a":1}', "application/octet-stream").json).toBe(false);
  });

  it("still parses JSON served as text/plain", () => {
    expect(prettyResponseBody('{"a":1}', "text/plain")).toEqual({
      text: '{\n  "a": 1\n}',
      json: true,
    });
  });
});

describe("formatDuration", () => {
  it("uses milliseconds under one second", () => {
    expect(formatDuration(0)).toBe("0 ms");
    expect(formatDuration(12.4)).toBe("12 ms");
    expect(formatDuration(123)).toBe("123 ms");
    expect(formatDuration(999)).toBe("999 ms");
  });

  it("uses seconds from one second up", () => {
    expect(formatDuration(1000)).toBe("1.00 s");
    expect(formatDuration(1240)).toBe("1.24 s");
    expect(formatDuration(12345)).toBe("12.35 s");
  });

  it("guards against invalid values", () => {
    expect(formatDuration(-5)).toBe("0 ms");
    expect(formatDuration(Number.NaN)).toBe("0 ms");
    expect(formatDuration(Number.POSITIVE_INFINITY)).toBe("0 ms");
  });
});

describe("statusTone", () => {
  it("maps each HTTP status class", () => {
    expect(statusTone(100)).toBe("info");
    expect(statusTone(200)).toBe("ok");
    expect(statusTone(204)).toBe("ok");
    expect(statusTone(301)).toBe("redirect");
    expect(statusTone(304)).toBe("redirect");
    expect(statusTone(400)).toBe("warn");
    expect(statusTone(404)).toBe("warn");
    expect(statusTone(429)).toBe("warn");
    expect(statusTone(500)).toBe("err");
    expect(statusTone(503)).toBe("err");
  });

  it("falls back to info for unknown codes", () => {
    expect(statusTone(0)).toBe("info");
    expect(statusTone(99)).toBe("info");
    expect(statusTone(600)).toBe("info");
    expect(statusTone(Number.NaN)).toBe("info");
  });
});
