import { describe, expect, it } from "vitest";
import {
  formatCss,
  formatHtml,
  formatSql,
  formatXml,
  minifyCss,
  minifySql,
} from "./markup-format";

describe("formatSql", () => {
  it("uppercases keywords and breaks clauses onto lines", () => {
    expect(
      formatSql("select id, name from users where active = 1 and role = 'admin' order by name limit 10"),
    ).toBe(
      [
        "SELECT id, name",
        "FROM users",
        "WHERE active = 1",
        "  AND role = 'admin'",
        "ORDER BY name",
        "LIMIT 10",
      ].join("\n"),
    );
  });

  it("indents nested subqueries", () => {
    expect(formatSql("select * from users where id in (select id from orders where total > 10)")).toBe(
      [
        "SELECT *",
        "FROM users",
        "WHERE id IN (",
        "  SELECT id",
        "  FROM orders",
        "  WHERE total > 10",
        ")",
      ].join("\n"),
    );
  });

  it("keeps quoted strings, identifiers and comments intact", () => {
    expect(formatSql("select 'select from where', \"from\", `and`, [order] -- trailing\nfrom t")).toBe(
      [
        "SELECT 'select from where', \"from\", `and`, [order]",
        "-- trailing",
        "FROM t",
      ].join("\n"),
    );
  });

  it("respects a custom indent", () => {
    expect(formatSql("select a from t where b = 1 and c = 2", 4)).toBe(
      ["SELECT a", "FROM t", "WHERE b = 1", "    AND c = 2"].join("\n"),
    );
  });

  it("handles empty input", () => {
    expect(formatSql("")).toBe("");
    expect(formatSql("   \n  ")).toBe("");
  });
});

describe("minifySql", () => {
  it("collapses whitespace outside strings", () => {
    expect(minifySql("SELECT  a,\n  b\nFROM   t")).toBe("SELECT a, b FROM t");
  });

  it("preserves whitespace inside single-quoted strings", () => {
    expect(minifySql("select 'a   b'  ,  'it''s  fine'  from t")).toBe(
      "select 'a   b', 'it''s  fine' from t",
    );
  });

  it("round trips with formatSql", () => {
    const sql = "select id from users where name = 'a  b' and active = 1";
    expect(formatSql(minifySql(formatSql(sql)))).toBe(formatSql(sql));
  });

  it("handles empty input", () => {
    expect(minifySql("")).toBe("");
  });
});

describe("formatXml", () => {
  it("indents nested elements", () => {
    expect(formatXml("<root><a><b>1</b></a></root>")).toBe(
      ["<root>", "  <a>", "    <b>1</b>", "  </a>", "</root>"].join("\n"),
    );
  });

  it("keeps self-closing tags on one line", () => {
    expect(formatXml('<root><item id="1"/><item id="2" /></root>')).toBe(
      ["<root>", '  <item id="1"/>', '  <item id="2" />', "</root>"].join("\n"),
    );
  });

  it("leaves comments and CDATA content untouched", () => {
    const xml = "<root><!-- <not a tag> & stuff --><data><![CDATA[if (a < b) { c(); }]]></data></root>";
    expect(formatXml(xml)).toBe(
      [
        "<root>",
        "  <!-- <not a tag> & stuff -->",
        "  <data>",
        "    <![CDATA[if (a < b) { c(); }]]>",
        "  </data>",
        "</root>",
      ].join("\n"),
    );
  });

  it("keeps text on its element's line and splits mixed content", () => {
    expect(formatXml("<p>Hello <b>world</b></p>")).toBe(
      ["<p>", "  Hello", "  <b>world</b>", "</p>"].join("\n"),
    );
  });

  it("throws a friendly error for unbalanced tags", () => {
    expect(() => formatXml("<a><b></a>")).toThrow(/Unbalanced tags/);
    expect(() => formatXml("<a>")).toThrow(/Unbalanced tags/);
    expect(() => formatXml("</a>")).toThrow(/Unbalanced tags/);
  });

  it("handles empty input", () => {
    expect(formatXml("")).toBe("");
    expect(formatXml("   ")).toBe("");
  });
});

describe("formatHtml", () => {
  it("treats void elements as self-closing", () => {
    expect(formatHtml('<div><img src="x.png"><br><input type="text"></div>')).toBe(
      ["<div>", '  <img src="x.png">', "  <br>", '  <input type="text">', "</div>"].join("\n"),
    );
  });

  it("formats nested elements and inline text", () => {
    expect(formatHtml("<ul><li>One</li><li>Two</li></ul>")).toBe(
      ["<ul>", "  <li>One</li>", "  <li>Two</li>", "</ul>"].join("\n"),
    );
  });

  it("does not parse tags inside script and style content", () => {
    expect(formatHtml("<script>if (a < b) { go(); }</script>")).toBe(
      ["<script>", "  if (a < b) { go(); }", "</script>"].join("\n"),
    );
    expect(formatHtml("<style>.a { color: red; }</style>")).toBe(
      ["<style>", "  .a { color: red; }", "</style>"].join("\n"),
    );
  });

  it("keeps comments and doctype and tolerates unmatched tags", () => {
    expect(formatHtml("<!DOCTYPE html><!-- hi --><br></div>")).toBe(
      ["<!DOCTYPE html>", "<!-- hi -->", "<br>", "</div>"].join("\n"),
    );
  });

  it("handles empty input", () => {
    expect(formatHtml("")).toBe("");
  });
});

describe("formatCss", () => {
  it("puts one declaration per line", () => {
    expect(formatCss(".card{color:red;margin:0 auto}")).toBe(
      [".card {", "  color: red;", "  margin: 0 auto;", "}"].join("\n"),
    );
  });

  it("indents nested at-rules", () => {
    expect(formatCss("@media (max-width: 600px){.a{color:red}}")).toBe(
      ["@media (max-width: 600px) {", "  .a {", "    color: red;", "  }", "}"].join("\n"),
    );
  });

  it("keeps strings with braces and semicolons intact", () => {
    expect(formatCss('a{content:"x;{ }";color:red}')).toBe(
      ["a {", '  content: "x;{ }";', "  color: red;", "}"].join("\n"),
    );
  });

  it("keeps comments and handles empty input", () => {
    expect(formatCss("/* note */a{color:red}")).toBe(
      ["/* note */a {", "  color: red;", "}"].join("\n"),
    );
    expect(formatCss("")).toBe("");
  });
});

describe("minifyCss", () => {
  it("strips comments and squeezes whitespace", () => {
    expect(minifyCss("/* header */\n.card {\n  color : red;\n  margin: 0 auto;\n}")).toBe(
      ".card{color:red;margin:0 auto}",
    );
  });

  it("keeps strings intact", () => {
    expect(minifyCss('a { content: "a  b; { }"; }')).toBe('a{content:"a  b; { }"}');
  });

  it("round trips with formatCss", () => {
    const css = ".a{color:red}.b{margin:0 auto}@media (max-width: 600px){.c{padding:0}}";
    expect(formatCss(minifyCss(formatCss(css)))).toBe(formatCss(css));
  });

  it("handles empty and comment-only input", () => {
    expect(minifyCss("")).toBe("");
    expect(minifyCss("/* nothing */")).toBe("");
  });
});
