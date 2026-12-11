/** HTTP client helpers (pure, unit-testable). */

export interface HttpHeader {
  name: string;
  value: string;
}

export interface HttpRequestSpec {
  method: string;
  url: string;
  headers: HttpHeader[];
  body?: string;
}

export type StatusTone = "ok" | "redirect" | "warn" | "err" | "info";

function normalizedMethod(method: string): string {
  return method.trim().toUpperCase() || "GET";
}

function hasBody(spec: HttpRequestSpec): boolean {
  return spec.body !== undefined && spec.body.trim() !== "";
}

/** Quotes a value for a POSIX shell: 'it'\\''s' */
function shellQuote(value: string): string {
  return `'${value.replace(/'/g, "'\\''")}'`;
}

/** A safe double-quoted JavaScript string literal. */
function javascriptString(value: string): string {
  return JSON.stringify(value) ?? '""';
}

/** Compact JSON literal when the text parses, otherwise a quoted string literal. */
function jsonLiteral(text: string): string {
  try {
    return JSON.stringify(JSON.parse(text)) ?? "null";
  } catch {
    return javascriptString(text);
  }
}

function usableHeaders(headers: HttpHeader[]): HttpHeader[] {
  return headers
    .map((header) => ({ name: header.name.trim(), value: header.value }))
    .filter((header) => header.name !== "");
}

/**
 * Parses "Name: value" header lines. Blank lines and lines starting with #
 * are ignored; malformed lines are collected in errors instead of throwing.
 */
export function parseHeaderLines(text: string): { headers: HttpHeader[]; errors: string[] } {
  const headers: HttpHeader[] = [];
  const errors: string[] = [];

  text.split(/\r?\n/).forEach((line, index) => {
    const trimmed = line.trim();
    if (trimmed === "" || trimmed.startsWith("#")) return;

    const colon = trimmed.indexOf(":");
    if (colon < 0) {
      errors.push(`Line ${index + 1}: missing colon in "${trimmed}" (expected "Name: value").`);
      return;
    }

    const name = trimmed.slice(0, colon).trim();
    const value = trimmed.slice(colon + 1).trim();
    if (name === "") {
      errors.push(`Line ${index + 1}: header name is empty.`);
      return;
    }

    headers.push({ name, value });
  });

  return { headers, errors };
}

/** Multi-line cURL command with shell-safe quoting. */
export function buildCurl(spec: HttpRequestSpec): string {
  const method = normalizedMethod(spec.method);
  const args: string[] = [];

  if (method !== "GET") args.push(`-X ${method}`);
  for (const header of usableHeaders(spec.headers)) {
    args.push(`-H ${shellQuote(`${header.name}: ${header.value}`)}`);
  }
  if (hasBody(spec)) args.push(`--data-raw ${shellQuote(spec.body as string)}`);
  args.push(shellQuote(spec.url.trim()));

  return [
    "curl \\",
    ...args.map((arg, index) => `  ${arg}${index < args.length - 1 ? " \\" : ""}`),
  ].join("\n");
}

/** Modern fetch() snippet. */
export function buildFetchSnippet(spec: HttpRequestSpec): string {
  const method = normalizedMethod(spec.method);
  const headers = usableHeaders(spec.headers);
  const properties: string[] = [`  method: ${javascriptString(method)}`];

  if (headers.length === 0) {
    properties.push("  headers: {}");
  } else {
    const entries = headers.map(
      (header, index) =>
        `    ${javascriptString(header.name)}: ${javascriptString(header.value)}${
          index < headers.length - 1 ? "," : ""
        }`,
    );
    properties.push(["  headers: {", ...entries, "  }"].join("\n"));
  }

  if (hasBody(spec)) {
    properties.push(`  body: JSON.stringify(${jsonLiteral(spec.body as string)})`);
  }

  return `fetch(${javascriptString(spec.url.trim())}, {\n${properties.join(",\n")}\n});`;
}

/** axios() config snippet. */
export function buildAxiosSnippet(spec: HttpRequestSpec): string {
  const method = normalizedMethod(spec.method).toLowerCase();
  const headers = usableHeaders(spec.headers);
  const properties: string[] = [
    `  method: ${javascriptString(method)}`,
    `  url: ${javascriptString(spec.url.trim())}`,
  ];

  if (headers.length === 0) {
    properties.push("  headers: {}");
  } else {
    const entries = headers.map(
      (header, index) =>
        `    ${javascriptString(header.name)}: ${javascriptString(header.value)}${
          index < headers.length - 1 ? "," : ""
        }`,
    );
    properties.push(["  headers: {", ...entries, "  }"].join("\n"));
  }

  if (hasBody(spec)) {
    properties.push(`  data: ${jsonLiteral(spec.body as string)}`);
  }

  return `axios({\n${properties.join(",\n")}\n});`;
}

/**
 * Pretty-prints JSON bodies with 2-space indentation. Non-JSON text is
 * returned unchanged, as are binary payloads (images, audio, fonts…).
 */
export function prettyResponseBody(
  text: string,
  contentType?: string,
): { text: string; json: boolean } {
  const type = (contentType ?? "").toLowerCase();
  const binary = /^(image|audio|video|font)\//.test(type) || type.includes("octet-stream");
  if (binary) return { text, json: false };

  try {
    return { text: JSON.stringify(JSON.parse(text), null, 2) ?? text, json: true };
  } catch {
    return { text, json: false };
  }
}

/** "123 ms" below one second, "1.24 s" above it. */
export function formatDuration(ms: number): string {
  if (!Number.isFinite(ms) || ms < 0) return "0 ms";
  if (Math.round(ms) < 1000) return `${Math.round(ms)} ms`;
  return `${(ms / 1000).toFixed(2)} s`;
}

/** Tone bucket for an HTTP status code. */
export function statusTone(status: number): StatusTone {
  if (status >= 200 && status < 300) return "ok";
  if (status >= 300 && status < 400) return "redirect";
  if (status >= 400 && status < 500) return "warn";
  if (status >= 500 && status < 600) return "err";
  return "info";
}
