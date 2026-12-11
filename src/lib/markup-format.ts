/** Markup formatting and minification for the Markup Formatter tool (SQL, XML, HTML, CSS). */

function indentUnit(indent: number): string {
  const size = Number.isFinite(indent) ? Math.max(0, Math.floor(indent)) : 0;
  return " ".repeat(size);
}

// ---------------------------------------------------------------------------
// SQL
// ---------------------------------------------------------------------------

type SqlTokenKind = "word" | "string" | "quoted" | "number" | "operator" | "punct" | "comment";

interface SqlToken {
  kind: SqlTokenKind;
  text: string;
}

const SQL_KEYWORDS = new Set([
  "SELECT", "FROM", "WHERE", "JOIN", "LEFT", "RIGHT", "INNER", "OUTER", "CROSS", "FULL",
  "ON", "GROUP", "BY", "ORDER", "HAVING", "LIMIT", "OFFSET", "INSERT", "INTO", "VALUES",
  "UPDATE", "SET", "DELETE", "AND", "OR", "UNION", "ALL", "DISTINCT", "AS", "ASC", "DESC",
  "IS", "NOT", "NULL", "IN", "EXISTS", "BETWEEN", "LIKE", "CASE", "WHEN", "THEN", "ELSE",
  "END", "CREATE", "TABLE", "ALTER", "DROP", "PRIMARY", "KEY", "FOREIGN", "REFERENCES",
  "DEFAULT", "WITH", "USING", "RETURNING", "TRUE", "FALSE",
]);

const SQL_BREAK = new Set([
  "SELECT", "FROM", "WHERE", "JOIN", "LEFT", "RIGHT", "INNER", "OUTER", "CROSS", "FULL",
  "GROUP", "ORDER", "HAVING", "LIMIT", "OFFSET", "VALUES", "SET", "UPDATE", "INSERT",
  "DELETE", "UNION", "ON", "AND", "OR", "WHEN", "ELSE", "END",
]);

const SQL_CONTINUATION = new Set(["ON", "AND", "OR", "WHEN", "ELSE"]);

const SQL_JOIN_MODIFIERS = new Set(["LEFT", "RIGHT", "INNER", "OUTER", "CROSS", "FULL"]);

function tokenizeSql(sql: string): SqlToken[] {
  const tokens: SqlToken[] = [];
  let i = 0;
  while (i < sql.length) {
    const char = sql[i];
    if (/\s/.test(char)) {
      i++;
      continue;
    }
    if (char === "-" && sql[i + 1] === "-") {
      const start = i;
      while (i < sql.length && sql[i] !== "\n") i++;
      tokens.push({ kind: "comment", text: sql.slice(start, i).trimEnd() });
      continue;
    }
    if (char === "/" && sql[i + 1] === "*") {
      const end = sql.indexOf("*/", i + 2);
      const stop = end === -1 ? sql.length : end + 2;
      tokens.push({ kind: "comment", text: sql.slice(i, stop) });
      i = stop;
      continue;
    }
    if (char === "'") {
      const start = i;
      i++;
      while (i < sql.length) {
        if (sql[i] === "'") {
          if (sql[i + 1] === "'") {
            i += 2;
            continue;
          }
          i++;
          break;
        }
        i++;
      }
      tokens.push({ kind: "string", text: sql.slice(start, i) });
      continue;
    }
    if (char === '"' || char === "`") {
      const quote = char;
      const start = i;
      i++;
      while (i < sql.length) {
        if (sql[i] === quote) {
          if (sql[i + 1] === quote) {
            i += 2;
            continue;
          }
          i++;
          break;
        }
        i++;
      }
      tokens.push({ kind: "quoted", text: sql.slice(start, i) });
      continue;
    }
    if (char === "[") {
      const end = sql.indexOf("]", i + 1);
      const stop = end === -1 ? sql.length : end + 1;
      tokens.push({ kind: "quoted", text: sql.slice(i, stop) });
      i = stop;
      continue;
    }
    if (/[0-9]/.test(char)) {
      const start = i;
      while (i < sql.length && /[0-9]/.test(sql[i])) i++;
      if (sql[i] === ".") {
        i++;
        while (i < sql.length && /[0-9]/.test(sql[i])) i++;
      }
      if (sql[i] === "e" || sql[i] === "E") {
        let next = i + 1;
        if (sql[next] === "+" || sql[next] === "-") next++;
        if (/[0-9]/.test(sql[next] ?? "")) {
          i = next;
          while (i < sql.length && /[0-9]/.test(sql[i])) i++;
        }
      }
      tokens.push({ kind: "number", text: sql.slice(start, i) });
      continue;
    }
    if (/[A-Za-z_@#$]/.test(char)) {
      const start = i;
      while (i < sql.length && /[A-Za-z0-9_@#$]/.test(sql[i])) i++;
      tokens.push({ kind: "word", text: sql.slice(start, i) });
      continue;
    }
    const pair = sql.slice(i, i + 2);
    if (["<=", ">=", "<>", "!=", "||", "::", ":=", "->", "=>"].includes(pair)) {
      tokens.push({ kind: "operator", text: pair });
      i += 2;
      continue;
    }
    if ("(),;.".includes(char)) {
      tokens.push({ kind: "punct", text: char });
      i++;
      continue;
    }
    tokens.push({ kind: "operator", text: char });
    i++;
  }
  return tokens;
}

/** Glue a leading minus onto a numeric literal so `= -1` doesn't become `= - 1`. */
function mergeSqlUnaryMinus(tokens: SqlToken[]): SqlToken[] {
  const merged: SqlToken[] = [];
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    const next = tokens[i + 1];
    const prev = merged[merged.length - 1];
    if (
      token.kind === "operator" &&
      token.text === "-" &&
      next?.kind === "number" &&
      (prev === undefined ||
        prev.kind === "operator" ||
        prev.text === "(" ||
        prev.text === "," ||
        (prev.kind === "word" && SQL_KEYWORDS.has(prev.text.toUpperCase())))
    ) {
      merged.push({ kind: "number", text: `-${next.text}` });
      i++;
      continue;
    }
    merged.push(token);
  }
  return merged;
}

function needsSqlSpace(prev: SqlToken | null, current: SqlToken): boolean {
  if (!prev) return false;
  if (current.kind === "punct") {
    if (current.text === "(") {
      if (prev.kind === "word") return SQL_KEYWORDS.has(prev.text.toUpperCase());
      if (prev.kind === "punct" && prev.text === "(") return false;
      return !(prev.kind === "operator" && prev.text === "::");
    }
    if (current.text === ")" || current.text === "," || current.text === ";" || current.text === ".") {
      return false;
    }
  }
  if (prev.kind === "punct" && (prev.text === "(" || prev.text === ".")) return false;
  if (prev.kind === "operator" && prev.text === "::") return false;
  if (current.kind === "operator" && current.text === "::") return false;
  return true;
}

export function formatSql(sql: string, indent = 2): string {
  if (!sql.trim()) return "";
  const unit = indentUnit(indent);
  const tokens = mergeSqlUnaryMinus(tokenizeSql(sql));
  const lines: string[] = [];
  let line = "";
  let lineLevel = 0;
  let depth = 0;
  const parens: Array<{ multiline: boolean }> = [];
  let prev: SqlToken | null = null;
  let prevWord = "";

  const flush = () => {
    const text = line.trimEnd();
    if (text.trim()) lines.push(unit.repeat(lineLevel) + text);
    line = "";
  };
  const breakLine = (level: number) => {
    flush();
    lineLevel = Math.max(0, level);
    // Everything still open now spans multiple lines, so its closing
    // parenthesis deserves a line of its own.
    for (const paren of parens) paren.multiline = true;
  };
  const append = (text: string, spaced: boolean) => {
    if (spaced && line.length > 0) line += " ";
    line += text;
  };

  for (const token of tokens) {
    if (token.kind === "comment") {
      if (token.text.startsWith("--")) {
        breakLine(depth);
        line = token.text;
        flush();
      } else {
        append(token.text, line.length > 0);
      }
      continue;
    }

    const word = token.kind === "word" ? token.text.toUpperCase() : "";
    const isKeyword = token.kind === "word" && SQL_KEYWORDS.has(word);
    const skipBreak =
      (word === "JOIN" && SQL_JOIN_MODIFIERS.has(prevWord)) ||
      (word === "FROM" && prevWord === "DELETE");
    if (isKeyword && SQL_BREAK.has(word) && !skipBreak) {
      breakLine(depth + (SQL_CONTINUATION.has(word) ? 1 : 0));
    }

    if (token.kind === "punct" && token.text === "(") {
      append("(", needsSqlSpace(prev, token));
      depth++;
      parens.push({ multiline: false });
    } else if (token.kind === "punct" && token.text === ")") {
      const paren = parens.pop();
      depth = Math.max(0, depth - 1);
      if (paren?.multiline) {
        flush();
        lineLevel = depth;
        line = ")";
      } else {
        append(")", false);
      }
    } else if (token.kind === "punct" && token.text === ";") {
      append(";", false);
      flush();
      lineLevel = 0;
    } else {
      append(isKeyword ? word : token.text, needsSqlSpace(prev, token));
    }

    prev = token;
    if (token.kind === "word") prevWord = word;
  }
  flush();
  return lines.join("\n");
}

export function minifySql(sql: string): string {
  let out = "";
  let i = 0;
  while (i < sql.length) {
    const char = sql[i];
    if (char === "'") {
      const start = i;
      i++;
      while (i < sql.length) {
        if (sql[i] === "'") {
          if (sql[i + 1] === "'") {
            i += 2;
            continue;
          }
          i++;
          break;
        }
        i++;
      }
      out += sql.slice(start, i);
      continue;
    }
    if (/\s/.test(char)) {
      while (i < sql.length && /\s/.test(sql[i])) i++;
      // Collapse to one space, but never pad punctuation.
      const before = out[out.length - 1];
      const after = sql[i] ?? "";
      const tight =
        out.length === 0 || before === "(" || before === "[" || ",;)]".includes(after);
      if (!tight) out += " ";
      continue;
    }
    out += char;
    i++;
  }
  return out.trimEnd();
}

// ---------------------------------------------------------------------------
// XML / HTML
// ---------------------------------------------------------------------------

type MarkupTokenType = "open" | "close" | "self" | "text" | "comment" | "cdata" | "decl" | "doctype" | "raw";

interface MarkupToken {
  type: MarkupTokenType;
  raw: string;
  name?: string;
}

const HTML_VOID_ELEMENTS = new Set([
  "area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr",
]);

function tokenizeMarkup(input: string, rawTextElements: Set<string> = new Set()): MarkupToken[] {
  const tokens: MarkupToken[] = [];
  let i = 0;
  while (i < input.length) {
    if (input[i] !== "<") {
      const next = input.indexOf("<", i);
      const end = next === -1 ? input.length : next;
      tokens.push({ type: "text", raw: input.slice(i, end) });
      i = end;
      continue;
    }
    if (input.startsWith("<!--", i)) {
      const end = input.indexOf("-->", i + 4);
      const stop = end === -1 ? input.length : end + 3;
      tokens.push({ type: "comment", raw: input.slice(i, stop) });
      i = stop;
      continue;
    }
    if (input.startsWith("<![CDATA[", i)) {
      const end = input.indexOf("]]>", i + 9);
      const stop = end === -1 ? input.length : end + 3;
      tokens.push({ type: "cdata", raw: input.slice(i, stop) });
      i = stop;
      continue;
    }
    if (input.startsWith("<?", i)) {
      const end = input.indexOf("?>", i + 2);
      const stop = end === -1 ? input.length : end + 2;
      tokens.push({ type: "decl", raw: input.slice(i, stop) });
      i = stop;
      continue;
    }
    if (/^<!doctype/i.test(input.slice(i, i + 9))) {
      const end = input.indexOf(">", i + 2);
      const stop = end === -1 ? input.length : end + 1;
      tokens.push({ type: "doctype", raw: input.slice(i, stop) });
      i = stop;
      continue;
    }
    const head = /^<(\/?)([A-Za-z_][\w:.-]*)/.exec(input.slice(i));
    if (!head) {
      tokens.push({ type: "text", raw: "<" });
      i++;
      continue;
    }
    const closing = head[1] === "/";
    const name = head[2];
    // Scan to the tag's '>' while respecting quoted attribute values.
    let j = i + head[0].length;
    let quote: string | null = null;
    while (j < input.length) {
      const char = input[j];
      if (quote) {
        if (char === quote) quote = null;
      } else if (char === '"' || char === "'") {
        quote = char;
      } else if (char === ">") {
        break;
      }
      j++;
    }
    const stop = j < input.length ? j + 1 : input.length;
    const raw = input.slice(i, stop);
    if (closing) {
      tokens.push({ type: "close", raw, name });
    } else if (/\/\s*>$/.test(raw)) {
      tokens.push({ type: "self", raw, name });
    } else {
      tokens.push({ type: "open", raw, name });
      // <script>/<style> bodies are not markup: copy them until the matching
      // close tag instead of tokenizing their `<` characters as tags.
      if (rawTextElements.has(name.toLowerCase())) {
        const lower = input.toLowerCase();
        const closeIndex = lower.indexOf(`</${name.toLowerCase()}`, stop);
        if (closeIndex !== -1) {
          tokens.push({ type: "raw", raw: input.slice(stop, closeIndex) });
          i = closeIndex;
          continue;
        }
      }
    }
    i = stop;
  }
  return tokens;
}

function formatMarkup(input: string, indent: number, mode: "xml" | "html"): string {
  if (!input.trim()) return "";
  const unit = indentUnit(indent);
  const tokens = tokenizeMarkup(input, mode === "html" ? new Set(["script", "style"]) : new Set<string>());
  const lines: string[] = [];
  const stack: string[] = [];
  let depth = 0;

  const push = (text: string, level = depth) => {
    lines.push(unit.repeat(Math.max(0, level)) + text);
  };
  const pushRaw = (text: string, level = depth) => {
    const [first, ...rest] = text.split("\n");
    lines.push(unit.repeat(Math.max(0, level)) + first);
    for (const line of rest) lines.push(line);
  };
  const namesMatch = (open: string, close: string) =>
    mode === "html" ? open.toLowerCase() === close.toLowerCase() : open === close;

  for (let index = 0; index < tokens.length; index++) {
    const token = tokens[index];
    const name = token.name ?? "";
    switch (token.type) {
      case "text": {
        const text = token.raw.trim();
        if (text) push(text);
        break;
      }
      case "comment":
      case "cdata":
      case "decl":
      case "doctype":
        pushRaw(token.raw);
        break;
      case "raw":
        for (const line of token.raw.split("\n")) {
          if (line.trim()) push(line.trim());
        }
        break;
      case "self":
        push(token.raw);
        break;
      case "open": {
        if (mode === "html" && HTML_VOID_ELEMENTS.has(name.toLowerCase())) {
          push(token.raw);
          break;
        }
        const next = tokens[index + 1];
        const after = tokens[index + 2];
        if (next?.type === "close" && namesMatch(name, next.name ?? "")) {
          push(`${token.raw}${next.raw}`);
          index += 1;
          break;
        }
        if (
          next?.type === "text" &&
          next.raw.trim() &&
          after?.type === "close" &&
          namesMatch(name, after.name ?? "")
        ) {
          push(`${token.raw}${next.raw.trim()}${after.raw}`);
          index += 2;
          break;
        }
        push(token.raw);
        stack.push(name);
        depth++;
        break;
      }
      case "close": {
        if (mode === "html" && HTML_VOID_ELEMENTS.has(name.toLowerCase())) {
          push(token.raw);
          break;
        }
        if (mode === "xml") {
          const open = stack[stack.length - 1];
          if (open === undefined) {
            throw new Error(`Unbalanced tags: </${name}> closes nothing.`);
          }
          if (open !== name) {
            throw new Error(`Unbalanced tags: <${open}> is still open when </${name}> appears.`);
          }
        }
        stack.pop();
        depth = Math.max(0, depth - 1);
        push(token.raw);
        break;
      }
    }
  }
  if (mode === "xml" && stack.length > 0) {
    throw new Error(`Unbalanced tags: <${stack[stack.length - 1]}> is never closed.`);
  }
  return lines.join("\n");
}

export function formatXml(xml: string, indent = 2): string {
  return formatMarkup(xml, indent, "xml");
}

export function formatHtml(html: string, indent = 2): string {
  return formatMarkup(html, indent, "html");
}

// ---------------------------------------------------------------------------
// CSS
// ---------------------------------------------------------------------------

type CssToken = { type: "chunk"; text: string } | { type: "open" } | { type: "close" } | { type: "semi" };

function tokenizeCss(css: string): CssToken[] {
  const tokens: CssToken[] = [];
  let chunk = "";
  let parenthesized = 0;
  let i = 0;
  const flush = () => {
    if (chunk.trim()) tokens.push({ type: "chunk", text: chunk });
    chunk = "";
  };
  while (i < css.length) {
    const char = css[i];
    if (char === "/" && css[i + 1] === "*") {
      const end = css.indexOf("*/", i + 2);
      const stop = end === -1 ? css.length : end + 2;
      chunk += css.slice(i, stop);
      i = stop;
      continue;
    }
    if (char === '"' || char === "'") {
      const start = i;
      i++;
      while (i < css.length) {
        if (css[i] === "\\") {
          i += 2;
          continue;
        }
        if (css[i] === char) {
          i++;
          break;
        }
        i++;
      }
      chunk += css.slice(start, i);
      continue;
    }
    if (char === "\\") {
      chunk += css.slice(i, i + 2);
      i += 2;
      continue;
    }
    if (char === "(") {
      parenthesized++;
      chunk += char;
      i++;
      continue;
    }
    if (char === ")") {
      parenthesized = Math.max(0, parenthesized - 1);
      chunk += char;
      i++;
      continue;
    }
    if (parenthesized === 0 && char === "{") {
      flush();
      tokens.push({ type: "open" });
      i++;
      continue;
    }
    if (parenthesized === 0 && char === "}") {
      flush();
      tokens.push({ type: "close" });
      i++;
      continue;
    }
    if (parenthesized === 0 && char === ";") {
      flush();
      tokens.push({ type: "semi" });
      i++;
      continue;
    }
    chunk += char;
    i++;
  }
  flush();
  return tokens;
}

/** Apply a transform only to code segments, leaving strings and comments untouched. */
function mapCssCode(text: string, transform: (code: string) => string): string {
  let out = "";
  let code = "";
  let i = 0;
  const flush = () => {
    out += transform(code);
    code = "";
  };
  while (i < text.length) {
    const char = text[i];
    if (char === '"' || char === "'") {
      flush();
      const start = i;
      i++;
      while (i < text.length) {
        if (text[i] === "\\") {
          i += 2;
          continue;
        }
        if (text[i] === char) {
          i++;
          break;
        }
        i++;
      }
      out += text.slice(start, i);
      continue;
    }
    if (char === "/" && text[i + 1] === "*") {
      flush();
      const end = text.indexOf("*/", i + 2);
      const stop = end === -1 ? text.length : end + 2;
      out += text.slice(i, stop);
      i = stop;
      continue;
    }
    code += char;
    i++;
  }
  flush();
  return out;
}

function stripCssComments(text: string): string {
  let out = "";
  let i = 0;
  while (i < text.length) {
    const char = text[i];
    if (char === '"' || char === "'") {
      const start = i;
      i++;
      while (i < text.length) {
        if (text[i] === "\\") {
          i += 2;
          continue;
        }
        if (text[i] === char) {
          i++;
          break;
        }
        i++;
      }
      out += text.slice(start, i);
      continue;
    }
    if (char === "/" && text[i + 1] === "*") {
      const end = text.indexOf("*/", i + 2);
      i = end === -1 ? text.length : end + 2;
      continue;
    }
    out += char;
    i++;
  }
  return out;
}

function collapseCssWhitespace(text: string): string {
  return mapCssCode(text, (code) => code.replace(/\s+/g, " ")).trim();
}

function findDeclarationColon(text: string): number {
  let parenthesized = 0;
  let i = 0;
  while (i < text.length) {
    const char = text[i];
    if (char === '"' || char === "'") {
      i++;
      while (i < text.length) {
        if (text[i] === "\\") {
          i += 2;
          continue;
        }
        if (text[i] === char) {
          i++;
          break;
        }
        i++;
      }
      continue;
    }
    if (char === "/" && text[i + 1] === "*") {
      const end = text.indexOf("*/", i + 2);
      i = end === -1 ? text.length : end + 2;
      continue;
    }
    if (char === "(") parenthesized++;
    else if (char === ")") parenthesized = Math.max(0, parenthesized - 1);
    else if (char === ":" && parenthesized === 0) return i;
    i++;
  }
  return -1;
}

/** Selector / at-rule prelude. */
function normalizeCssBlockText(text: string, mode: "format" | "minify"): string {
  let out = collapseCssWhitespace(text);
  out = mapCssCode(out, (code) => code.replace(/\s*,\s*/g, mode === "format" ? ", " : ","));
  out = mapCssCode(out, (code) => code.replace(/\s*>\s*/g, mode === "format" ? " > " : ">"));
  return out.trim();
}

function normalizeCssDeclaration(text: string, mode: "format" | "minify"): string {
  const collapsed = collapseCssWhitespace(text);
  const colon = findDeclarationColon(collapsed);
  if (colon === -1) return collapsed;
  const property = collapsed.slice(0, colon).trim();
  const value = collapsed.slice(colon + 1).trim();
  if (!property || !value) return collapsed;
  return mode === "format" ? `${property}: ${value}` : `${property}:${value}`;
}

export function formatCss(css: string, indent = 2): string {
  if (!css.trim()) return "";
  const unit = indentUnit(indent);
  const lines: string[] = [];
  let depth = 0;
  let pending = "";
  const pushLine = (text: string) => {
    if (text) lines.push(unit.repeat(Math.max(0, depth)) + text);
  };

  for (const token of tokenizeCss(css)) {
    if (token.type === "chunk") {
      pending += token.text;
      continue;
    }
    if (token.type === "open") {
      const prelude = normalizeCssBlockText(pending, "format");
      pending = "";
      pushLine(prelude ? `${prelude} {` : "{");
      depth++;
      continue;
    }
    if (token.type === "semi") {
      const declaration = normalizeCssDeclaration(pending, "format");
      pending = "";
      if (declaration) pushLine(`${declaration};`);
      continue;
    }
    // close
    if (pending.trim()) {
      const declaration = normalizeCssDeclaration(pending, "format");
      pending = "";
      pushLine(`${declaration};`);
    }
    depth = Math.max(0, depth - 1);
    pushLine("}");
  }
  const trailing = normalizeCssDeclaration(pending, "format");
  if (trailing) pushLine(trailing);
  return lines.join("\n");
}

export function minifyCss(css: string): string {
  let out = "";
  let pending = "";
  const tokens = tokenizeCss(css);
  const take = (mode: "block" | "declaration") => {
    const text = stripCssComments(pending);
    pending = "";
    return mode === "block" ? normalizeCssBlockText(text, "minify") : normalizeCssDeclaration(text, "minify");
  };
  for (let index = 0; index < tokens.length; index++) {
    const token = tokens[index];
    if (token.type === "chunk") {
      pending += token.text;
      continue;
    }
    if (token.type === "open") {
      out += `${take("block")}{`;
      continue;
    }
    if (token.type === "semi") {
      const declaration = take("declaration");
      // A semicolon right before } is redundant.
      if (declaration) out += tokens[index + 1]?.type === "close" ? declaration : `${declaration};`;
      continue;
    }
    const declaration = take("declaration");
    if (declaration) out += declaration;
    out += "}";
  }
  out += take("declaration");
  return out.trim();
}
