/**
 * Markdown Converter core: Markdown <-> HTML conversion, table of contents and
 * link extraction. Pure string helpers with no DOM access.
 *
 * Markdown is HTML-escaped before any tags are generated, so raw HTML in the
 * input is always shown as text and never passed through to the output.
 */

export interface TocEntry {
  level: number;
  text: string;
  anchor: string;
}

export interface MarkdownLink {
  text: string;
  url: string;
  isImage: boolean;
}

const HTML_ESCAPES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => HTML_ESCAPES[char]);
}

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  colon: ":",
  tab: "\t",
  newline: "\n",
  mdash: "—",
  ndash: "–",
  hellip: "…",
  copy: "©",
  reg: "®",
};

function decodeEntities(value: string): string {
  return value.replace(/&(#x[0-9a-f]+|#\d+|[a-z][a-z0-9]+);/gi, (entity, body: string) => {
    if (body[0] === "#") {
      const hex = body[1] === "x" || body[1] === "X";
      const code = Number.parseInt(hex ? body.slice(2) : body.slice(1), hex ? 16 : 10);
      if (!Number.isFinite(code) || code <= 0 || code > 0x10ffff) return entity;
      return String.fromCodePoint(code);
    }
    return NAMED_ENTITIES[body.toLowerCase()] ?? entity;
  });
}

const SAFE_SCHEMES = new Set(["http", "https", "mailto", "ftp", "tel"]);

/** Keep relative URLs and known schemes; swap anything else (javascript:, data:) for "#". */
function safeUrl(raw: string): string {
  const probe = decodeEntities(raw)
    .replace(/[\u0000-\u0020\u007f]+/g, "")
    .toLowerCase();
  const scheme = /^([a-z][a-z0-9+.-]*):/.exec(probe);
  return scheme && !SAFE_SCHEMES.has(scheme[1]) ? "#" : raw;
}

// ---------------------------------------------------------------------------
// Markdown -> HTML
// ---------------------------------------------------------------------------

const FENCE_RE = /^\s{0,3}(`{3,}|~{3,})\s*([\w-]*)\s*$/;
const HR_RE = /^\s{0,3}(?:-{3,}|\*{3,}|_{3,})\s*$/;
const HEADING_RE = /^\s{0,3}(#{1,6})\s+(.*?)\s*#*\s*$/;
const UL_RE = /^\s{0,3}[-+*]\s+/;
const OL_RE = /^\s{0,3}\d+[.)]\s+/;
// The input is HTML-escaped before block parsing, so a quote marker is "&gt;".
const QUOTE_RE = /^\s{0,3}(?:>|&gt;)\s?/;

function isBlockStart(line: string): boolean {
  return (
    FENCE_RE.test(line) ||
    HR_RE.test(line) ||
    HEADING_RE.test(line) ||
    QUOTE_RE.test(line) ||
    UL_RE.test(line) ||
    OL_RE.test(line)
  );
}

function renderInline(text: string): string {
  const codeSpans: string[] = [];
  let out = text.replace(/`([^`]+)`/g, (_match, code: string) => {
    codeSpans.push(`<code>${code}</code>`);
    return `\u0000CODE${codeSpans.length - 1}\u0000`;
  });

  // Emphasis runs before links so markers inside a link label still convert.
  out = out.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  out = out.replace(/\*([^*]+)\*/g, "<em>$1</em>");

  out = out.replace(/!\[([^\]]*)\]\(\s*([^)\s]+)[^)]*\)/g, (_match, alt: string, url: string) => {
    return `<img src="${safeUrl(url)}" alt="${alt}" />`;
  });

  out = out.replace(/\[([^\]]*)\]\(\s*([^)\s]+)[^)]*\)/g, (_match, label: string, url: string) => {
    return `<a href="${safeUrl(url)}">${label}</a>`;
  });

  return out.replace(/\u0000CODE(\d+)\u0000/g, (_match, index: string) => {
    return codeSpans[Number(index)] ?? "";
  });
}

function renderBlocks(lines: string[]): string {
  const blocks: string[] = [];
  let index = 0;

  while (index < lines.length) {
    const line = lines[index];

    if (line.trim() === "") {
      index += 1;
      continue;
    }

    const fence = FENCE_RE.exec(line);
    if (fence) {
      const marker = fence[1][0];
      const minLength = fence[1].length;
      const language = fence[2];
      const closing = new RegExp(`^\\s{0,3}${marker}{${minLength},}\\s*$`);
      const code: string[] = [];
      index += 1;
      while (index < lines.length && !closing.test(lines[index])) {
        code.push(lines[index]);
        index += 1;
      }
      if (index < lines.length) index += 1; // closing fence
      const languageClass = language ? ` class="language-${language}"` : "";
      blocks.push(`<pre><code${languageClass}>${code.join("\n")}</code></pre>`);
      continue;
    }

    if (HR_RE.test(line)) {
      blocks.push("<hr />");
      index += 1;
      continue;
    }

    const heading = HEADING_RE.exec(line);
    if (heading) {
      const level = heading[1].length;
      blocks.push(`<h${level}>${renderInline(heading[2])}</h${level}>`);
      index += 1;
      continue;
    }

    if (QUOTE_RE.test(line)) {
      const quoted: string[] = [];
      while (index < lines.length && QUOTE_RE.test(lines[index])) {
        quoted.push(lines[index].replace(QUOTE_RE, ""));
        index += 1;
      }
      blocks.push(`<blockquote>\n${renderBlocks(quoted)}\n</blockquote>`);
      continue;
    }

    if (UL_RE.test(line)) {
      const items: string[] = [];
      while (index < lines.length && UL_RE.test(lines[index])) {
        items.push(lines[index].replace(UL_RE, ""));
        index += 1;
      }
      blocks.push(
        `<ul>\n${items.map((item) => `  <li>${renderInline(item)}</li>`).join("\n")}\n</ul>`,
      );
      continue;
    }

    if (OL_RE.test(line)) {
      const items: string[] = [];
      while (index < lines.length && OL_RE.test(lines[index])) {
        items.push(lines[index].replace(OL_RE, ""));
        index += 1;
      }
      blocks.push(
        `<ol>\n${items.map((item) => `  <li>${renderInline(item)}</li>`).join("\n")}\n</ol>`,
      );
      continue;
    }

    const paragraph: string[] = [];
    while (index < lines.length && lines[index].trim() !== "" && !isBlockStart(lines[index])) {
      paragraph.push(lines[index].trim());
      index += 1;
    }
    blocks.push(`<p>${renderInline(paragraph.join(" "))}</p>`);
  }

  return blocks.join("\n");
}

/** Convert Markdown to safe HTML. Raw HTML in the input is escaped, not passed through. */
export function markdownToHtml(md: string): string {
  if (!md.trim()) return "";
  const normalized = md.replace(/\r\n?/g, "\n");
  return renderBlocks(escapeHtml(normalized).split("\n"));
}

// ---------------------------------------------------------------------------
// HTML -> Markdown
// ---------------------------------------------------------------------------

const SLOT_RE = /\u0000SLOT(\d+)\u0000/g;

function attribute(tag: string, name: string): string | null {
  const match = new RegExp(
    `\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'>]+))`,
    "i",
  ).exec(tag);
  return match ? (match[1] ?? match[2] ?? match[3] ?? "") : null;
}

/** Convert HTML to Markdown. Unknown tags are stripped and entities decoded. */
export function htmlToMarkdown(html: string): string {
  if (!html.trim()) return "";

  const slots: string[] = [];
  const hold = (value: string): string => {
    slots.push(value);
    return `\u0000SLOT${slots.length - 1}\u0000`;
  };

  let source = html.replace(/\r\n?/g, "\n");
  source = source.replace(/<!--[\s\S]*?-->/g, "");
  source = source.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, "");

  // Blockquotes first: their content converts recursively in a clean context.
  let quoteGuard = 0;
  while (/<blockquote\b/i.test(source) && quoteGuard < 20) {
    source = source.replace(
      /<blockquote\b[^>]*>([\s\S]*?)<\/blockquote\s*>/i,
      (_match, inner: string) => {
        const converted = htmlToMarkdown(inner);
        const quoted =
          converted === ""
            ? ">"
            : converted
                .split("\n")
                .map((line) => (line.trim() === "" ? ">" : `> ${line}`))
                .join("\n");
        return `\n\n${hold(quoted)}\n\n`;
      },
    );
    quoteGuard += 1;
  }

  source = source.replace(/<pre\b[^>]*>([\s\S]*?)<\/pre\s*>/gi, (_match, inner: string) => {
    const languageMatch =
      /<code\b[^>]*class=["'][^"']*language-([\w-]+)[^"']*["'][^>]*>/i.exec(inner);
    const language = languageMatch ? languageMatch[1] : "";
    const text = decodeEntities(inner.replace(/<[^>]+>/g, "")).replace(/^\n+|\n+$/g, "");
    const longestRun = Math.max(0, ...(text.match(/`+/g) ?? []).map((run) => run.length));
    const fence = "`".repeat(Math.max(3, longestRun + 1));
    return `\n\n${hold(`${fence}${language}\n${text}\n${fence}`)}\n\n`;
  });

  source = source.replace(/<code\b[^>]*>([\s\S]*?)<\/code\s*>/gi, (_match, inner: string) => {
    const text = decodeEntities(inner.replace(/<[^>]+>/g, ""));
    return hold(`\`${text}\``);
  });

  source = source.replace(
    /<ol\b[^>]*>([\s\S]*?)<\/ol\s*>/gi,
    (_match, inner: string) => {
      const items = [...inner.matchAll(/<li\b[^>]*>([\s\S]*?)<\/li\s*>/gi)].map((item) =>
        item[1].replace(/<\/?p\b[^>]*>/gi, " ").replace(/\s+/g, " ").trim(),
      );
      if (items.length === 0) return `\n\n${inner}\n\n`;
      return `\n\n${items.map((text, index) => `${index + 1}. ${text}`).join("\n")}\n\n`;
    },
  );

  source = source.replace(
    /<ul\b[^>]*>([\s\S]*?)<\/ul\s*>/gi,
    (_match, inner: string) => {
      const items = [...inner.matchAll(/<li\b[^>]*>([\s\S]*?)<\/li\s*>/gi)].map((item) =>
        item[1].replace(/<\/?p\b[^>]*>/gi, " ").replace(/\s+/g, " ").trim(),
      );
      if (items.length === 0) return `\n\n${inner}\n\n`;
      return `\n\n${items.map((text) => `- ${text}`).join("\n")}\n\n`;
    },
  );

  source = source.replace(
    /<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1\s*>/gi,
    (_match, level: string, inner: string) => `\n\n${"#".repeat(Number(level))} ${inner}\n\n`,
  );
  source = source.replace(/<p\b[^>]*>([\s\S]*?)<\/p\s*>/gi, (_match, inner: string) => `\n\n${inner}\n\n`);
  source = source.replace(/<br\s*\/?>/gi, "\n");
  source = source.replace(/<hr\b[^>]*\/?>/gi, "\n\n---\n\n");

  source = source.replace(
    /<(strong|b)\b[^>]*>([\s\S]*?)<\/\1\s*>/gi,
    (_match, _tag, inner: string) => `**${inner}**`,
  );
  source = source.replace(
    /<(em|i)\b[^>]*>([\s\S]*?)<\/\1\s*>/gi,
    (_match, _tag, inner: string) => `*${inner}*`,
  );

  source = source.replace(/<img\b[^>]*>/gi, (tag) => {
    const src = attribute(tag, "src") ?? "";
    const alt = attribute(tag, "alt") ?? "";
    return `![${alt}](${src})`;
  });

  source = source.replace(
    /<a\b([^>]*)>([\s\S]*?)<\/a\s*>/gi,
    (_match, attrs: string, inner: string) => {
      const href = attribute(attrs, "href");
      const text = inner.trim();
      return href ? `[${text}](${href})` : text;
    },
  );
  source = source.replace(/<\/?a\b[^>]*>/gi, "");

  source = source.replace(/<[^>]+>/g, "");
  source = decodeEntities(source);
  source = source.replace(SLOT_RE, (_match, index: string) => slots[Number(index)] ?? "");

  return source
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

// ---------------------------------------------------------------------------
// Table of contents and links
// ---------------------------------------------------------------------------

/** Lines that are not inside a fenced code block. */
function linesOutsideFences(md: string): string[] {
  const lines: string[] = [];
  let fence: string | null = null;
  for (const line of md.replace(/\r\n?/g, "\n").split("\n")) {
    const fenceMatch = /^\s{0,3}(`{3,}|~{3,})/.exec(line);
    if (fenceMatch) {
      const marker = fenceMatch[1][0];
      if (fence === null) fence = marker;
      else if (fence === marker) fence = null;
      continue;
    }
    if (fence === null) lines.push(line);
  }
  return lines;
}

/** Strip inline Markdown so heading text and anchors are plain. */
function plainInline(text: string): string {
  return text
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/`+([^`]*)`+/g, "$1")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/__([^_]+)__/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/_([^_]+)_/g, "$1")
    .replace(/~~([^~]+)~~/g, "$1")
    .trim();
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\p{L}\p{N}\s_-]/gu, "")
    .replace(/\s+/g, "-");
}

/** Headings of a Markdown document with GitHub-style, de-duplicated anchors. */
export function markdownToc(md: string): TocEntry[] {
  const entries: TocEntry[] = [];
  const seen = new Set<string>();
  const counters = new Map<string, number>();

  for (const line of linesOutsideFences(md)) {
    const heading = /^\s{0,3}(#{1,6})\s+(.*?)\s*#*\s*$/.exec(line);
    if (!heading) continue;
    const text = plainInline(heading[2]);
    if (!text) continue;

    const base = slugify(text) || "section";
    let anchor = base;
    if (seen.has(anchor)) {
      let suffix = counters.get(base) ?? 2;
      while (seen.has(`${base}-${suffix}`)) suffix += 1;
      anchor = `${base}-${suffix}`;
      counters.set(base, suffix + 1);
    } else {
      counters.set(base, 2);
    }
    seen.add(anchor);

    entries.push({ level: heading[1].length, text, anchor });
  }

  return entries;
}

/** Inline links and images, de-duplicated by URL in first-seen order. */
export function extractMarkdownLinks(md: string): MarkdownLink[] {
  const links: MarkdownLink[] = [];
  const seen = new Set<string>();

  for (const line of linesOutsideFences(md)) {
    const pattern = /(!?)\[([^\]]*)\]\(\s*([^)\s]+)(?:\s+["'][^"']*["'])?\s*\)/g;
    for (const match of line.matchAll(pattern)) {
      const url = match[3];
      if (!url || seen.has(url)) continue;
      seen.add(url);
      links.push({ text: match[2], url, isImage: match[1] === "!" });
    }
  }

  return links;
}
