import { describe, expect, it } from "vitest";
import {
  extractMarkdownLinks,
  htmlToMarkdown,
  markdownToc,
  markdownToHtml,
} from "./markdown-convert";

describe("markdownToHtml", () => {
  it("returns an empty string for empty input", () => {
    expect(markdownToHtml("")).toBe("");
    expect(markdownToHtml("   \n\t")).toBe("");
  });

  it("converts headings of every level", () => {
    expect(markdownToHtml("# One\n\n### Three\n\n###### Six")).toBe(
      "<h1>One</h1>\n<h3>Three</h3>\n<h6>Six</h6>",
    );
  });

  it("converts paragraphs with bold, italic and inline code", () => {
    expect(markdownToHtml("Hello **bold** and *italic* and `code`.")).toBe(
      "<p>Hello <strong>bold</strong> and <em>italic</em> and <code>code</code>.</p>",
    );
  });

  it("joins wrapped paragraph lines with a space", () => {
    expect(markdownToHtml("one\ntwo")).toBe("<p>one two</p>");
  });

  it("converts unordered and ordered lists", () => {
    expect(markdownToHtml("- one\n- two")).toBe("<ul>\n  <li>one</li>\n  <li>two</li>\n</ul>");
    expect(markdownToHtml("1. first\n2. second")).toBe(
      "<ol>\n  <li>first</li>\n  <li>second</li>\n</ol>",
    );
  });

  it("converts links and images", () => {
    expect(markdownToHtml("[Site](https://example.com) ![Logo](/logo.png)")).toBe(
      '<p><a href="https://example.com">Site</a> <img src="/logo.png" alt="Logo" /></p>',
    );
  });

  it("keeps fenced code blocks verbatim and marks the language", () => {
    expect(markdownToHtml("```js\nconst x = **1**;\n```")).toBe(
      '<pre><code class="language-js">const x = **1**;</code></pre>',
    );
  });

  it("escapes raw HTML instead of passing it through", () => {
    const html = markdownToHtml('<script>alert("x")</script>');
    expect(html).toBe("<p>&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;</p>");
    expect(html).not.toContain("<script>");
  });

  it("converts blockquotes and horizontal rules", () => {
    expect(markdownToHtml("> quoted\n\n---")).toBe("<blockquote>\n<p>quoted</p>\n</blockquote>\n<hr />");
  });

  it("neutralizes unsafe link schemes", () => {
    expect(markdownToHtml("[x](javascript:alert(1))")).toContain('href="#"');
    expect(markdownToHtml("[x](https://example.com)")).toContain('href="https://example.com"');
  });
});

describe("htmlToMarkdown", () => {
  it("returns an empty string for empty input", () => {
    expect(htmlToMarkdown("")).toBe("");
    expect(htmlToMarkdown("  \n ")).toBe("");
  });

  it("converts headings and paragraphs", () => {
    expect(htmlToMarkdown("<h2>Title</h2><p>Body text.</p>")).toBe("## Title\n\nBody text.");
  });

  it("converts bold, italic, links, images and inline code", () => {
    expect(
      htmlToMarkdown(
        '<p><strong>bold</strong> <em>italic</em> <code>code</code> <a href="https://example.com">Site</a> <img src="/logo.png" alt="Logo" /></p>',
      ),
    ).toBe("**bold** *italic* `code` [Site](https://example.com) ![Logo](/logo.png)");
  });

  it("converts lists, blockquotes, code blocks and rules", () => {
    const markdown = htmlToMarkdown(
      "<ul><li>one</li><li>two</li></ul><ol><li>first</li><li>second</li></ol>" +
        "<blockquote><p>quoted</p></blockquote><pre><code class=\"language-js\">const x = 1;</code></pre><hr>",
    );
    expect(markdown).toContain("- one\n- two");
    expect(markdown).toContain("1. first\n2. second");
    expect(markdown).toContain("> quoted");
    expect(markdown).toContain("```js\nconst x = 1;\n```");
    expect(markdown).toContain("---");
  });

  it("supports the b and i aliases", () => {
    expect(htmlToMarkdown("<p><b>bold</b> <i>italic</i></p>")).toBe("**bold** *italic*");
  });

  it("strips unknown tags and decodes basic entities", () => {
    expect(htmlToMarkdown('<div class="x"><span>Tom &amp; Jerry</span> &lt;3</div>')).toBe(
      "Tom & Jerry <3",
    );
  });

  it("drops script and style content entirely", () => {
    expect(htmlToMarkdown("<p>safe</p><script>alert(1)</script><style>p{}</style>")).toBe("safe");
  });

  it("round trips a simple document through Markdown -> HTML -> Markdown", () => {
    const markdown = [
      "# Hello",
      "",
      "A paragraph with **bold**, *italic* and `code`.",
      "",
      "- one",
      "- two",
      "",
      "[Example](https://example.com)",
    ].join("\n");
    expect(htmlToMarkdown(markdownToHtml(markdown))).toBe(markdown);
  });
});

describe("markdownToc", () => {
  it("returns nothing for empty input", () => {
    expect(markdownToc("")).toEqual([]);
  });

  it("collects heading levels, text and anchors", () => {
    const md = "# Hello World\n\n## Setup & Install\n\n### `code` *stuff*!";
    expect(markdownToc(md)).toEqual([
      { level: 1, text: "Hello World", anchor: "hello-world" },
      { level: 2, text: "Setup & Install", anchor: "setup-install" },
      { level: 3, text: "code stuff!", anchor: "code-stuff" },
    ]);
  });

  it("suffixes duplicate anchors with -2, -3", () => {
    const toc = markdownToc("# Intro\n\n# Intro\n\n# Intro");
    expect(toc.map((entry) => entry.anchor)).toEqual(["intro", "intro-2", "intro-3"]);
  });

  it("ignores headings inside fenced code blocks", () => {
    expect(markdownToc("# Real\n\n```md\n# Not a heading\n```")).toEqual([
      { level: 1, text: "Real", anchor: "real" },
    ]);
  });
});

describe("extractMarkdownLinks", () => {
  it("returns nothing for empty input", () => {
    expect(extractMarkdownLinks("")).toEqual([]);
  });

  it("extracts links and images, de-duplicated by URL in order", () => {
    const md = [
      "[First](https://a.com)",
      "![Pic](https://img.com/p.png)",
      "[First again](https://a.com)",
      "[Second](https://b.com) and ![Icon](https://b.com/icon.png)",
    ].join("\n");
    expect(extractMarkdownLinks(md)).toEqual([
      { text: "First", url: "https://a.com", isImage: false },
      { text: "Pic", url: "https://img.com/p.png", isImage: true },
      { text: "Second", url: "https://b.com", isImage: false },
      { text: "Icon", url: "https://b.com/icon.png", isImage: true },
    ]);
  });

  it("ignores links inside fenced code blocks", () => {
    expect(extractMarkdownLinks("[Real](https://a.com)\n\n```\n[Hidden](https://b.com)\n```")).toEqual([
      { text: "Real", url: "https://a.com", isImage: false },
    ]);
  });

  it("ignores a link title when reading the URL", () => {
    expect(extractMarkdownLinks('[Docs](https://example.com "Title")')).toEqual([
      { text: "Docs", url: "https://example.com", isImage: false },
    ]);
  });
});
