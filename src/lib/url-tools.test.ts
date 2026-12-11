import { describe, expect, it } from "vitest";
import { normalizeUrlInput, parseUrl } from "./url-tools";

describe("normalizeUrlInput", () => {
  it("keeps explicit schemes and adds https to bare hosts", () => {
    expect(normalizeUrlInput("https://example.com/a")).toBe("https://example.com/a");
    expect(normalizeUrlInput("ftp://files.example.com")).toBe("ftp://files.example.com");
    expect(normalizeUrlInput("example.com/a")).toBe("https://example.com/a");
    expect(normalizeUrlInput("//example.com/a")).toBe("https://example.com/a");
    expect(normalizeUrlInput("  example.com  ")).toBe("https://example.com");
  });

  it("rejects blank input", () => {
    expect(normalizeUrlInput("")).toBeNull();
    expect(normalizeUrlInput("   ")).toBeNull();
  });
});

describe("parseUrl", () => {
  it("splits a full URL into its parts", () => {
    const parsed = parseUrl("https://user:pass@Example.COM:8443/docs/page.html?q=hello+world&tag=a&tag=b#section-2");
    expect(parsed).not.toBeNull();
    expect(parsed).toMatchObject({
      scheme: "https",
      host: "example.com",
      port: "8443",
      path: "/docs/page.html",
      hash: "section-2",
      username: "user",
      password: "pass",
    });
    expect(parsed?.query).toEqual([
      { key: "q", value: "hello world" },
      { key: "tag", value: "a" },
      { key: "tag", value: "b" },
    ]);
  });

  it("normalizes scheme-less input and default ports", () => {
    const parsed = parseUrl("example.com:443/a");
    expect(parsed?.scheme).toBe("https");
    expect(parsed?.host).toBe("example.com");
    expect(parsed?.port).toBe("");
    expect(parsed?.normalized).toBe("https://example.com/a");

    const withPort = parseUrl("Example.com:80/Path");
    expect(withPort?.normalized).toBe("https://example.com:80/Path");
  });

  it("defaults the path to / and decodes percent escapes", () => {
    const parsed = parseUrl("https://example.com?name=caf%C3%A9&empty=");
    expect(parsed?.path).toBe("/");
    expect(parsed?.query).toEqual([
      { key: "name", value: "café" },
      { key: "empty", value: "" },
    ]);
  });

  it("handles other schemes and protocol-relative input", () => {
    expect(parseUrl("ftp://files.example.com/pub")?.scheme).toBe("ftp");
    expect(parseUrl("mailto:ada@example.com")?.path).toBe("ada@example.com");
    expect(parseUrl("//cdn.example.com/lib.js")?.normalized).toBe("https://cdn.example.com/lib.js");
  });

  it("returns null for input that cannot be parsed", () => {
    expect(parseUrl("")).toBeNull();
    expect(parseUrl("https://")).toBeNull();
    expect(parseUrl("http://exa mple.com")).toBeNull();
  });
});
