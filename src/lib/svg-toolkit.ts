/**
 * Pure SVG string helpers for the SVG Toolkit tool: document inspection,
 * optimization and minification. No DOM APIs are used, so the same code runs
 * in the browser, in tests and on the server.
 */

export interface SvgInfo {
  width: string | null;
  height: string | null;
  viewBox: string | null;
  elementCount: number;
  pathCount: number;
  textCount: number;
  colors: string[];
}

interface SvgToken {
  kind: "tag" | "text";
  text: string;
}

/** Element name of an opening tag, lowercased; null for closing/other tags. */
function elementName(tag: string): string | null {
  if (!tag.startsWith("<") || tag.startsWith("</")) return null;
  const match = /^<([a-zA-Z][\w:.-]*)/.exec(tag);
  return match ? match[1].toLowerCase() : null;
}

function isSelfClosing(tag: string): boolean {
  return /\/\s*>$/.test(tag);
}

/**
 * Split markup into tag and text tokens. Quote-aware so `>` inside an
 * attribute value can't end a tag early; CDATA stays text and <style>/<script>
 * bodies are read raw instead of being mistaken for markup.
 */
function tokenizeSvg(svg: string): SvgToken[] {
  const tokens: SvgToken[] = [];
  let index = 0;
  let textStart = 0;

  const pushText = (end: number) => {
    if (end > textStart) tokens.push({ kind: "text", text: svg.slice(textStart, end) });
  };

  while (index < svg.length) {
    const open = svg.indexOf("<", index);
    if (open === -1) break;

    if (svg.startsWith("<![CDATA[", open)) {
      // CDATA is text content: leave it in the pending text run untouched.
      const close = svg.indexOf("]]>", open + 9);
      index = close === -1 ? svg.length : close + 3;
      continue;
    }
    if (svg.startsWith("<!--", open)) {
      pushText(open);
      const close = svg.indexOf("-->", open + 4);
      index = close === -1 ? svg.length : close + 3;
      textStart = index;
      continue;
    }

    let cursor = open + 1;
    let quote: string | null = null;
    while (cursor < svg.length) {
      const char = svg[cursor];
      if (quote) {
        if (char === quote) quote = null;
      } else if (char === '"' || char === "'") {
        quote = char;
      } else if (char === ">") {
        break;
      }
      cursor += 1;
    }
    if (cursor >= svg.length) break;

    pushText(open);
    const tag = svg.slice(open, cursor + 1);
    tokens.push({ kind: "tag", text: tag });
    index = cursor + 1;
    textStart = index;

    const name = elementName(tag);
    if ((name === "style" || name === "script") && !isSelfClosing(tag)) {
      const close = svg.toLowerCase().indexOf(`</${name}`, index);
      const end = close === -1 ? svg.length : close;
      if (end > index) tokens.push({ kind: "text", text: svg.slice(index, end) });
      index = end;
      textStart = end;
    }
  }

  pushText(svg.length);
  return tokens;
}

/** Attributes of one tag, keyed lowercase (so `viewBox` reads as `viewbox`). */
function attributesOf(tag: string): Record<string, string> {
  const attributes: Record<string, string> = {};
  const body = tag
    .replace(/^<[a-zA-Z][\w:.-]*/, "")
    .replace(/\/?>$/, "");
  const pattern = /([:\w.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(body))) {
    attributes[match[1].toLowerCase()] = match[2] ?? match[3] ?? match[4] ?? "";
  }
  return attributes;
}

/** Canonical hex/rgb() color, or null for keywords, urls and other values. */
function normalizeColor(raw: string): string | null {
  const value = raw.trim();
  const hex = /^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.exec(value);
  if (hex) return `#${hex[1].toLowerCase()}`;
  const rgb = /^rgba?\(\s*([\d.]+%?)\s*[, ]\s*([\d.]+%?)\s*[, ]\s*([\d.]+%?)\s*(?:[,/]\s*([\d.]+%?)\s*)?\)$/i.exec(
    value,
  );
  if (!rgb) return null;
  const [, r, g, b, a] = rgb;
  return a ? `rgba(${r},${g},${b},${a})` : `rgb(${r},${g},${b})`;
}

/**
 * Inspect an SVG document: root dimensions, element counts and the palette.
 * Returns null when there is no <svg> root. Colors come from fill, stroke and
 * stop-color (attributes and inline styles), most frequent first.
 */
export function parseSvgInfo(svg: string): SvgInfo | null {
  const root = /<svg(?=[\s/>])[^>]*>/i.exec(svg);
  if (!root) return null;
  const rootAttributes = attributesOf(root[0]);

  let elementCount = 0;
  let pathCount = 0;
  let textCount = 0;
  const colorCounts = new Map<string, { count: number; first: number }>();
  let colorOrder = 0;

  const record = (raw: string | undefined) => {
    if (!raw) return;
    const color = normalizeColor(raw);
    if (!color) return;
    const existing = colorCounts.get(color);
    if (existing) existing.count += 1;
    else colorCounts.set(color, { count: 1, first: colorOrder++ });
  };

  for (const token of tokenizeSvg(svg)) {
    if (token.kind !== "tag") continue;
    const name = elementName(token.text);
    if (!name) continue;
    elementCount += 1;
    if (name === "path") pathCount += 1;
    if (name === "text") textCount += 1;

    const attributes = attributesOf(token.text);
    record(attributes.fill);
    record(attributes.stroke);
    record(attributes["stop-color"]);
    if (attributes.style) {
      for (const declaration of attributes.style.split(";")) {
        const colon = declaration.indexOf(":");
        if (colon === -1) continue;
        const property = declaration.slice(0, colon).trim().toLowerCase();
        if (property === "fill" || property === "stroke" || property === "stop-color") {
          record(declaration.slice(colon + 1).trim());
        }
      }
    }
  }

  const colors = [...colorCounts.entries()]
    .sort((a, b) => b[1].count - a[1].count || a[1].first - b[1].first)
    .map(([color]) => color);

  return {
    width: rootAttributes.width ?? null,
    height: rootAttributes.height ?? null,
    viewBox: rootAttributes.viewbox ?? null,
    elementCount,
    pathCount,
    textCount,
    colors,
  };
}

/** Drop metadata, editor-only elements, attributes and namespaces. */
function stripEditorMetadata(svg: string): string {
  return svg
    .replace(/<metadata\b[^>]*\/>/gi, "")
    .replace(/<metadata\b[^>]*>[\s\S]*?<\/metadata\s*>/gi, "")
    .replace(/<sodipodi:namedview\b[^>]*\/>/gi, "")
    .replace(/<sodipodi:namedview\b[^>]*>[\s\S]*?<\/sodipodi:namedview\s*>/gi, "")
    .replace(/\s(?:inkscape|sodipodi|dc|cc|rdf):[\w.-]+\s*=\s*(?:"[^"]*"|'[^']*')/gi, "")
    .replace(/\sxmlns:(?:inkscape|sodipodi|dc|cc|rdf)\s*=\s*(?:"[^"]*"|'[^']*')/gi, "");
}

/**
 * Collapse whitespace runs between attributes. `tight` (minify) also removes
 * spaces around `=` and before `>`/`/>`; quoted values are never touched.
 */
function collapseTag(tag: string, tight: boolean): string {
  let output = "";
  let quote: string | null = null;
  let pendingSpace = false;

  const flushSpace = (next: string) => {
    if (!pendingSpace) return;
    pendingSpace = false;
    const last = output[output.length - 1];
    if (last === undefined || last === "<" || output.endsWith("</") || next === ">") return;
    if (tight && (last === "=" || next === "=" || next === "/")) return;
    output += " ";
  };

  for (const char of tag) {
    if (quote) {
      output += char;
      if (char === quote) quote = null;
      continue;
    }
    if (char === '"' || char === "'") {
      flushSpace(char);
      quote = char;
      output += char;
      continue;
    }
    if (/\s/.test(char)) {
      pendingSpace = true;
      continue;
    }
    flushSpace(char);
    output += char;
  }
  return output;
}

/** Join tokens, dropping whitespace-only text nodes outside <text> elements. */
function renderTokens(tokens: SvgToken[], tight: boolean): string {
  let output = "";
  let textDepth = 0;
  for (const token of tokens) {
    if (token.kind === "tag") {
      const closing = token.text.startsWith("</");
      const name = closing
        ? (/^<\/\s*([a-zA-Z][\w:.-]*)/.exec(token.text)?.[1]?.toLowerCase() ?? null)
        : elementName(token.text);
      if (name === "text") {
        if (closing) textDepth = Math.max(0, textDepth - 1);
        else if (!isSelfClosing(token.text)) textDepth += 1;
      }
      output += collapseTag(token.text, tight);
      continue;
    }
    // Text inside <text> is visual content: keep it byte for byte.
    if (textDepth > 0 || token.text.trim().length > 0) output += token.text;
  }
  return output;
}

/**
 * Clean an SVG without changing how it looks: remove the XML declaration,
 * DOCTYPE, comments, metadata and Inkscape/Sodipodi leftovers, then collapse
 * whitespace (never inside <text> or quoted attribute values).
 */
export function optimizeSvg(svg: string): string {
  const cleaned = stripEditorMetadata(
    svg
      .replace(/^\uFEFF/, "")
      .replace(/<\?xml[\s\S]*?\?>/gi, "")
      .replace(/<!DOCTYPE[^>[]*(?:\[[\s\S]*?\])?[^>]*>/gi, "")
      .replace(/<!--[\s\S]*?-->/g, ""),
  );
  return renderTokens(tokenizeSvg(cleaned), false).trim();
}

/**
 * Optimize and additionally squeeze attribute whitespace (` = ` → `=`,
 * `<path />` → `<path/>`). Text content inside <text> is never touched.
 */
export function minifySvg(svg: string): string {
  return renderTokens(tokenizeSvg(optimizeSvg(svg)), true).trim();
}

/**
 * UTF-8 byte length. TextEncoder is a platform primitive available in every
 * browser and Node runtime this app targets, so the exact length is used
 * instead of an approximation.
 */
export function sizeOf(text: string): number {
  return new TextEncoder().encode(text).length;
}
