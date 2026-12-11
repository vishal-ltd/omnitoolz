import { describe, expect, it } from "vitest";
import {
  assemblePlayground,
  formatConsoleMessage,
  PLAYGROUND_MESSAGE_TYPE,
} from "./playground";

describe("assemblePlayground", () => {
  it("embeds HTML and CSS raw and the JS source", () => {
    const srcdoc = assemblePlayground({
      html: '<h1 id="hi">Hi & welcome</h1>',
      css: "body { color: red; }",
      js: "console.log('hello');",
    });
    expect(srcdoc).toContain('<h1 id="hi">Hi & welcome</h1>');
    expect(srcdoc).toContain("body { color: red; }");
    expect(srcdoc).toContain("console.log('hello');");
    expect(srcdoc.startsWith("<!doctype html>")).toBe(true);
  });

  it("injects the console bridge: postMessage, log/warn/error and window.onerror", () => {
    const srcdoc = assemblePlayground({ html: "", css: "", js: "" });
    expect(srcdoc).toContain("postMessage");
    expect(srcdoc).toContain(PLAYGROUND_MESSAGE_TYPE);
    expect(srcdoc).toContain('["log", "warn", "error"]');
    expect(srcdoc).toContain("window.onerror");
    expect(srcdoc).toContain("document.createElement(\"script\")");
  });

  /*
    Choice: HTML and CSS are injected raw (the sandbox is the security
    boundary), but user JS is embedded as a JSON string with every "<" escaped
    as \u003c and executed as a real script element. A hostile `</script>` in
    the JS therefore cannot terminate the bridge script and become markup.
  */
  it("keeps hostile closing tags in user JS from breaking out of the script", () => {
    const js =
      'const closing = "</script><script>alert(1)</script>";\nconst comment = "<!--";\nconsole.log(closing, comment);';
    const srcdoc = assemblePlayground({ html: "", css: "", js });

    // Exactly one real closing tag: the bridge's own.
    expect(srcdoc.match(/<\/script>/g)).toHaveLength(1);
    expect(srcdoc).not.toContain("</script><script>alert(1)");
    expect(srcdoc).not.toContain("<!--");
    expect(srcdoc).toContain("\\u003c/script>");
    expect(srcdoc).toContain("\\u003c!--");

    // The embedded literal still decodes to the exact source the user wrote.
    const embedded = srcdoc.match(/var userSource = (".*");/);
    expect(embedded).not.toBeNull();
    expect(JSON.parse(embedded![1])).toBe(js);
  });

  it("produces a bridge script that parses as JavaScript", () => {
    const srcdoc = assemblePlayground({ html: "<p>x</p>", css: "", js: "console.log(1);" });
    const bridge = srcdoc.match(/<script>([\s\S]*)<\/script>/);
    expect(bridge).not.toBeNull();
    // new Function only compiles, it never executes the bridge.
    expect(() => new Function(bridge![1])).not.toThrow();
  });

  it("round-trips quotes, backslashes and newlines in JS", () => {
    const js = 'const path = "C:\\\\temp\\\\file";\nconsole.log("done");';
    const srcdoc = assemblePlayground({ html: "", css: "", js });
    const embedded = srcdoc.match(/var userSource = (".*");/);
    expect(embedded).not.toBeNull();
    expect(JSON.parse(embedded![1])).toBe(js);
  });
});

describe("formatConsoleMessage", () => {
  it("passes strings through and stringifies primitives", () => {
    expect(formatConsoleMessage("hello")).toBe("hello");
    expect(formatConsoleMessage(42)).toBe("42");
    expect(formatConsoleMessage(true)).toBe("true");
    expect(formatConsoleMessage(null)).toBe("null");
    expect(formatConsoleMessage(undefined)).toBe("undefined");
  });

  it("pretty-prints objects and arrays", () => {
    expect(formatConsoleMessage({ a: 1 })).toBe('{\n  "a": 1\n}');
    expect(formatConsoleMessage([1, 2])).toBe("[\n  1,\n  2\n]");
  });

  it("prints errors by stack or name and message", () => {
    expect(formatConsoleMessage(new Error("boom"))).toContain("boom");
  });

  it("labels functions", () => {
    function doThing() {}
    expect(formatConsoleMessage(doThing)).toBe("[Function doThing]");
  });

  it("survives circular objects", () => {
    const circular: Record<string, unknown> = {};
    circular.self = circular;
    expect(formatConsoleMessage(circular)).toBe("[object Object]");
  });
});
