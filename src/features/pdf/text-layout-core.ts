/**
 * Pure Markdown → PDF layout math for the Text/Markdown → PDF tool.
 *
 * Markdown is converted with the shared markdown-convert library, the safe
 * HTML it emits is walked without a DOM, and wrapping/pagination accept a
 * measure callback instead of pdf-lib fonts. Everything here is deterministic
 * and unit-testable in plain Node.
 */

import { markdownToHtml } from "@/lib/markdown-convert";

export const PAGE_SIZES = {
  a4: { label: "A4", width: 595.28, height: 841.89 },
  letter: { label: "Letter", width: 612, height: 792 },
} as const;

export type PageSizeId = keyof typeof PAGE_SIZES;

export type BlockKind = "heading" | "paragraph" | "list-item" | "code" | "quote" | "rule";

export interface TextBlock {
  kind: BlockKind;
  text: string;
  /** Heading level, 1-6. */
  level?: number;
  /** Bullet or number shown in front of a list item. */
  marker?: string;
  /** Fence language of a code block. */
  language?: string;
}

export type FontKind = "regular" | "bold" | "code";

/** Width of `text` in the given font at the given size, in PDF points. */
export type Measure = (text: string, font: FontKind, size: number) => number;

export const BODY_SIZE = 11;
export const CODE_SIZE = 9;
export const PAGE_MARGIN = 56;

const HEADING_SIZES = [21, 17, 15, 13, 12, 11.5] as const;

/** Font size for a heading level (h1 largest, h6 just above body text). */
export function headingSize(level: number): number {
  const index = Math.min(6, Math.max(1, Math.round(level))) - 1;
  return HEADING_SIZES[index];
}

// ---------------------------------------------------------------------------
// Markdown → blocks (via markdownToHtml + a tiny DOM-free HTML walk)
// ---------------------------------------------------------------------------

interface HtmlNode {
  tag: string;
  attrs: string;
  children: Array<HtmlNode | string>;
}

const VOID_TAGS = new Set(["br", "hr", "img"]);

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
};

function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z][a-z0-9]+);/gi, (entity, body: string) => {
    if (body[0] === "#") {
      const hex = body[1] === "x" || body[1] === "X";
      const code = Number.parseInt(hex ? body.slice(2) : body.slice(1), hex ? 16 : 10);
      if (!Number.isFinite(code) || code <= 0 || code > 0x10ffff) return entity;
      return String.fromCodePoint(code);
    }
    return NAMED_ENTITIES[body.toLowerCase()] ?? entity;
  });
}

/** Parse the well-formed, attribute-light HTML markdownToHtml generates. */
function parseHtml(html: string): HtmlNode {
  const root: HtmlNode = { tag: "#root", attrs: "", children: [] };
  const stack: HtmlNode[] = [root];
  const token = /<([a-zA-Z][\w-]*)([^>]*?)(\/?)>|<\/\s*([a-zA-Z][\w-]*)\s*>|([^<]+)/g;
  let match: RegExpExecArray | null;
  while ((match = token.exec(html))) {
    const [, openTag, attrs, selfSlash, closeTag, text] = match;
    if (openTag) {
      const node: HtmlNode = {
        tag: openTag.toLowerCase(),
        attrs: attrs ?? "",
        children: [],
      };
      stack[stack.length - 1].children.push(node);
      if (!selfSlash && !VOID_TAGS.has(node.tag)) stack.push(node);
    } else if (closeTag) {
      const tag = closeTag.toLowerCase();
      for (let index = stack.length - 1; index > 0; index--) {
        if (stack[index].tag === tag) {
          stack.length = index;
          break;
        }
      }
    } else if (text) {
      stack[stack.length - 1].children.push(decodeEntities(text));
    }
  }
  return root;
}

function textContent(node: HtmlNode): string {
  return node.children
    .map((child) => (typeof child === "string" ? child : textContent(child)))
    .join("");
}

function inlineText(node: HtmlNode): string {
  return textContent(node).replace(/\s+/g, " ").trim();
}

function findDescendant(node: HtmlNode, tag: string): HtmlNode | null {
  for (const child of node.children) {
    if (typeof child === "string") continue;
    if (child.tag === tag) return child;
    const found = findDescendant(child, tag);
    if (found) return found;
  }
  return null;
}

function collectBlocks(node: HtmlNode, blocks: TextBlock[], quoted = false): void {
  for (const child of node.children) {
    if (typeof child === "string") continue;
    switch (child.tag) {
      case "h1":
      case "h2":
      case "h3":
      case "h4":
      case "h5":
      case "h6": {
        const text = inlineText(child);
        if (text) blocks.push({ kind: "heading", level: Number(child.tag[1]), text });
        break;
      }
      case "p": {
        const text = inlineText(child);
        if (text) blocks.push({ kind: quoted ? "quote" : "paragraph", text });
        break;
      }
      case "ul":
      case "ol": {
        const items = child.children.filter(
          (entry): entry is HtmlNode => typeof entry !== "string" && entry.tag === "li",
        );
        items.forEach((item, index) => {
          const text = inlineText(item);
          if (!text) return;
          blocks.push({
            kind: "list-item",
            text,
            marker: child.tag === "ol" ? `${index + 1}.` : "•",
          });
        });
        break;
      }
      case "pre": {
        const code = findDescendant(child, "code");
        const text = (code ? textContent(code) : textContent(child)).replace(/^\n+|\n+$/g, "");
        const language = code ? /language-([\w-]+)/.exec(code.attrs)?.[1] : undefined;
        blocks.push({ kind: "code", text, language });
        break;
      }
      case "blockquote":
        collectBlocks(child, blocks, true);
        break;
      case "hr":
        blocks.push({ kind: "rule", text: "" });
        break;
      default:
        collectBlocks(child, blocks, quoted);
    }
  }
}

/** Markdown (or plain text) as layout blocks: headings, paragraphs, lists, code, quotes. */
export function parseMarkdownBlocks(markdown: string): TextBlock[] {
  const html = markdownToHtml(markdown);
  if (!html.trim()) return [];
  const blocks: TextBlock[] = [];
  collectBlocks(parseHtml(html), blocks);
  return blocks;
}

// ---------------------------------------------------------------------------
// Wrapping
// ---------------------------------------------------------------------------

/**
 * Greedy word wrap. Words longer than the line are hard-broken so every line
 * fits (unless a single character is wider than maxWidth). Blank input keeps
 * one empty line so blank lines in code blocks survive.
 */
export function wrapWords(
  text: string,
  maxWidth: number,
  measure: (text: string) => number,
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length === 0) return [""];

  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (measure(candidate) <= maxWidth) {
      current = candidate;
      continue;
    }
    if (current) lines.push(current);
    current = "";
    let rest = word;
    while (measure(rest) > maxWidth && rest.length > 1) {
      let cut = rest.length - 1;
      while (cut > 1 && measure(rest.slice(0, cut)) > maxWidth) cut--;
      lines.push(rest.slice(0, cut));
      rest = rest.slice(cut);
    }
    current = rest;
  }
  if (current) lines.push(current);
  return lines.length > 0 ? lines : [""];
}

/** Wrap one line of code, repeating its leading indentation on every line. */
export function wrapCodeLine(
  line: string,
  maxWidth: number,
  measure: (text: string) => number,
): string[] {
  if (line.trim() === "") return [""];
  const indent = /^\s*/.exec(line)?.[0] ?? "";
  const parts = wrapWords(line.trim(), Math.max(1, maxWidth - measure(indent)), measure);
  return parts.map((part) => indent + part);
}

// ---------------------------------------------------------------------------
// Pagination
// ---------------------------------------------------------------------------

export interface LayoutSettings {
  pageSize: PageSizeId;
  margin?: number;
}

export interface LayoutLine {
  page: number;
  x: number;
  y: number;
  text: string;
  font: FontKind;
  size: number;
  /** When set, draw a horizontal rule of this width instead of text. */
  ruleWidth?: number;
}

export interface LayoutResult {
  lines: LayoutLine[];
  pageCount: number;
}

interface BlockStyle {
  font: FontKind;
  size: number;
  /** Line box height as a multiple of the font size. */
  lineHeight: number;
  indent: number;
  spaceBefore: number;
  spaceAfter: number;
}

function styleFor(block: TextBlock): BlockStyle {
  switch (block.kind) {
    case "heading": {
      const size = headingSize(block.level ?? 1);
      return {
        font: "bold",
        size,
        lineHeight: 1.3,
        indent: 0,
        spaceBefore: size * 0.8,
        spaceAfter: size * 0.3,
      };
    }
    case "code":
      return { font: "code", size: CODE_SIZE, lineHeight: 1.35, indent: 12, spaceBefore: 8, spaceAfter: 8 };
    case "quote":
      return { font: "regular", size: BODY_SIZE, lineHeight: 1.5, indent: 16, spaceBefore: 6, spaceAfter: 6 };
    case "list-item":
      return { font: "regular", size: BODY_SIZE, lineHeight: 1.5, indent: 14, spaceBefore: 1, spaceAfter: 1 };
    case "rule":
      return { font: "regular", size: BODY_SIZE, lineHeight: 1, indent: 0, spaceBefore: 8, spaceAfter: 8 };
    default:
      return { font: "regular", size: BODY_SIZE, lineHeight: 1.5, indent: 0, spaceBefore: 0, spaceAfter: 7 };
  }
}

/**
 * Lay blocks out on pages, top to bottom, breaking pages automatically.
 * Coordinates are PDF points with the origin at the bottom-left; `y` is the
 * text baseline.
 */
export function layoutDocument(
  blocks: TextBlock[],
  settings: LayoutSettings,
  measure: Measure,
): LayoutResult {
  const page = PAGE_SIZES[settings.pageSize];
  const margin = settings.margin ?? PAGE_MARGIN;
  const contentWidth = Math.max(1, page.width - margin * 2);

  const lines: LayoutLine[] = [];
  let pageIndex = 0;
  // Top edge of the next line box.
  let cursor = page.height - margin;
  let pageHasContent = false;

  const newPage = () => {
    pageIndex += 1;
    cursor = page.height - margin;
    pageHasContent = false;
  };

  for (const block of blocks) {
    const style = styleFor(block);

    if (block.kind === "rule") {
      if (pageHasContent) {
        if (cursor - style.spaceBefore - 8 < margin) newPage();
        else cursor -= style.spaceBefore;
      }
      lines.push({
        page: pageIndex,
        x: margin,
        y: cursor - 4,
        text: "",
        font: style.font,
        size: style.size,
        ruleWidth: contentWidth,
      });
      cursor -= 8 + style.spaceAfter;
      pageHasContent = true;
      continue;
    }

    const text =
      block.kind === "list-item" && block.marker ? `${block.marker} ${block.text}` : block.text;
    const maxWidth = Math.max(1, contentWidth - style.indent);
    const lineMeasure = (value: string) => measure(value, style.font, style.size);
    const wrapped =
      block.kind === "code"
        ? block.text.split("\n").flatMap((line) => wrapCodeLine(line, maxWidth, lineMeasure))
        : wrapWords(text, maxWidth, lineMeasure);
    if (wrapped.length === 0) continue;

    const lineHeight = style.size * style.lineHeight;

    if (pageHasContent) {
      if (cursor - style.spaceBefore - lineHeight < margin) newPage();
      else cursor -= style.spaceBefore;
    }

    for (const value of wrapped) {
      if (cursor - lineHeight < margin) newPage();
      lines.push({
        page: pageIndex,
        x: margin + style.indent,
        y: cursor - style.size,
        text: value,
        font: style.font,
        size: style.size,
      });
      cursor -= lineHeight;
      pageHasContent = true;
    }
    cursor -= style.spaceAfter;
  }

  return { lines, pageCount: Math.max(1, pageIndex + 1) };
}
