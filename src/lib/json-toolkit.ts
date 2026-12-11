/** JSON manipulation core (pure, unit-testable). */

import { pick, randomFloat, randomInt, type RandomSource } from "./random";

export function sortKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortKeys);
  if (value !== null && typeof value === "object") {
    const record = value as Record<string, unknown>;
    return Object.fromEntries(
      Object.keys(record)
        .sort((a, b) => a.localeCompare(b))
        .map((key) => [key, sortKeys(record[key])]),
    );
  }
  return value;
}

/** Dot-path view of nested objects/arrays: {"a.b[0].c": 1} style keys. */
export function flattenJson(value: unknown, prefix = ""): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (value !== null && typeof value === "object") {
    const entries: Array<[string, unknown]> = Array.isArray(value)
      ? value.map((item, index) => [String(index), item])
      : Object.entries(value as Record<string, unknown>);
    if (entries.length === 0) {
      out[prefix || "$"] = value;
      return out;
    }
    for (const [key, child] of entries) {
      Object.assign(out, flattenJson(child, prefix ? `${prefix}.${key}` : key));
    }
    return out;
  }
  out[prefix || "$"] = value;
  return out;
}

/** Rebuilds the tree; numeric segments become array indexes. */
export function unflattenJson(flat: Record<string, unknown>): unknown {
  const root: Record<string, unknown> = {};
  for (const [path, value] of Object.entries(flat)) {
    const parts = path.split(".").filter(Boolean);
    let cursor: Record<string, unknown> | unknown[] = root;
    for (let index = 0; index < parts.length; index++) {
      const part = parts[index];
      const last = index === parts.length - 1;
      const nextIsIndex = /^\d+$/.test(parts[index + 1] ?? "");
      const holder = cursor as Record<string | number, unknown>;
      if (last) {
        holder[part] = value;
      } else {
        holder[part] ??= nextIsIndex ? [] : {};
        cursor = holder[part] as Record<string, unknown> | unknown[];
      }
    }
  }
  return root;
}

/** Escapes text as the inside of a JSON string (no surrounding quotes). */
export function escapeJson(text: string): string {
  return JSON.stringify(text).slice(1, -1);
}

/** Reverses escapeJson; throws SyntaxError when the escapes are invalid. */
export function unescapeJson(text: string): string {
  // Quote characters are only escaped when they aren't already: a raw quote
  // would end the string literal, but \" (or \\") must stay as typed.
  let escaped = "";
  for (let index = 0; index < text.length; index++) {
    const char = text[index];
    if (char !== '"') {
      escaped += char;
      continue;
    }
    let backslashes = 0;
    for (let probe = index - 1; probe >= 0 && text[probe] === "\\"; probe--) backslashes++;
    escaped += backslashes % 2 === 0 ? '\\"' : '"';
  }
  return JSON.parse(`"${escaped}"`) as string;
}

function capitalize(value: string): string {
  return value.length === 0 ? value : value[0].toUpperCase() + value.slice(1);
}

function uniqueName(base: string, used: Set<string>): string {
  let name = base || "Value";
  let suffix = 2;
  while (used.has(name)) name = `${base}${suffix++}`;
  used.add(name);
  return name;
}

function tsType(value: unknown, name: string, interfaces: string[], used: Set<string>): string {
  if (value === null) return "null";
  if (Array.isArray(value)) {
    if (value.length === 0) return "unknown[]";
    const types = [...new Set(value.map((item) => tsType(item, `${name}Item`, interfaces, used)))];
    return types.length === 1 ? `${types[0]}[]` : `(${types.join(" | ")})[]`;
  }
  switch (typeof value) {
    case "string":
      return "string";
    case "number":
      return "number";
    case "boolean":
      return "boolean";
    case "object": {
      const interfaceName = uniqueName(name, used);
      const fields = Object.entries(value as Record<string, unknown>).map(
        ([key, child]) =>
          `  ${/^[A-Za-z_$][\w$]*$/.test(key) ? key : JSON.stringify(key)}: ${tsType(child, capitalize(key), interfaces, used)};`,
      );
      interfaces.push(`export interface ${interfaceName} {\n${fields.join("\n")}\n}`);
      return interfaceName;
    }
    default:
      return "unknown";
  }
}

/** Generates TypeScript interfaces from a sample JSON value. */
export function jsonToTypescript(value: unknown, rootName = "Root"): string {
  const interfaces: string[] = [];
  const rootType = tsType(value, rootName, interfaces, new Set());
  const body = interfaces.join("\n\n");
  if (rootType === rootName) return body;
  return body ? `${body}\n\nexport type ${rootName} = ${rootType};` : `export type ${rootName} = ${rootType};`;
}

/** Reads a value at a dot/bracket path: "a.b[0].c" or "a.b.0.c". */
export function extractJsonPath(value: unknown, path: string): unknown {
  const parts = path
    .replace(/\[(\d+)\]/g, ".$1")
    .split(".")
    .map((part) => part.trim())
    .filter(Boolean);
  let current: unknown = value;
  for (const part of parts) {
    if (current === null || typeof current !== "object") return undefined;
    current = (current as Record<string, unknown>)[part];
  }
  return current;
}

// ---------------------------------------------------------------------------
// JSON Path
// ---------------------------------------------------------------------------

type JsonPathToken =
  | { kind: "key"; key: string }
  | { kind: "index"; index: number }
  | { kind: "wildcard" };

function parseJsonPath(path: string): JsonPathToken[] {
  const trimmed = path.trim();
  if (!trimmed.startsWith("$")) {
    throw new Error('A JSON Path must start with "$" (the root), e.g. $.items[0].name.');
  }

  const tokens: JsonPathToken[] = [];
  let index = 1;
  while (index < trimmed.length) {
    const char = trimmed[index];
    if (/\s/.test(char)) {
      index++;
      continue;
    }
    if (char === ".") {
      index++;
      if (trimmed[index] === "*") {
        tokens.push({ kind: "wildcard" });
        index++;
        continue;
      }
      const start = index;
      while (index < trimmed.length && trimmed[index] !== "." && trimmed[index] !== "[") index++;
      const key = trimmed.slice(start, index).trim();
      if (!key) throw new Error("Empty key in JSON Path.");
      tokens.push({ kind: "key", key });
      continue;
    }
    if (char === "[") {
      const close = trimmed.indexOf("]", index);
      if (close < 0) throw new Error('Missing "]" in JSON Path.');
      const inner = trimmed.slice(index + 1, close).trim();
      index = close + 1;
      if (inner === "*") {
        tokens.push({ kind: "wildcard" });
      } else if (/^\d+$/.test(inner)) {
        tokens.push({ kind: "index", index: Number(inner) });
      } else if (
        (inner.startsWith('"') && inner.endsWith('"')) ||
        (inner.startsWith("'") && inner.endsWith("'"))
      ) {
        tokens.push({ kind: "key", key: inner.slice(1, -1) });
      } else {
        throw new Error(`Unsupported bracket expression "[${inner}]" — use [0], [*] or ["key"].`);
      }
      continue;
    }
    throw new Error(`Unexpected "${char}" in JSON Path.`);
  }
  return tokens;
}

/**
 * Evaluates a small JSON Path subset and returns every match:
 * `$.a.b`, `$["key"]`, `$[0]` and `[*]` wildcards (arrays and object values).
 */
export function evaluateJsonPath(value: unknown, path: string): unknown[] {
  let current: unknown[] = [value];
  for (const token of parseJsonPath(path)) {
    const next: unknown[] = [];
    for (const item of current) {
      if (token.kind === "wildcard") {
        if (Array.isArray(item)) next.push(...item);
        else if (item !== null && typeof item === "object") {
          next.push(...Object.values(item as Record<string, unknown>));
        }
      } else if (token.kind === "index") {
        if (Array.isArray(item) && token.index < item.length) next.push(item[token.index]);
      } else if (Array.isArray(item) && /^\d+$/.test(token.key)) {
        const itemIndex = Number(token.key);
        if (itemIndex < item.length) next.push(item[itemIndex]);
      } else if (item !== null && typeof item === "object") {
        const record = item as Record<string, unknown>;
        if (Object.prototype.hasOwnProperty.call(record, token.key)) next.push(record[token.key]);
      }
    }
    current = next;
  }
  return current;
}

// ---------------------------------------------------------------------------
// JSON Diff
// ---------------------------------------------------------------------------

export type JsonDiffKind = "added" | "removed" | "changed";

export interface JsonDiffEntry {
  kind: JsonDiffKind;
  path: string;
  before?: unknown;
  after?: unknown;
}

function childPath(path: string, key: string | number): string {
  if (typeof key === "number") return `${path}[${key}]`;
  return /^[A-Za-z_$][\w$]*$/.test(key) ? `${path}.${key}` : `${path}[${JSON.stringify(key)}]`;
}

function diffKind(value: unknown): "array" | "object" | "primitive" {
  if (Array.isArray(value)) return "array";
  if (value !== null && typeof value === "object") return "object";
  return "primitive";
}

function walkDiff(before: unknown, after: unknown, path: string, entries: JsonDiffEntry[]): void {
  if (Object.is(before, after)) return;

  const beforeKind = diffKind(before);
  const afterKind = diffKind(after);

  if (beforeKind === "array" && afterKind === "array") {
    const left = before as unknown[];
    const right = after as unknown[];
    const common = Math.min(left.length, right.length);
    for (let index = 0; index < common; index++) {
      walkDiff(left[index], right[index], childPath(path, index), entries);
    }
    for (let index = common; index < left.length; index++) {
      entries.push({ kind: "removed", path: childPath(path, index), before: left[index] });
    }
    for (let index = common; index < right.length; index++) {
      entries.push({ kind: "added", path: childPath(path, index), after: right[index] });
    }
    return;
  }

  if (beforeKind === "object" && afterKind === "object") {
    const left = before as Record<string, unknown>;
    const right = after as Record<string, unknown>;
    for (const key of Object.keys(left)) {
      const nextPath = childPath(path, key);
      if (!Object.prototype.hasOwnProperty.call(right, key)) {
        entries.push({ kind: "removed", path: nextPath, before: left[key] });
      } else {
        walkDiff(left[key], right[key], nextPath, entries);
      }
    }
    for (const key of Object.keys(right)) {
      if (!Object.prototype.hasOwnProperty.call(left, key)) {
        entries.push({ kind: "added", path: childPath(path, key), after: right[key] });
      }
    }
    return;
  }

  entries.push({ kind: "changed", path, before, after });
}

/** Structural diff of two JSON documents, reported as added/removed/changed paths. */
export function diffJson(before: unknown, after: unknown): JsonDiffEntry[] {
  const entries: JsonDiffEntry[] = [];
  walkDiff(before, after, "$", entries);
  return entries;
}

// ---------------------------------------------------------------------------
// Mock data
// ---------------------------------------------------------------------------

export interface MockDataOptions {
  rows?: number;
  seed?: number;
  format?: "json" | "csv";
}

const MOCK_FIRST_NAMES = [
  "Ada", "Grace", "Linus", "Margaret", "Alan", "Radia", "Guido", "Barbara",
  "Dennis", "Anita", "Ken", "Frances", "Edsger", "Shafi", "Tim", "Katherine",
];
const MOCK_LAST_NAMES = [
  "Lovelace", "Hopper", "Torvalds", "Hamilton", "Turing", "Perlman", "Rossum",
  "Liskov", "Ritchie", "Borg", "Thompson", "Allen", "Dijkstra", "Goldwasser",
];
const MOCK_DOMAINS = ["example.com", "mail.dev", "inbox.test", "acme.io", "pixel.tools"];
const MOCK_CITIES = ["London", "Tokyo", "Berlin", "Nairobi", "Lima", "Toronto", "Sydney", "Mumbai"];
const MOCK_COUNTRIES = [
  "United Kingdom", "Japan", "Germany", "Kenya", "Peru", "Canada", "Australia", "India",
];
const MOCK_COMPANIES = ["Acme Corp", "Globex", "Initech", "Umbrella Labs", "Hooli", "Wayne Industries"];
const MOCK_STREETS = ["Pine Street", "Maple Avenue", "Oak Road", "Cedar Lane", "Elm Drive"];
const MOCK_WORDS = [
  "alpha", "bravo", "delta", "ember", "flux", "gamma", "harbor", "ion",
  "juno", "kilo", "lumen", "nova", "orbit", "pixel", "quartz", "river",
];

/** Deterministic mulberry32 PRNG in [0, 1) so mock data is reproducible per seed. */
export function seededRandom(seed: number): RandomSource {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Splits a key into lowercase words: "firstName" → ["first", "name"]. */
function keyWords(key: string): string[] {
  return key
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
}

function hasWord(key: string, words: string[]): boolean {
  const parts = keyWords(key);
  return words.some((word) => parts.includes(word));
}

function mockId(source: RandomSource): string {
  const hex = "0123456789abcdef";
  const chars = Array.from({ length: 32 }, () => hex[randomInt(0, 15, source)]);
  chars[12] = "4";
  chars[16] = "89ab"[randomInt(0, 3, source)];
  const value = chars.join("");
  return `${value.slice(0, 8)}-${value.slice(8, 12)}-${value.slice(12, 16)}-${value.slice(16, 20)}-${value.slice(20)}`;
}

function mockDate(source: RandomSource, withTime: boolean): string {
  const day = randomInt(0, 365 * 6, source);
  const stamp = Date.UTC(2020, 0, 1) + day * 86_400_000 + (withTime ? randomInt(0, 86_399, source) * 1000 : 0);
  const iso = new Date(stamp).toISOString();
  return withTime ? iso : iso.slice(0, 10);
}

function mockNumber(key: string, sample: number, source: RandomSource, rowIndex: number): number {
  if (hasWord(key, ["id"])) return rowIndex + 1;
  if (hasWord(key, ["age"])) return randomInt(18, 80, source);
  if (hasWord(key, ["price", "amount", "salary", "balance", "cost", "total", "revenue"])) {
    return randomFloat(1, 9999, 2, source);
  }
  if (hasWord(key, ["rating", "score"])) return randomFloat(0, 5, 1, source);
  if (hasWord(key, ["count", "qty", "quantity", "stock"])) return randomInt(1, 100, source);
  if (hasWord(key, ["year"])) return randomInt(1990, 2026, source);
  if (!Number.isInteger(sample)) return randomFloat(0, Math.max(1, Math.abs(sample) * 2), 2, source);
  return randomInt(0, Math.max(10, Math.abs(Math.round(sample)) * 2), source);
}

function mockString(key: string, sample: unknown, source: RandomSource): unknown {
  const first = pick(MOCK_FIRST_NAMES, source) ?? "Ada";
  const last = pick(MOCK_LAST_NAMES, source) ?? "Lovelace";
  const domain = pick(MOCK_DOMAINS, source) ?? "example.com";

  // Trust a date-shaped sample value even when the key gives nothing away.
  if (typeof sample === "string" && /^\d{4}-\d{2}-\d{2}/.test(sample)) {
    return mockDate(source, sample.includes("T"));
  }
  if (hasWord(key, ["id", "uuid", "guid"])) return mockId(source);
  if (hasWord(key, ["email", "mail"])) return `${first}.${last}@${domain}`.toLowerCase();
  if (hasWord(key, ["first"]) && hasWord(key, ["name"])) return first;
  if (hasWord(key, ["last", "surname", "family"]) && hasWord(key, ["name"])) return last;
  if (hasWord(key, ["name", "author", "user", "customer", "person"])) return `${first} ${last}`;
  if (hasWord(key, ["date", "day", "birthday", "dob"]) || hasWord(key, ["created", "updated", "published", "expires", "expiry", "timestamp", "at", "time"])) {
    return mockDate(source, hasWord(key, ["time", "timestamp", "at", "created", "updated", "published"]));
  }
  if (hasWord(key, ["phone", "tel", "telephone", "mobile"])) {
    return `+1 ${randomInt(200, 999, source)} ${randomInt(100, 999, source)} ${randomInt(1000, 9999, source)}`;
  }
  if (hasWord(key, ["url", "website", "link", "homepage"])) return `https://${domain}/${pick(MOCK_WORDS, source)}`;
  if (hasWord(key, ["city", "town"])) return pick(MOCK_CITIES, source);
  if (hasWord(key, ["country", "nation"])) return pick(MOCK_COUNTRIES, source);
  if (hasWord(key, ["company", "organization", "organisation", "org", "employer"])) return pick(MOCK_COMPANIES, source);
  if (hasWord(key, ["address", "street"])) return `${randomInt(1, 999, source)} ${pick(MOCK_STREETS, source)}`;
  if (hasWord(key, ["username", "handle", "login", "nickname"])) return `${first}.${last}`.toLowerCase();
  if (hasWord(key, ["title", "subject", "headline"])) {
    const word = pick(MOCK_WORDS, source) ?? "untitled";
    return word[0].toUpperCase() + word.slice(1);
  }
  if (hasWord(key, ["description", "bio", "comment", "message", "text", "summary", "body", "content", "note"])) {
    return `${pick(MOCK_WORDS, source)} ${pick(MOCK_WORDS, source)} ${pick(MOCK_WORDS, source)}`;
  }
  if (hasWord(key, ["status", "state"])) return pick(["active", "pending", "archived"], source);
  if (hasWord(key, ["role"])) return pick(["admin", "editor", "viewer"], source);
  if (hasWord(key, ["type", "kind", "category"])) return pick(["alpha", "beta", "gamma"], source);
  if (hasWord(key, ["color", "colour"])) return `#${randomInt(0, 0xffffff, source).toString(16).padStart(6, "0")}`;
  if (hasWord(key, ["slug"])) return `${pick(MOCK_WORDS, source)}-${pick(MOCK_WORDS, source)}`;
  if (hasWord(key, ["age", "price", "amount", "count", "qty", "quantity"])) return String(mockNumber(key, 10, source, 0));

  if (sample === null || sample === undefined) return null;
  const word = pick(MOCK_WORDS, source) ?? "value";
  return typeof sample === "string" && sample.includes(" ") ? `${word} ${pick(MOCK_WORDS, source)}` : word;
}

function mockValue(
  key: string,
  sample: unknown,
  source: RandomSource,
  rowIndex: number,
  depth: number,
): unknown {
  if (depth > 8) return sample ?? null;
  if (Array.isArray(sample)) {
    if (sample.length === 0) return [];
    return Array.from({ length: randomInt(1, 3, source) }, () =>
      mockValue(key, sample[0], source, rowIndex, depth + 1),
    );
  }
  if (sample !== null && typeof sample === "object") {
    return Object.fromEntries(
      Object.entries(sample as Record<string, unknown>).map(([childKey, child]) => [
        childKey,
        mockValue(childKey, child, source, rowIndex, depth + 1),
      ]),
    );
  }
  if (typeof sample === "boolean") return randomInt(0, 1, source) === 1;
  if (typeof sample === "number") return mockNumber(key, sample, source, rowIndex);
  return mockString(key, sample, source);
}

/** Generates `rows` mock values shaped like the sample (array samples use their first item). */
export function generateMockRows(
  sample: unknown,
  options: Omit<MockDataOptions, "format"> = {},
): unknown[] {
  const rows = Math.max(1, Math.min(1000, Math.floor(options.rows ?? 5)));
  const source = seededRandom(options.seed ?? 1);
  const shape = Array.isArray(sample) ? sample[0] : sample;
  return Array.from({ length: rows }, (_, index) => mockValue("value", shape, source, index, 0));
}

function csvCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  const raw = typeof value === "object" ? JSON.stringify(value) : String(value);
  return /[",\r\n]/.test(raw) ? `"${raw.replace(/"/g, '""')}"` : raw;
}

/** Serializes rows as CSV (RFC 4180 quoting; nested values become JSON strings). */
export function mockRowsToCsv(rows: unknown[]): string {
  const headers: string[] = [];
  const records: Array<Record<string, unknown>> = [];
  let hasPrimitives = false;

  for (const row of rows) {
    if (row !== null && typeof row === "object" && !Array.isArray(row)) {
      const record = row as Record<string, unknown>;
      records.push(record);
      for (const key of Object.keys(record)) {
        if (!headers.includes(key)) headers.push(key);
      }
    } else {
      hasPrimitives = true;
    }
  }

  if (hasPrimitives || records.length === 0) {
    return ["value", ...rows.map(csvCell)].join("\n");
  }

  return [
    headers.map(csvCell).join(","),
    ...records.map((record) => headers.map((header) => csvCell(record[header])).join(",")),
  ].join("\n");
}

/** Generates mock data from a sample document and renders it as JSON or CSV. */
export function generateMockData(sample: unknown, options: MockDataOptions = {}): string {
  const rows = generateMockRows(sample, options);
  return options.format === "csv" ? mockRowsToCsv(rows) : JSON.stringify(rows, null, 2);
}
